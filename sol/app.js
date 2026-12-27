"use strict";

// ============================================================================
// Solana LP Analyzer · Phase 1 (Orca Whirlpools)
//
// Discovery:
//   1) Helius DAS getAssetsByOwner -> NFTs en la wallet
//   2) Para cada NFT, derivar Orca Position PDA = ["position", mint] @ Orca program
//   3) getMultipleAccounts -> filtrar los que tengan discriminator de Position
//   4) Decodificar Borsh, leer Whirlpool de cada uno
//   5) Calcular composición actual con sqrtPriceX64 + ticks (V3 math)
//   6) Fees pendientes = feeOwedA/B + uncollected (calculado on-chain leyendo
//      los TickArrays y reaplicando la fórmula de feeGrowthInside)
//   7) Precios USD vía Jupiter
// ============================================================================

const ORCA_WHIRLPOOL_PROGRAM = "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc";
const RAYDIUM_CLMM_PROGRAM = "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK";

const PROTOCOLS = {
  orca: {
    name: "Orca Whirlpools",
    color: "#FFD15C",
    enabled: true,
    impl: "v1",
  },
  raydium: {
    name: "Raydium CLMM",
    color: "#C200FB",
    enabled: true,
    impl: "v1",
  },
  meteora: {
    name: "Meteora DLMM",
    color: "#7FFFD4",
    enabled: false,
    soon: true,
  },
  classic: {
    name: "Pools clásicos",
    color: "#94A3B8",
    enabled: false,
    soon: true,
  },
};

// Jupiter lite-api (sin key, rate-limited):
//   - tokens v2: incluye decimals, symbol, name, icon, usdPrice
//   - price v3:  precios USD para mints arbitrarios
const JUPITER_TOKEN_LIST = "https://lite-api.jup.ag/tokens/v2/tag?query=verified";
const JUPITER_PRICE = "https://lite-api.jup.ag/price/v3";
// Proxy de Cloudflare (las API keys viven dentro del Worker, no aquí). Si está
// puesto, los usuarios no necesitan sus propias keys de Helius/Birdeye.
const PROXY_BASE = (localStorage.getItem("lp:proxyBase") || "https://lp-proxy.jrodzar.workers.dev").replace(/\/$/, "");
let proxyToken = ""; // ID token de Firebase, lo envía el shell (lp-set-token); requerido por el proxy
function proxyAuth(url) {
  return (PROXY_BASE && url.startsWith(PROXY_BASE) && proxyToken) ? { Authorization: `Bearer ${proxyToken}` } : {};
}

// ============================================================================
// State
// ============================================================================

const state = {
  heliusKey: localStorage.getItem("sol:heliusKey") || "",
  birdeyeKey: localStorage.getItem("sol:birdeyeKey") || "",
  selectedProtocols: JSON.parse(localStorage.getItem("sol:selectedProtocols") || "null") || ["orca", "raydium"],
  address: "",
  positions: [],
  tokenList: null, // Map<mint, { symbol, name, decimals, logoURI }>
  prices: {}, // mint -> usd price
  loading: false,
  sortBy: "value",
};

let charts = { value: null };
let noble = null; // { sha256, ed25519 } cargado vía script type=module

// ============================================================================
// Crypto loader (@noble)
// ============================================================================

function ensureNoble() {
  if (window.SolNoble) { noble = window.SolNoble; return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    // El loader de sol/index.html dispara `solnoble-ready` (ok) o
    // `solnoble-failed` (todos los CDNs fallaron). Resolvemos en cuanto haya
    // SolNoble; rechazamos con mensaje claro si falló o si pasan 25s sin
    // noticias (no colgar el análisis indefinidamente ante un CDN caído).
    const settle = () => {
      if (window.SolNoble) { noble = window.SolNoble; resolve(); }
      else reject(new Error("No se pudo cargar la librería de cifrado de Solana (@noble) desde ningún CDN. Revisa tu conexión y reintenta."));
    };
    window.addEventListener("solnoble-ready", settle, { once: true });
    window.addEventListener("solnoble-failed", settle, { once: true });
    setTimeout(settle, 25000);
  });
}

// ============================================================================
// Base58 + PublicKey helpers (sin @solana/web3.js)
// ============================================================================

const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const B58_MAP = (() => { const m = {}; for (let i = 0; i < B58_ALPHABET.length; i++) m[B58_ALPHABET[i]] = i; return m; })();

function base58Decode(str) {
  const bytes = [0];
  for (const ch of str) {
    const val = B58_MAP[ch];
    if (val === undefined) throw new Error(`carácter base58 inválido: ${ch}`);
    let carry = val;
    for (let j = 0; j < bytes.length; j++) { carry += bytes[j] * 58; bytes[j] = carry & 0xff; carry >>= 8; }
    while (carry) { bytes.push(carry & 0xff); carry >>= 8; }
  }
  for (let k = 0; k < str.length && str[k] === "1"; k++) bytes.push(0);
  return new Uint8Array(bytes.reverse());
}

function base58Encode(bytes) {
  const digits = [0];
  for (const b of bytes) {
    let carry = b;
    for (let j = 0; j < digits.length; j++) { carry += digits[j] << 8; digits[j] = carry % 58; carry = (carry / 58) | 0; }
    while (carry) { digits.push(carry % 58); carry = (carry / 58) | 0; }
  }
  let str = "";
  for (let k = 0; k < bytes.length && bytes[k] === 0; k++) str += "1";
  for (let q = digits.length - 1; q >= 0; q--) str += B58_ALPHABET[digits[q]];
  return str;
}

function isOnCurve(bytes32) {
  try { noble.ed25519.ExtendedPoint.fromHex(bytes32); return true; } catch { return false; }
}

const PDA_MARKER = new TextEncoder().encode("ProgramDerivedAddress");

// Deriva la PDA dado un array de seeds (Uint8Array) y el programId (Uint8Array de 32)
function findProgramAddress(seeds, programIdBytes) {
  for (let bump = 255; bump >= 0; bump--) {
    const parts = [...seeds, new Uint8Array([bump]), programIdBytes, PDA_MARKER];
    const total = parts.reduce((n, p) => n + p.length, 0);
    const buf = new Uint8Array(total);
    let off = 0;
    for (const p of parts) { buf.set(p, off); off += p.length; }
    const hash = noble.sha256(buf);
    if (!isOnCurve(hash)) return { pda: hash, bump };
  }
  throw new Error("no se encontró PDA válida");
}

// ============================================================================
// Helpers
// ============================================================================

function rpcUrl() {
  if (state.heliusKey) return `https://mainnet.helius-rpc.com/?api-key=${state.heliusKey}`; // key propia
  if (PROXY_BASE) return `${PROXY_BASE}/helius-rpc`;                                          // proxy compartido
  throw new Error("Falta Helius API key (Settings) o proxy configurado.");
}

async function rpc(method, params) {
  const url = rpcUrl();
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let lastErr;
  // reintentos con backoff ante 429/5xx (rate limit del proxy o de Helius)
  for (let attempt = 0; attempt < 4; attempt++) {
    let res;
    try { res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...proxyAuth(url) }, body }); }
    catch (e) { lastErr = e; if (attempt < 3) { await sleep(500 * (attempt + 1)); continue; } throw e; }
    if (res.status === 429 || res.status >= 500) {
      lastErr = new Error(`RPC HTTP ${res.status}`);
      if (attempt < 3) { await sleep(700 * (attempt + 1)); continue; } // backoff: 0.7s, 1.4s, 2.1s
      throw lastErr;
    }
    if (!res.ok) { const text = await res.text().catch(() => ""); throw new Error(`RPC HTTP ${res.status}: ${text.slice(0, 120)}`); }
    const json = await res.json();
    if (json.error) throw new Error(`RPC: ${json.error.message || JSON.stringify(json.error)}`);
    return json.result;
  }
  throw lastErr || new Error("RPC falló");
}

function isValidSolanaAddress(addr) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return false;
  try {
    return base58Decode(addr).length === 32;
  } catch { return false; }
}

// ============================================================================
// Anchor discriminator (first 8 bytes of sha256("account:<Name>"))
// ============================================================================

const discriminatorCache = new Map();
async function anchorDisc(name) {
  if (discriminatorCache.has(name)) return discriminatorCache.get(name);
  const data = new TextEncoder().encode(`account:${name}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const disc = new Uint8Array(hash).slice(0, 8);
  discriminatorCache.set(name, disc);
  return disc;
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ============================================================================
// Borsh decoders (minimal, sin lib externa)
// ============================================================================

class BorshReader {
  constructor(uint8) {
    this.buf = uint8;
    this.dv = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength);
    this.pos = 0;
  }
  bytes(n) { const out = this.buf.subarray(this.pos, this.pos + n); this.pos += n; return out; }
  u8() { const v = this.dv.getUint8(this.pos); this.pos += 1; return v; }
  u16() { const v = this.dv.getUint16(this.pos, true); this.pos += 2; return v; }
  i32() { const v = this.dv.getInt32(this.pos, true); this.pos += 4; return v; }
  u32() { const v = this.dv.getUint32(this.pos, true); this.pos += 4; return v; }
  u64() { const lo = BigInt(this.dv.getUint32(this.pos, true)); const hi = BigInt(this.dv.getUint32(this.pos + 4, true)); this.pos += 8; return (hi << 32n) | lo; }
  u128() { const a = this.u64(); const b = this.u64(); return (b << 64n) | a; }
  pubkey() { return new Pubkey(this.bytes(32).slice()); }
  skip(n) { this.pos += n; }
}

class Pubkey {
  constructor(bytes) { this.bytes = bytes; this._b58 = null; }
  toBase58() { if (!this._b58) this._b58 = base58Encode(this.bytes); return this._b58; }
  toBytes() { return this.bytes; }
}

const ORCA_POSITION_SIZE_MIN = 8 + 32 + 32 + 16 + 4 + 4 + 16 + 8 + 16 + 8; // sin rewards (mínimo razonable)

async function decodeOrcaPosition(data) {
  const expectedDisc = await anchorDisc("Position");
  if (data.length < 8 || !bytesEqual(data.subarray(0, 8), expectedDisc)) return null;
  const r = new BorshReader(data);
  r.skip(8);
  const whirlpool = r.pubkey();
  const positionMint = r.pubkey();
  const liquidity = r.u128();
  const tickLowerIndex = r.i32();
  const tickUpperIndex = r.i32();
  const feeGrowthCheckpointA = r.u128();
  const feeOwedA = r.u64();
  const feeGrowthCheckpointB = r.u128();
  const feeOwedB = r.u64();
  // rewardInfos (3 x { growthInside u128, amountOwed u64 }) -> omitido para Phase 1
  return { whirlpool, positionMint, liquidity, tickLowerIndex, tickUpperIndex, feeGrowthCheckpointA, feeOwedA, feeGrowthCheckpointB, feeOwedB };
}

async function decodeWhirlpool(data) {
  const expectedDisc = await anchorDisc("Whirlpool");
  if (data.length < 8 || !bytesEqual(data.subarray(0, 8), expectedDisc)) return null;
  const r = new BorshReader(data);
  r.skip(8);
  r.pubkey();           // whirlpoolsConfig
  r.skip(1);            // whirlpoolBump [u8;1]
  const tickSpacing = r.u16();
  r.skip(2);            // tickSpacingSeed [u8;2]
  const feeRate = r.u16();
  const protocolFeeRate = r.u16();
  const liquidity = r.u128();
  const sqrtPrice = r.u128();
  const tickCurrentIndex = r.i32();
  const protocolFeeOwedA = r.u64();
  const protocolFeeOwedB = r.u64();
  const tokenMintA = r.pubkey();
  const tokenVaultA = r.pubkey();
  const feeGrowthGlobalA = r.u128();
  const tokenMintB = r.pubkey();
  const tokenVaultB = r.pubkey();
  const feeGrowthGlobalB = r.u128();
  // rewardLastUpdatedTimestamp + rewardInfos -> omitido
  return { tickSpacing, feeRate, protocolFeeRate, liquidity, sqrtPrice, tickCurrentIndex, tokenMintA, tokenMintB, tokenVaultA, tokenVaultB, feeGrowthGlobalA, feeGrowthGlobalB };
}

// ============================================================================
// TickArray decoding + fees pendientes (uncollected)
//
// Orca guarda los ticks en cuentas TickArray (88 ticks cada una). Para calcular
// las fees aún no settled de una posición necesitamos el feeGrowthOutside de su
// tickLower y tickUpper, y el feeGrowthGlobal del pool.
// ============================================================================

const TICK_ARRAY_SIZE = 88;
// Tick (Borsh, sin padding): bool(1) + i128(16) + u128(16) + u128 fgoA(16) + u128 fgoB(16) + [u128;3](48) = 113
const TICK_BYTES = 113;
const TICKARRAY_HEADER = 8 + 4; // discriminator + start_tick_index (i32)

function getTickArrayStartIndex(tickIndex, tickSpacing) {
  const ticksInArray = TICK_ARRAY_SIZE * tickSpacing;
  return Math.floor(tickIndex / ticksInArray) * ticksInArray;
}

function deriveTickArrayPda(whirlpoolBytes, startIndex, orcaProgramBytes) {
  const prefix = new TextEncoder().encode("tick_array");
  const startStr = new TextEncoder().encode(String(startIndex));
  const { pda } = findProgramAddress([prefix, whirlpoolBytes, startStr], orcaProgramBytes);
  return base58Encode(pda);
}

// Devuelve { feeGrowthOutsideA, feeGrowthOutsideB } del tick pedido dentro del array.
function decodeTickFromArray(arrayData, tickIndex, startIndex, tickSpacing) {
  const offset = Math.floor((tickIndex - startIndex) / tickSpacing);
  if (offset < 0 || offset >= TICK_ARRAY_SIZE) return null;
  const base = TICKARRAY_HEADER + offset * TICK_BYTES;
  if (base + TICK_BYTES > arrayData.length) return null;
  const r = new BorshReader(arrayData);
  r.pos = base;
  const initialized = r.u8() !== 0;
  r.skip(16); // liquidityNet i128
  r.skip(16); // liquidityGross u128
  const feeGrowthOutsideA = r.u128();
  const feeGrowthOutsideB = r.u128();
  return { initialized, feeGrowthOutsideA, feeGrowthOutsideB };
}

const U128_MASK = (1n << 128n) - 1n;
const Q64_BI = 1n << 64n;
function wrapSubU128(a, b) { return (a - b) & U128_MASK; }

// Calcula fees no recogidas (raw, en unidades base de cada token, BigInt)
function computeUncollectedFees(pos, w, lowerTick, upperTick) {
  const fgoLowerA = lowerTick?.feeGrowthOutsideA ?? 0n;
  const fgoLowerB = lowerTick?.feeGrowthOutsideB ?? 0n;
  const fgoUpperA = upperTick?.feeGrowthOutsideA ?? 0n;
  const fgoUpperB = upperTick?.feeGrowthOutsideB ?? 0n;
  const cur = w.tickCurrentIndex;

  function inside(global, fgoLower, fgoUpper) {
    const below = cur >= pos.tickLowerIndex ? fgoLower : wrapSubU128(global, fgoLower);
    const above = cur < pos.tickUpperIndex ? fgoUpper : wrapSubU128(global, fgoUpper);
    return wrapSubU128(wrapSubU128(global, below), above);
  }

  const insideA = inside(w.feeGrowthGlobalA, fgoLowerA, fgoUpperA);
  const insideB = inside(w.feeGrowthGlobalB, fgoLowerB, fgoUpperB);
  const deltaA = wrapSubU128(insideA, pos.feeGrowthCheckpointA);
  const deltaB = wrapSubU128(insideB, pos.feeGrowthCheckpointB);
  // delta puede ser enorme si wrap dio un número casi-2^128 por desalineación;
  // en la práctica delta es pequeño. Limitamos a la mitad del rango para descartar ruido.
  const HALF = 1n << 127n;
  const da = deltaA > HALF ? 0n : deltaA;
  const db = deltaB > HALF ? 0n : deltaB;
  const uncollectedA = (pos.liquidity * da) / Q64_BI;
  const uncollectedB = (pos.liquidity * db) / Q64_BI;
  return { uncollectedA, uncollectedB };
}

// Lee todos los TickArrays necesarios para un conjunto de posiciones.
// Devuelve Map<pdaBase58, Uint8Array(arrayData)>
async function fetchTickArrays(positions, whirlpoolsMap, orcaProgramBytes) {
  const needed = new Map(); // pda -> { whirlpoolBytes, startIndex }
  for (const rp of positions) {
    const w = whirlpoolsMap.get(rp.position.whirlpool.toBase58());
    if (!w) continue;
    const whirlpoolBytes = rp.position.whirlpool.toBytes();
    for (const tickIdx of [rp.position.tickLowerIndex, rp.position.tickUpperIndex]) {
      const start = getTickArrayStartIndex(tickIdx, w.tickSpacing);
      const pda = deriveTickArrayPda(whirlpoolBytes, start, orcaProgramBytes);
      if (!needed.has(pda)) needed.set(pda, { start });
    }
  }
  const pdaList = [...needed.keys()];
  const map = new Map();
  for (let i = 0; i < pdaList.length; i += 100) {
    const chunk = pdaList.slice(i, i + 100);
    const accounts = await rpc("getMultipleAccounts", [chunk, { encoding: "base64" }]);
    const values = accounts?.value || [];
    for (let j = 0; j < chunk.length; j++) {
      const v = values[j];
      if (!v || !v.data) continue;
      map.set(chunk[j], Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0)));
    }
  }
  return map;
}

// ============================================================================
// V3 math (Orca usa sqrtPriceX64, no X96)
// ============================================================================

// sqrtPriceX64 (u128 BigInt) -> price ratio float
function sqrtPriceX64ToFloat(sqrtPriceX64) {
  // dividir por 2^64 con precisión: usar Number tras escalar
  // sqrtPriceX64 cabe en ~2^128, no en Number. Hacemos en BigInt y luego pasamos a float.
  const denom = 1n << 64n;
  // pasamos a float dividiendo en dos pasos para mantener precisión
  const intPart = sqrtPriceX64 / denom;
  const fracPart = sqrtPriceX64 % denom;
  return Number(intPart) + Number(fracPart) / 2 ** 64;
}

function sqrtPriceFromTick(tick) {
  return Math.pow(1.0001, tick / 2);
}

/**
 * Calcula amount0/amount1 dada la liquidez (u128 BigInt) y ticks.
 * Misma fórmula que Uniswap V3 pero usando sqrtPrice float derivado del X64.
 */
function getAmountsFromLiquidity(liquidity, sqrtP, tickLower, tickUpper, dec0, dec1) {
  const L = Number(liquidity);
  if (!isFinite(L) || L === 0) return { amount0: 0, amount1: 0 };
  const sqrtPa = sqrtPriceFromTick(tickLower);
  const sqrtPb = sqrtPriceFromTick(tickUpper);
  let amount0Raw = 0, amount1Raw = 0;
  if (sqrtP <= sqrtPa) {
    amount0Raw = L * (sqrtPb - sqrtPa) / (sqrtPa * sqrtPb);
  } else if (sqrtP < sqrtPb) {
    amount0Raw = L * (sqrtPb - sqrtP) / (sqrtP * sqrtPb);
    amount1Raw = L * (sqrtP - sqrtPa);
  } else {
    amount1Raw = L * (sqrtPb - sqrtPa);
  }
  return {
    amount0: amount0Raw / Math.pow(10, dec0),
    amount1: amount1Raw / Math.pow(10, dec1),
  };
}

function inRange(tick, lo, hi) { return tick >= lo && tick < hi; }

// ============================================================================
// Token metadata + prices (Jupiter)
// ============================================================================

async function ensureTokenList() {
  if (state.tokenList) return state.tokenList;
  try {
    const res = await fetch(JUPITER_TOKEN_LIST);
    if (!res.ok) throw new Error(`Jupiter list HTTP ${res.status}`);
    const arr = await res.json();
    const map = new Map();
    // Formato Jupiter v2: cada token tiene { id, symbol, name, decimals, icon, usdPrice }
    for (const t of (arr || [])) {
      if (!t.id) continue;
      map.set(t.id, {
        symbol: t.symbol,
        name: t.name,
        decimals: t.decimals,
        logoURI: t.icon,
      });
      // aprovechamos el usdPrice que viene incluido
      if (typeof t.usdPrice === "number") state.prices[t.id] = t.usdPrice;
    }
    state.tokenList = map;
    return map;
  } catch (e) {
    console.warn("Jupiter token list fallback (sin tokens conocidos):", e);
    state.tokenList = new Map();
    return state.tokenList;
  }
}

async function fetchTokenInfoFallback(mint) {
  // 1) Decimales on-chain — siempre fiable
  let decimals = 0;
  try {
    const info = await rpc("getAccountInfo", [mint, { encoding: "jsonParsed" }]);
    decimals = info?.value?.data?.parsed?.info?.decimals ?? 0;
  } catch {}
  // 2) Helius DAS getAsset para name/symbol/logo — funciona con cualquier mint
  // indexado (incluye xStocks, RWAs, tokens recientes que Jupiter no lista).
  // Sin esto, tokens no-verificados quedaban como "xxx…yyy / Unknown" y la
  // heurística xStock (símbolo TSLAx + name "xStock") no podía detectarlos.
  let symbol = mint.slice(0, 4) + "…" + mint.slice(-4);
  let name = "Unknown";
  let logoURI = null;
  try {
    const asset = await rpc("getAsset", { id: mint });
    const ti = asset?.token_info;
    const md = asset?.content?.metadata;
    if (ti?.symbol) symbol = ti.symbol;
    else if (md?.symbol) symbol = md.symbol;
    if (md?.name) name = md.name;
    if (typeof ti?.decimals === "number") decimals = ti.decimals;
    logoURI = asset?.content?.links?.image || asset?.content?.files?.[0]?.uri || null;
  } catch {}
  return { symbol, name, decimals, logoURI };
}

async function getTokenMeta(mint) {
  const list = await ensureTokenList();
  if (list.has(mint)) return list.get(mint);
  const fallback = await fetchTokenInfoFallback(mint);
  list.set(mint, fallback);
  return fallback;
}

async function fetchPricesUSD(mints) {
  if (!mints.length) return;
  // Solo consultamos los que aún no tenemos en cache (ahorra rate limit)
  const unique = [...new Set(mints)].filter((m) => state.prices[m] === undefined);
  if (!unique.length) return;
  // price v3 admite hasta 50 mints por llamada
  const chunks = [];
  for (let i = 0; i < unique.length; i += 50) chunks.push(unique.slice(i, i + 50));
  for (const chunk of chunks) {
    try {
      const res = await fetch(`${JUPITER_PRICE}?ids=${chunk.join(",")}`);
      if (!res.ok) continue;
      const json = await res.json();
      // v3 devuelve { mint: { usdPrice, decimals, ... } } directo, sin envoltorio data
      for (const mint of chunk) {
        const p = json?.[mint]?.usdPrice;
        if (typeof p === "number") state.prices[mint] = p;
      }
    } catch (e) {
      console.warn("Jupiter price chunk failed:", e);
    }
  }
}

// ============================================================================
// Orca position discovery
// ============================================================================

// ============================================================================
// Jupiter Lend — detección de vault-share tokens (jlUSDC, jlSOL, jlUSDT…).
// Helius DAS los devuelve como FungibleToken con name="jupiter lend USDC" etc.
// Los sacamos del listado idle y los presentamos como posición de lending
// (equivalente a Revert Lend en EVM). El valor en USD ya viene en token_info
// (Jupiter price feed) → balance × price = principal + interés acumulado.
// ============================================================================
const JUPITER_LEND_NAME_RX = /^jupiter\s+lend\s+/i;
const JUPITER_LEND_COLOR_HEX = "#22d3ee"; // cyan-400 (cercano a la marca Jupiter)

function isJupiterLendToken(t) {
  if (!t || !t.name) return false;
  return JUPITER_LEND_NAME_RX.test(t.name);
}

function buildJupiterLendPosition(t) {
  // Extraer activo subyacente: "jupiter lend USDC" → "USDC". Fallback al
  // símbolo: jlUSDC → USDC.
  let asset = "?";
  const m = (t.name || "").match(/jupiter\s+lend\s+(\S+)/i);
  if (m) asset = m[1].toUpperCase();
  else if (/^jl\w+/i.test(t.symbol || "")) asset = t.symbol.replace(/^jl/i, "").toUpperCase();
  const currentValueUSD = t.valueUSD || 0;
  return {
    _lending: true,
    protocol: "jupiter-lend",
    chainName: "Solana",
    mint: t.address, // mint del share token (jlUSDC)
    asset, // símbolo del subyacente (USDC, SOL…)
    shares: t.balance,
    sharePrice: t.priceUSD || null,
    currentValueUSD,
    // No tenemos histórico de depósito sin escanear todas las txs del owner.
    // Para una primera iteración mostramos solo el valor actual; PnL/APR se
    // quedan en null (la card lo refleja con "—").
    depositedUSD: null,
    gainsUSD: null,
    apr: null,
    feesUSD: 0,
    feesPendingUSD: 0,
    feesCollectedUSD: 0,
    ilUSD: null,
    pnlUSD: null,
    inRange: true, closed: false,
    ageDays: 0, openedAt: 0,
    color: hexToColorObj(JUPITER_LEND_COLOR_HEX),
    // Shims para code paths que esperan token0/token1 (charts, history loop, etc.).
    token0: { symbol: asset, decimals: t.decimals || 0, priceUSD: null },
    token1: { symbol: "lending", decimals: 0, priceUSD: null },
    amounts: { amount0: t.balance || 0, amount1: 0 },
    logo: t.logo || null,
  };
}

// Tokens-estafa: airdrops que FALSIFICAN el nombre (un enlace o una red social metidos en el
// símbolo, "U S D C" con espacios, cebos de airdrop) para llevarte a una web que te vacía la
// wallet. El explorador les pone precio porque el estafador monta una pool falsa, así que
// "valen" cientos de dólares que no existen. Se les quita el valor AQUÍ, en el motor, para
// que no cuenten en ningún total (app, Vigía, cachés) ni reciban botones de acción: quedan
// marcados (`scam`) y la UI los pinta con su insignia entre el polvo. Caso real
// (16-nov-2026): "www`discor…" en Arbitrum, 11.288 uds "a $784,29", inflaba el idle de una
// wallet de ~$16 a $800. MISMA heurística que isLikelyScamToken de shell.js: mantener a la par.
function esTokenEstafa(t) {
  const sym = ((t && t.symbol) || "").trim();
  const name = ((t && t.name) || "").trim();
  const hay = `${sym} ${name}`;
  if (/https?:\/\/|\bwww[^a-z0-9\s]|\bt\.me\b|telegram|discord|[a-z0-9-]{2,}\.[a-z]{2,}\/\S/i.test(hay)) return true; // URL / red social / dominio-con-ruta
  if (/\S\s+\S/.test(sym)) return true;                          // símbolo con espacios internos (U S D C, U S D T…)
  if (/\b(airdrop|voucher|giveaway)\b/i.test(hay)) return true;  // cebos típicos de airdrop-scam
  return false;
}
function quitarValorEstafas(tokens) {
  for (const t of (tokens || [])) {
    if (!t || t.scam || !esTokenEstafa(t)) continue;
    t.scam = true;
    t.valueUSDFalso = t.valueUSD || 0; // lo que decía el explorador; solo para diagnóstico
    t.valueUSD = 0; t.priceUSD = 0;
  }
  return tokens;
}

// Lista los tokens fungibles "sueltos" (idle) de la wallet — los que NO están dentro
// de posiciones LP. Helius DAS los devuelve junto con precios USD vía Jupiter en
// `token_info.price_info`. Incluimos también SOL nativo con su balance.
// Devuelve [{ chain, symbol, name, address, decimals, balance, priceUSD, valueUSD, logo }]
async function fetchIdleTokens(ownerAddr) {
  try {
    const assets = await rpc("getAssetsByOwner", {
      ownerAddress: ownerAddr,
      page: 1,
      limit: 1000,
      displayOptions: { showFungible: true, showNativeBalance: true },
    });
    const out = [];
    // 1) SOL nativo (no es un mint, viene aparte en nativeBalance)
    const nb = assets?.nativeBalance;
    if (nb && nb.lamports && nb.lamports > 0) {
      const balance = Number(nb.lamports) / 1e9;
      const priceUSD = typeof nb.price_per_sol === "number" ? nb.price_per_sol : null;
      out.push({
        chain: "solana", symbol: "SOL", name: "Solana",
        address: "So11111111111111111111111111111111111111112", decimals: 9,
        balance, priceUSD, valueUSD: priceUSD != null ? balance * priceUSD : null,
        logo: null, native: true,
      });
    }
    // 2) Fungibles SPL
    for (const a of (assets?.items || [])) {
      if (a.interface !== "FungibleToken" && a.interface !== "FungibleAsset") continue;
      const ti = a.token_info || {};
      const rawBalance = ti.balance != null ? Number(ti.balance) : 0;
      const decimals = ti.decimals != null ? Number(ti.decimals) : 0;
      if (!rawBalance) continue;
      const balance = rawBalance / Math.pow(10, decimals);
      const priceUSD = ti.price_info?.price_per_token ?? null;
      const valueUSD = priceUSD != null ? balance * priceUSD : null;
      out.push({
        chain: "solana",
        symbol: ti.symbol || a.content?.metadata?.symbol || a.id?.slice(0, 4),
        name: a.content?.metadata?.name || ti.symbol || "",
        address: a.id,
        decimals,
        balance, priceUSD, valueUSD,
        logo: a.content?.links?.image || a.content?.files?.[0]?.uri || null,
      });
    }
    return out.sort((a, b) => (b.valueUSD || 0) - (a.valueUSD || 0));
  } catch (e) {
    console.warn("fetchIdleTokens (Solana):", e);
    return [];
  }
}

// Lista NFTs (supply 1) de la wallet vía Helius DAS — compartido entre protocolos.
async function fetchWalletNftCandidates(ownerAddr) {
  setStatus("Listando NFTs de la wallet vía Helius DAS…", "info");
  // Paginamos TODAS las páginas (antes solo la 1ª de 1000 → wallets con muchos
  // NFTs/airdrops perdían posiciones que caían fuera de los primeros 1000).
  // Tope de seguridad 20 páginas (20k NFTs).
  const LIMIT = 1000;
  let page = 1, all = [], total = null;
  while (page <= 20) {
    const assets = await rpc("getAssetsByOwner", {
      ownerAddress: ownerAddr,
      page,
      limit: LIMIT,
      displayOptions: { showFungible: false, showNativeBalance: false },
    });
    const items = assets?.items || [];
    all = all.concat(items);
    if (assets?.total != null) total = assets.total;
    setStatus(`Listando NFTs de la wallet… ${all.length}${total ? "/" + total : ""}`, "info");
    if (items.length < LIMIT) break; // última página
    page++;
  }
  const candidates = all.filter((a) => {
    const supply = a.token_info?.supply;
    return supply === 1 || supply === "1";
  });
  console.log(`[sol-diag] NFTs DAS: ${all.length}${total ? " (total reportado " + total + ")" : ""} en ${page} pág. → candidatos supply=1: ${candidates.length}`);
  return candidates;
}

async function findOrcaPositions(candidates) {
  const orcaProgramBytes = base58Decode(ORCA_WHIRLPOOL_PROGRAM);
  if (!candidates.length) return [];

  setStatus(`Derivando PDAs de Orca para ${candidates.length} NFTs…`, "info");

  // Derivar PDA por cada mint y batch fetch
  const seed = new TextEncoder().encode("position");
  const pdas = [];
  for (const c of candidates) {
    try {
      const mintBytes = base58Decode(c.id);
      if (mintBytes.length !== 32) continue;
      const { pda } = findProgramAddress([seed, mintBytes], orcaProgramBytes);
      pdas.push({ mint: c.id, pda: base58Encode(pda), asset: c });
    } catch (e) {
      // mint inválida, skip
    }
  }

  // getMultipleAccounts admite hasta 100 por llamada
  const chunks = [];
  for (let i = 0; i < pdas.length; i += 100) chunks.push(pdas.slice(i, i + 100));
  const positions = [];
  const expectedDisc = await anchorDisc("Position");

  for (const chunk of chunks) {
    const accounts = await rpc("getMultipleAccounts", [chunk.map((p) => p.pda), { encoding: "base64" }]);
    const values = accounts?.value || [];
    for (let i = 0; i < chunk.length; i++) {
      const v = values[i];
      if (!v || !v.data) continue;
      const [b64] = v.data;
      const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      if (raw.length < 8 || !bytesEqual(raw.subarray(0, 8), expectedDisc)) continue;
      const decoded = await decodeOrcaPosition(raw);
      if (decoded) {
        positions.push({ ...chunk[i], position: decoded });
      }
    }
  }

  return positions;
}

// ============================================================================
// Raydium CLMM (mismo patrón que Orca, layouts distintos)
// ============================================================================

function i32BeBytes(n) {
  const buf = new Uint8Array(4);
  new DataView(buf.buffer).setInt32(0, n, false); // big-endian
  return buf;
}

const RAY_TICK_ARRAY_SIZE = 60;
const RAY_TICK_BYTES = 168; // TickState packed
const RAY_TICKARRAY_HEADER = 8 + 32 + 4; // disc + pool_id + start_tick_index

function getRaydiumTickArrayStartIndex(tickIndex, tickSpacing) {
  const ticksInArray = RAY_TICK_ARRAY_SIZE * tickSpacing;
  return Math.floor(tickIndex / ticksInArray) * ticksInArray;
}

function deriveRaydiumTickArrayPda(poolBytes, startIndex, programBytes) {
  const prefix = new TextEncoder().encode("tick_array");
  const { pda } = findProgramAddress([prefix, poolBytes, i32BeBytes(startIndex)], programBytes);
  return base58Encode(pda);
}

function decodeRaydiumTick(arrayData, tickIndex, startIndex, tickSpacing) {
  const offset = Math.floor((tickIndex - startIndex) / tickSpacing);
  if (offset < 0 || offset >= RAY_TICK_ARRAY_SIZE) return null;
  const base = RAY_TICKARRAY_HEADER + offset * RAY_TICK_BYTES;
  if (base + 68 > arrayData.length) return null;
  const r = new BorshReader(arrayData);
  r.pos = base + 4 + 16 + 16; // skip tick(i32) + liquidityNet(i128) + liquidityGross(u128)
  const feeGrowthOutsideA = r.u128();
  const feeGrowthOutsideB = r.u128();
  return { feeGrowthOutsideA, feeGrowthOutsideB };
}

async function decodeRaydiumPosition(data) {
  const expectedDisc = await anchorDisc("PersonalPositionState");
  if (data.length < 8 || !bytesEqual(data.subarray(0, 8), expectedDisc)) return null;
  const r = new BorshReader(data);
  r.skip(8);  // disc
  r.skip(1);  // bump [u8;1]
  const nftMint = r.pubkey();
  const poolId = r.pubkey();
  const tickLowerIndex = r.i32();
  const tickUpperIndex = r.i32();
  const liquidity = r.u128();
  const feeGrowthInside0Last = r.u128();
  const feeGrowthInside1Last = r.u128();
  const tokenFeesOwed0 = r.u64();
  const tokenFeesOwed1 = r.u64();
  return { nftMint, poolId, tickLowerIndex, tickUpperIndex, liquidity, feeGrowthInside0Last, feeGrowthInside1Last, tokenFeesOwed0, tokenFeesOwed1 };
}

async function decodeRaydiumPool(data) {
  const expectedDisc = await anchorDisc("PoolState");
  if (data.length < 8 || !bytesEqual(data.subarray(0, 8), expectedDisc)) return null;
  const r = new BorshReader(data);
  // offsets exactos del struct PoolState
  r.pos = 9; const ammConfig = r.pubkey();     // @9 (tras disc8 + bump1) — guarda la fee
  r.pos = 73; const tokenMint0 = r.pubkey();   // @73
  const tokenMint1 = r.pubkey();               // @105
  const tokenVault0 = r.pubkey();              // @137
  const tokenVault1 = r.pubkey();              // @169
  r.pos = 233;
  const mintDecimals0 = r.u8();                // @233
  const mintDecimals1 = r.u8();                // @234
  const tickSpacing = r.u16();                 // @235
  const liquidity = r.u128();                  // @237
  const sqrtPriceX64 = r.u128();               // @253
  const tickCurrent = r.i32();                 // @269
  r.skip(4);                                   // padding3 + padding4 @273
  const feeGrowthGlobal0 = r.u128();           // @277
  const feeGrowthGlobal1 = r.u128();           // @293
  return { ammConfig, tokenMint0, tokenMint1, tokenVault0, tokenVault1, mintDecimals0, mintDecimals1, tickSpacing, liquidity, sqrtPriceX64, tickCurrent, feeGrowthGlobal0, feeGrowthGlobal1 };
}

// Raydium guarda la fee en una cuenta AmmConfig aparte (el pool solo referencia su
// pubkey). trade_fee_rate es u32 @47 (tras disc8+bump1+index2+owner32+protocolFeeRate4)
// en unidades 1e-6 → % = trade_fee_rate / 10000 (igual escala que el feeRate de Orca).
function decodeRaydiumAmmConfigFee(data) {
  if (!data || data.length < 51) return null;
  const r = new BorshReader(data);
  r.pos = 47; const tradeFeeRate = r.u32();
  return tradeFeeRate / 10000; // p.ej. 500 → 0.05%
}

async function findRaydiumPositions(candidates) {
  const programBytes = base58Decode(RAYDIUM_CLMM_PROGRAM);
  if (!candidates.length) return [];

  setStatus(`Derivando PDAs de Raydium para ${candidates.length} NFTs…`, "info");
  const seed = new TextEncoder().encode("position");
  const pdas = [];
  for (const c of candidates) {
    try {
      const mintBytes = base58Decode(c.id);
      if (mintBytes.length !== 32) continue;
      const { pda } = findProgramAddress([seed, mintBytes], programBytes);
      pdas.push({ mint: c.id, pda: base58Encode(pda), asset: c });
    } catch (e) { /* skip */ }
  }

  const chunks = [];
  for (let i = 0; i < pdas.length; i += 100) chunks.push(pdas.slice(i, i + 100));
  const positions = [];
  const expectedDisc = await anchorDisc("PersonalPositionState");

  for (const chunk of chunks) {
    const accounts = await rpc("getMultipleAccounts", [chunk.map((p) => p.pda), { encoding: "base64" }]);
    const values = accounts?.value || [];
    for (let i = 0; i < chunk.length; i++) {
      const v = values[i];
      if (!v || !v.data) continue;
      const raw = Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0));
      if (raw.length < 8 || !bytesEqual(raw.subarray(0, 8), expectedDisc)) continue;
      const decoded = await decodeRaydiumPosition(raw);
      if (decoded) positions.push({ ...chunk[i], position: decoded });
    }
  }
  return positions;
}

async function fetchRaydiumPools(positions) {
  const unique = [...new Set(positions.map((p) => p.position.poolId.toBase58()))];
  const chunks = [];
  for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
  const map = new Map();
  for (const chunk of chunks) {
    const accounts = await rpc("getMultipleAccounts", [chunk, { encoding: "base64" }]);
    const values = accounts?.value || [];
    for (let i = 0; i < chunk.length; i++) {
      const v = values[i];
      if (!v || !v.data) continue;
      const raw = Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0));
      const decoded = await decodeRaydiumPool(raw);
      if (decoded) map.set(chunk[i], decoded);
    }
  }
  // Resolver la fee de cada pool leyendo su AmmConfig (1 batch extra). Raydium no
  // guarda la fee en el pool, por eso antes salía sin "fee X%" (a diferencia de Orca).
  try {
    const cfgKeys = [...new Set([...map.values()].map((d) => d.ammConfig?.toBase58()).filter(Boolean))];
    if (cfgKeys.length) {
      const cfgFee = new Map();
      for (let i = 0; i < cfgKeys.length; i += 100) {
        const chunk = cfgKeys.slice(i, i + 100);
        const accs = await rpc("getMultipleAccounts", [chunk, { encoding: "base64" }]);
        const vals = accs?.value || [];
        for (let j = 0; j < chunk.length; j++) {
          const v = vals[j];
          if (!v || !v.data) continue;
          const raw = Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0));
          const fee = decodeRaydiumAmmConfigFee(raw);
          if (fee != null) cfgFee.set(chunk[j], fee);
        }
      }
      for (const d of map.values()) {
        const k = d.ammConfig?.toBase58();
        if (k && cfgFee.has(k)) d.feeTier = cfgFee.get(k);
      }
    }
  } catch (e) { console.warn("[sol] no se pudo leer la fee de los AmmConfig de Raydium:", e?.message || e); }
  return map;
}

async function fetchRaydiumTickArrays(positions, poolsMap, programBytes) {
  const needed = new Map();
  for (const rp of positions) {
    const pool = poolsMap.get(rp.position.poolId.toBase58());
    if (!pool) continue;
    const poolBytes = rp.position.poolId.toBytes();
    for (const tickIdx of [rp.position.tickLowerIndex, rp.position.tickUpperIndex]) {
      const start = getRaydiumTickArrayStartIndex(tickIdx, pool.tickSpacing);
      const pda = deriveRaydiumTickArrayPda(poolBytes, start, programBytes);
      if (!needed.has(pda)) needed.set(pda, true);
    }
  }
  const pdaList = [...needed.keys()];
  const map = new Map();
  for (let i = 0; i < pdaList.length; i += 100) {
    const chunk = pdaList.slice(i, i + 100);
    const accounts = await rpc("getMultipleAccounts", [chunk, { encoding: "base64" }]);
    const values = accounts?.value || [];
    for (let j = 0; j < chunk.length; j++) {
      const v = values[j];
      if (!v || !v.data) continue;
      map.set(chunk[j], Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0)));
    }
  }
  return map;
}

async function enrichRaydiumPositions(rawPositions) {
  if (!rawPositions.length) return [];
  const programBytes = base58Decode(RAYDIUM_CLMM_PROGRAM);

  setStatus(`Leyendo ${new Set(rawPositions.map((p) => p.position.poolId.toBase58())).size} pools de Raydium…`, "info");
  const poolsMap = await fetchRaydiumPools(rawPositions);

  const mints = new Set();
  for (const rp of rawPositions) {
    const pool = poolsMap.get(rp.position.poolId.toBase58());
    if (!pool) continue;
    mints.add(pool.tokenMint0.toBase58());
    mints.add(pool.tokenMint1.toBase58());
  }

  setStatus("Cargando metadatos y precios (Raydium)…", "info");
  await ensureTokenList();
  const metaMap = new Map();
  for (const mint of mints) metaMap.set(mint, await getTokenMeta(mint));
  await fetchPricesUSD([...mints]);

  setStatus("Leyendo tick arrays de Raydium…", "info");
  let tickArrays = new Map();
  try {
    tickArrays = await fetchRaydiumTickArrays(rawPositions, poolsMap, programBytes);
  } catch (e) {
    console.warn("Raydium tick arrays fallo (fees solo settled):", e);
  }

  const enriched = [];
  for (const rp of rawPositions) {
    const p = rp.position;
    const poolAddr = p.poolId.toBase58();
    const pool = poolsMap.get(poolAddr);
    if (!pool) continue;

    const mintA = pool.tokenMint0.toBase58();
    const mintB = pool.tokenMint1.toBase58();
    const tokA = metaMap.get(mintA) || { symbol: shortAddr(mintA), decimals: pool.mintDecimals0 };
    const tokB = metaMap.get(mintB) || { symbol: shortAddr(mintB), decimals: pool.mintDecimals1 };
    // Raydium da los decimales en el pool: preferimos esos si la metadata no los trae
    const dec0 = tokA.decimals ?? pool.mintDecimals0;
    const dec1 = tokB.decimals ?? pool.mintDecimals1;
    const priceA = state.prices[mintA] || 0;
    const priceB = state.prices[mintB] || 0;

    const sqrtP = sqrtPriceX64ToFloat(pool.sqrtPriceX64);
    const amounts = getAmountsFromLiquidity(p.liquidity, sqrtP, p.tickLowerIndex, p.tickUpperIndex, dec0, dec1);
    const currentValueUSD = amounts.amount0 * priceA + amounts.amount1 * priceB;

    // Fees: uncollected via tick arrays + token_fees_owed
    let uncollectedA = 0n, uncollectedB = 0n;
    const poolBytes = p.poolId.toBytes();
    const startLower = getRaydiumTickArrayStartIndex(p.tickLowerIndex, pool.tickSpacing);
    const startUpper = getRaydiumTickArrayStartIndex(p.tickUpperIndex, pool.tickSpacing);
    const lowerArr = tickArrays.get(deriveRaydiumTickArrayPda(poolBytes, startLower, programBytes));
    const upperArr = tickArrays.get(deriveRaydiumTickArrayPda(poolBytes, startUpper, programBytes));
    if (lowerArr && upperArr) {
      const lowerTick = decodeRaydiumTick(lowerArr, p.tickLowerIndex, startLower, pool.tickSpacing);
      const upperTick = decodeRaydiumTick(upperArr, p.tickUpperIndex, startUpper, pool.tickSpacing);
      // reutilizamos computeUncollectedFees con shapes compatibles
      const posCompat = {
        tickLowerIndex: p.tickLowerIndex, tickUpperIndex: p.tickUpperIndex, liquidity: p.liquidity,
        feeGrowthCheckpointA: p.feeGrowthInside0Last, feeGrowthCheckpointB: p.feeGrowthInside1Last,
      };
      const wCompat = { tickCurrentIndex: pool.tickCurrent, feeGrowthGlobalA: pool.feeGrowthGlobal0, feeGrowthGlobalB: pool.feeGrowthGlobal1 };
      const unc = computeUncollectedFees(posCompat, wCompat, lowerTick, upperTick);
      uncollectedA = unc.uncollectedA;
      uncollectedB = unc.uncollectedB;
    }

    const feesA = Number(p.tokenFeesOwed0 + uncollectedA) / Math.pow(10, dec0);
    const feesB = Number(p.tokenFeesOwed1 + uncollectedB) / Math.pow(10, dec1);
    const feesPendingUSD = feesA * priceA + feesB * priceB;

    const closed = p.liquidity === 0n;
    const inR = inRange(pool.tickCurrent, p.tickLowerIndex, p.tickUpperIndex);

    enriched.push({
      protocol: "raydium",
      id: rp.pda,
      mint: rp.mint,
      whirlpool: poolAddr,
      vaults: [pool.tokenVault0.toBase58(), pool.tokenVault1.toBase58()],
      feeTier: pool.feeTier ?? null, // leída del AmmConfig en fetchRaydiumPools
      tickSpacing: pool.tickSpacing,
      tickLower: p.tickLowerIndex,
      tickUpper: p.tickUpperIndex,
      tick: pool.tickCurrent,
      liquidity: p.liquidity,
      closed,
      inRange: inR,
      token0: { mint: mintA, symbol: tokA.symbol, decimals: dec0, priceUSD: priceA },
      token1: { mint: mintB, symbol: tokB.symbol, decimals: dec1, priceUSD: priceB },
      amounts,
      currentValueUSD,
      feesA, feesB, feesPendingUSD,
    });
  }
  return enriched;
}

async function fetchWhirlpoolsFor(positions) {
  const unique = [...new Set(positions.map((p) => p.position.whirlpool.toBase58()))];
  const chunks = [];
  for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
  const map = new Map();
  for (const chunk of chunks) {
    const accounts = await rpc("getMultipleAccounts", [chunk, { encoding: "base64" }]);
    const values = accounts?.value || [];
    for (let i = 0; i < chunk.length; i++) {
      const v = values[i];
      if (!v || !v.data) continue;
      const raw = Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0));
      const decoded = await decodeWhirlpool(raw);
      if (decoded) map.set(chunk[i], decoded);
    }
  }
  return map;
}

// ============================================================================
// Enrichment (junta position + whirlpool + metadatos + precios)
// ============================================================================

async function enrichOrcaPositions(rawPositions) {
  if (!rawPositions.length) return [];

  // Fetch whirlpools en batch
  setStatus(`Leyendo ${new Set(rawPositions.map((p) => p.position.whirlpool.toBase58())).size} pools…`, "info");
  const whirlpoolsMap = await fetchWhirlpoolsFor(rawPositions);

  // Recopilar mints únicos
  const mints = new Set();
  for (const rp of rawPositions) {
    const w = whirlpoolsMap.get(rp.position.whirlpool.toBase58());
    if (!w) continue;
    mints.add(w.tokenMintA.toBase58());
    mints.add(w.tokenMintB.toBase58());
  }

  setStatus("Cargando metadatos y precios de tokens…", "info");
  await ensureTokenList();
  // metadata de cada mint (los que falten en la lista verificada se resuelven on-chain)
  const metaMap = new Map();
  for (const mint of mints) {
    metaMap.set(mint, await getTokenMeta(mint));
  }
  await fetchPricesUSD([...mints]);

  // TickArrays para calcular fees no recogidas (uncollected)
  setStatus("Leyendo tick arrays para fees pendientes…", "info");
  const orcaProgramBytes = base58Decode(ORCA_WHIRLPOOL_PROGRAM);
  let tickArrays = new Map();
  try {
    tickArrays = await fetchTickArrays(rawPositions, whirlpoolsMap, orcaProgramBytes);
  } catch (e) {
    console.warn("No se pudieron leer tick arrays (fees solo mostrarán lo settled):", e);
  }

  const enriched = [];
  for (const rp of rawPositions) {
    const p = rp.position;
    const wAddr = p.whirlpool.toBase58();
    const w = whirlpoolsMap.get(wAddr);
    if (!w) continue;

    const mintA = w.tokenMintA.toBase58();
    const mintB = w.tokenMintB.toBase58();
    const tokA = metaMap.get(mintA);
    const tokB = metaMap.get(mintB);
    const priceA = state.prices[mintA] || 0;
    const priceB = state.prices[mintB] || 0;

    const sqrtP = sqrtPriceX64ToFloat(w.sqrtPrice);
    // sqrtP corresponde a precio de B en términos de A en el pool (sin ajustar por decimales)
    // El cálculo de amounts a partir de liquidity necesita la sqrtP *no normalizada* —
    // así que la usamos directamente con la fórmula V3.
    const amounts = getAmountsFromLiquidity(
      p.liquidity, sqrtP, p.tickLowerIndex, p.tickUpperIndex,
      tokA.decimals || 0, tokB.decimals || 0,
    );

    const currentValueUSD = amounts.amount0 * priceA + amounts.amount1 * priceB;

    // Fees pendientes = feeOwed (settled) + uncollected (calculado de los tick arrays)
    let uncollectedA = 0n, uncollectedB = 0n;
    const whirlpoolBytes = p.whirlpool.toBytes();
    const startLower = getTickArrayStartIndex(p.tickLowerIndex, w.tickSpacing);
    const startUpper = getTickArrayStartIndex(p.tickUpperIndex, w.tickSpacing);
    const lowerArr = tickArrays.get(deriveTickArrayPda(whirlpoolBytes, startLower, orcaProgramBytes));
    const upperArr = tickArrays.get(deriveTickArrayPda(whirlpoolBytes, startUpper, orcaProgramBytes));
    if (lowerArr && upperArr) {
      const lowerTick = decodeTickFromArray(lowerArr, p.tickLowerIndex, startLower, w.tickSpacing);
      const upperTick = decodeTickFromArray(upperArr, p.tickUpperIndex, startUpper, w.tickSpacing);
      const unc = computeUncollectedFees(p, w, lowerTick, upperTick);
      uncollectedA = unc.uncollectedA;
      uncollectedB = unc.uncollectedB;
    }

    // total raw (settled + uncollected), en unidades base del token
    const feesA = Number(p.feeOwedA + uncollectedA) / Math.pow(10, tokA.decimals || 0);
    const feesB = Number(p.feeOwedB + uncollectedB) / Math.pow(10, tokB.decimals || 0);
    const feesPendingUSD = feesA * priceA + feesB * priceB;

    const closed = p.liquidity === 0n;
    const inR = inRange(w.tickCurrentIndex, p.tickLowerIndex, p.tickUpperIndex);

    enriched.push({
      protocol: "orca",
      id: rp.pda,
      mint: rp.mint,
      whirlpool: wAddr,
      vaults: [w.tokenVaultA.toBase58(), w.tokenVaultB.toBase58()],
      feeTier: w.feeRate / 10000, // bps a %
      tickSpacing: w.tickSpacing,
      tickLower: p.tickLowerIndex,
      tickUpper: p.tickUpperIndex,
      tick: w.tickCurrentIndex,
      liquidity: p.liquidity,
      closed,
      inRange: inR,
      token0: { mint: mintA, ...tokA, priceUSD: priceA },
      token1: { mint: mintB, ...tokB, priceUSD: priceB },
      amounts,
      currentValueUSD,
      feesA, feesB, feesPendingUSD,
    });
  }
  return enriched;
}

// ============================================================================
// Formatting helpers
// ============================================================================

// fmtUSD, fmtUSDc y fmtToken viven en common.js (compartidos con evm/app.js).

function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

// pnlColor y fmtPct viven en common.js (compartidos con evm/app.js).

// Traduce un error técnico a una causa legible para el usuario.
function classifyError(msg) {
  const m = String(msg || "");
  if (/\b401\b|Inicia sesión|Sesión inválida|autenticaci/i.test(m)) return "Para analizar, inicia sesión o configura tu Helius API key en Settings.";
  if (/\b403\b|no está autorizada|no autorizado/i.test(m)) return "Tu cuenta no está autorizada.";
  if (/\b429\b|Demasiadas|rate.?limit|Límite/i.test(m)) return "Límite de peticiones alcanzado. Reintenta en un momento.";
  if (/Falta Helius|proxy/i.test(m)) return "Falta Helius API key o proxy configurado (abre Settings).";
  if (/Failed to fetch|NetworkError|timeout|502|503|504/i.test(m)) return "Error de red o servicio no disponible. Reintenta en un momento.";
  return `Error: ${m.slice(0, 100)}`;
}

// ============================================================================
// Settings UI
// ============================================================================

function openSettings() {
  document.getElementById("settings-overlay").classList.remove("hidden");
  document.getElementById("settings-panel").classList.remove("hidden");
  renderSettings();
}

function closeSettings(e) {
  if (e && e.target && e.target.id !== "settings-overlay") return;
  document.getElementById("settings-overlay").classList.add("hidden");
  document.getElementById("settings-panel").classList.add("hidden");
}

function renderSettings() {
  document.getElementById("cfg-helius-key").value = state.heliusKey;
  document.getElementById("cfg-birdeye-key").value = state.birdeyeKey;
  const container = document.getElementById("protocol-config");
  container.innerHTML = "";
  for (const [key, p] of Object.entries(PROTOCOLS)) {
    const row = document.createElement("div");
    row.className = "flex items-center gap-2 text-xs";
    const status = p.enabled
      ? `<span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">activo</span>`
      : `<span class="chip bg-slate-700 text-slate-400">próximamente</span>`;
    row.innerHTML = `
      <div class="w-3 h-3 rounded-full shrink-0" style="background:${p.color}"></div>
      <div class="flex-1 text-slate-300">${p.name}</div>
      ${status}
    `;
    container.appendChild(row);
  }
}

function saveSettings() {
  state.heliusKey = document.getElementById("cfg-helius-key").value.trim();
  state.birdeyeKey = document.getElementById("cfg-birdeye-key").value.trim();
  localStorage.setItem("sol:heliusKey", state.heliusKey);
  localStorage.setItem("sol:birdeyeKey", state.birdeyeKey);
  closeSettings();
  setStatus("Settings guardadas.", "ok");
}

// ============================================================================
// Protocol chips
// ============================================================================

function renderProtocolChips() {
  const container = document.getElementById("protocol-chips");
  container.innerHTML = "";
  for (const [key, p] of Object.entries(PROTOCOLS)) {
    const active = state.selectedProtocols.includes(key);
    const disabled = !p.enabled;
    const btn = document.createElement("button");
    btn.title = disabled ? "Próximamente" : p.name;
    btn.disabled = disabled;
    const baseCls = disabled
      ? "chip border border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed"
      : active
        ? "chip border border-[#ECE600] bg-[#ECE600]/15 text-yellow-200"
        : "chip border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700";
    btn.className = baseCls;
    btn.innerHTML = `<span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>${p.name}${disabled ? " <span class=\"text-amber-400\">⚠</span>" : ""}`;
    if (!disabled) {
      btn.onclick = () => {
        if (active) state.selectedProtocols = state.selectedProtocols.filter((k) => k !== key);
        else state.selectedProtocols.push(key);
        localStorage.setItem("sol:selectedProtocols", JSON.stringify(state.selectedProtocols));
        renderProtocolChips();
      };
    }
    container.appendChild(btn);
  }
}

// ============================================================================
// Status / loading
// ============================================================================

function setStatus(msg, kind) {
  const el = document.getElementById("status-msg");
  if (!msg) { el.classList.add("hidden"); el.textContent = ""; return; }
  el.classList.remove("hidden");
  const palette = {
    ok: "text-emerald-400",
    err: "text-rose-400",
    info: "text-slate-300",
  }[kind || "info"];
  el.className = `mt-3 text-sm ${palette}`;
  el.textContent = msg;
}

function setLoading(loading) {
  state.loading = loading;
  const btn = document.getElementById("btn-analyze");
  btn.disabled = loading;
  btn.textContent = loading ? "Analizando…" : "Analizar";
}

// ============================================================================
// Render
// ============================================================================

function aggregate(positions) {
  return positions.reduce((acc, p) => {
    acc.current += p.currentValueUSD || 0;
    acc.fees += p.feesPendingUSD || 0;
    if (p.closed) acc.closed++;
    else if (p.inRange) acc.inRange++;
    else acc.outRange++;
    return acc;
  }, { current: 0, fees: 0, inRange: 0, outRange: 0, closed: 0 });
}

// Color distinto y estable por pool (mismo color en tarjetas y gráficos)
function distinctColor(i) {
  const hue = Math.round((i * 137.508) % 360);
  return { line: `hsl(${hue} 70% 60%)`, fill: `hsl(${hue} 70% 60% / 0.15)` };
}
function hexToColorObj(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return { line: `rgb(${r} ${g} ${b})`, fill: `rgb(${r} ${g} ${b} / 0.15)` };
}
// Mismo color para todas las posiciones del MISMO protocolo (Orca amarillo, Raydium
// magenta). Si no hay protocolo conocido → fallback rotativo.
function assignColors(list) {
  list.forEach((p, i) => {
    if (p.color) return; // ya viene precomputado (p. ej. Jupiter Lend)
    const proto = p.protocol && PROTOCOLS[p.protocol];
    p.color = (proto && hexToColorObj(proto.color)) || distinctColor(i);
  });
}

function renderAll() {
  renderSummary();
  renderPositions();
  renderCharts();
}

function renderSummary() {
  const section = document.getElementById("summary-section");
  if (!state.positions.length) { section.classList.add("hidden"); return; }
  section.classList.remove("hidden");
  // Las cerradas SIEMPRE cuentan en los totales del resumen.
  const agg = aggregate(state.positions);
  document.getElementById("sum-positions").textContent = state.positions.length;
  document.getElementById("sum-positions-sub").textContent = agg.closed
    ? `${agg.inRange} en rango · ${agg.outRange} fuera · ${agg.closed} cerradas`
    : `${agg.inRange} en rango · ${agg.outRange} fuera`;
  document.getElementById("sum-current").textContent = fmtUSD(agg.current);
  document.getElementById("sum-fees").textContent = fmtUSD(agg.fees);
  document.getElementById("sum-range").textContent = `${agg.inRange}/${state.positions.length - agg.closed || 0}`;
}

function renderPositions() {
  const section = document.getElementById("positions-section");
  const empty = document.getElementById("empty-state");
  if (!state.positions.length) { section.classList.add("hidden"); return; }
  empty.classList.add("hidden");
  section.classList.remove("hidden");

  const sorters = {
    value: (a, b) => b.currentValueUSD - a.currentValueUSD,
    fees: (a, b) => b.feesPendingUSD - a.feesPendingUSD,
  };
  const list = [...state.positions].sort(sorters[state.sortBy] || sorters.value);
  // Las cerradas (liquidez retirada) van a una sección colapsada aparte para no
  // estorbar; siguen contando en todos los cálculos (resumen, histórico…).
  const openList = list.filter((p) => !p.closed);
  const closedList = list.filter((p) => p.closed);

  const container = document.getElementById("positions-list");
  container.innerHTML = "";
  for (const p of openList) container.appendChild(positionCard(p));

  const closedSection = document.getElementById("closed-section");
  const closedContainer = document.getElementById("closed-list");
  if (closedContainer) closedContainer.innerHTML = "";
  if (closedSection) {
    if (closedList.length) {
      const totVal = closedList.reduce((s, p) => s + (p.currentValueUSD || 0), 0);
      const totFees = closedList.reduce((s, p) => s + (p.feesPendingUSD || 0), 0);
      const cnt = document.getElementById("closed-count");
      if (cnt) cnt.textContent = `${closedList.length} · ${fmtUSD(totVal)} · ${fmtUSD(totFees)} fees`;
      for (const p of closedList) closedContainer.appendChild(positionCard(p));
      closedSection.classList.remove("hidden");
    } else {
      closedSection.classList.add("hidden");
    }
  }
}

// rangeBarHTML vive en common.js (compartido con evm/app.js).

// Devuelve { url, label } con el enlace a la web para gestionar la posición.
// - Orca: deep-link `/pools/<whirlpool>` (patrón usado por DexScreener/Birdeye).
// - Raydium: portfolio (`/portfolio/`). Probamos deep-links por pool ID
//   (`?token=<pool>` y `?search=<pool>` sobre `/liquidity-pools/`) leyendo
//   el frontend V3 público pero NO funcionan en la web desplegada — verificado
//   por el usuario. El portfolio sí carga y muestra las posiciones del wallet
//   conectado, así que es el enlace fiable.
// - Jupiter Lend → página general (no expone deep-link por vault).
function managementLinkSol(p) {
  if (p._lending) {
    if (p.protocol === "jupiter-lend") return { url: "https://jup.ag/lend", label: "Jupiter Lend" };
    return null;
  }
  if (p.protocol === "orca") {
    return p.whirlpool
      ? { url: `https://www.orca.so/pools/${p.whirlpool}`, label: "Orca" }
      : { url: "https://www.orca.so/portfolio", label: "Orca" };
  }
  if (p.protocol === "raydium") {
    return { url: "https://raydium.io/portfolio/", label: "Raydium" };
  }
  return null;
}

function managementFooterHTML(link) {
  if (!link) return "";
  return `
    <div class="flex justify-end pt-1">
      <a href="${link.url}" target="_blank" rel="noopener noreferrer"
         class="text-[11px] text-purple-300 hover:text-purple-200 inline-flex items-center gap-1">
        Gestionar en ${link.label} ↗
      </a>
    </div>`;
}

// Visor 📜 del LENDING de Solana (Jupiter Lend) — gemelo del de Revert Lend en EVM.
// Aquí tampoco hay eventos de cobro: el interés se acumula en el precio de la share,
// así que la columna útil es el CAPITAL DENTRO (neto tras cada movimiento). El valor
// en dólares del momento va en el tooltip del importe (los subyacentes no siempre son
// estables: en jlSOL las cantidades son SOL y el USD de entonces no es el de hoy).
// Capital que queda DENTRO tras cada movimiento, en la moneda del vault: lo metido menos lo
// sacado, sin bajar de cero — si un retiro saca más de lo que había dentro, lo que sobra era
// interés. UNA sola cuenta para la tabla «📜 logs» y para la línea «capital dentro» de la ficha:
// así no pueden decir cosas distintas. Mismo criterio que capitalDentroSerie de evm/app.js.
function capitalDentroSerie(events) {
  const evs = (events || []).filter((e) => e && isFinite(e.amt) && e.amt > 0);
  let dentro = 0;
  const serie = evs.map((e) => {
    dentro += e.type === "dep" ? e.amt : -e.amt;
    if (dentro < 1e-9) dentro = 0;
    return dentro;
  });
  return { evs, serie };
}

// Coste EN DÓLARES de lo que queda dentro tras cada movimiento, a PRECIO MEDIO — el mismo
// criterio que el «precio medio de entrada» de los tokens sueltos. Un depósito suma lo que valía
// ese día; un retiro se lleva su parte proporcional del coste (lo que sale, sale a su precio
// medio); si no queda nada dentro, el coste vuelve a cero y lo siguiente empieza de nuevo.
// Recibe los movimientos y la serie de capitalDentroSerie: recorre exactamente la misma cuenta.
function costeDentroSerie(evs, serie) {
  let coste = 0, antes = 0;
  return evs.map((e, i) => {
    const dentro = serie[i];
    if (e.type === "dep") coste += e.usd;
    else coste = antes > 0 ? coste * (dentro / antes) : 0;
    if (dentro === 0) coste = 0;
    antes = dentro;
    return coste;
  });
}

// Lo que la ficha de un préstamo ABIERTO enseña como «capital dentro»: el último valor de esa
// cuenta. El «depo» de antes es depositedUSD: TODO lo depositado desde el principio, sin restar
// retiros y en dólares del día de cada depósito; con retiros de por medio no dice lo que hay
// dentro (y contradice a la tabla). Solo cambia lo que se pinta: depositedUSD, withdrawnUSD,
// las ganancias y los totales siguen igual.
//   · Estable (USDC…): un token = $1, así que se pinta en dólares. `retiradas` = el interés que
//     ya salió del vault con los retiros (dentro − (metido − sacado)).
//   · No estable (SOL…): se pinta en tokens, con el coste en dólares al lado. Sin retiros el
//     coste es depositedUSD y la ficha cuadra: coste + precio + interés = valor.
//   · No estable CON retiros: el coste de lo que queda dentro se lleva a PRECIO MEDIO
//     (costeDentroSerie) y el efecto del precio se parte en dos: `precioDentro` (lo que queda
//     dentro a precio de hoy menos su coste; es lo que pinta la caja) y `precioRetirado` (el resto
//     de _precioUSD: lo que el precio ya dio o quitó con lo retirado; va a «detalles»). Cuadra:
//     coste + precioDentro + interés − interés ya retirado (a precio de hoy) = valor.
// Devuelve null —y la ficha pinta el «depo» de siempre— si el préstamo está cerrado, si el
// historial está incompleto o si los movimientos no dan las mismas sumas que la ficha.
function capitalDentroAhora(p) {
  if (!p || p.closed || p._histIncompleta || p.depositedUSD == null || !isFinite(p.depositedUSD)) return null;
  const { evs, serie } = capitalDentroSerie(p._lendEvents);
  if (!evs.length) return null;
  const dep = evs.reduce((t, e) => t + (e.type === "dep" ? e.amt : 0), 0);
  const wd = evs.reduce((t, e) => t + (e.type === "dep" ? 0 : e.amt), 0);
  const dentro = serie[serie.length - 1];
  if (p._noEstable) {
    const tok = p._lendTok;
    if (!tok || Math.abs(dep - tok.dep) > 1e-6 * Math.max(1, tok.dep)) return null;
    if (!(wd > 0) && !(tok.wd > 0)) return { noEstable: true, dentro, retiradas: 0 };
    // Con retiros. Todo lo que sigue tiene que cuadrar con lo que la ficha ya calculó; si no, «depo».
    if (Math.abs(wd - tok.wd) > 1e-6 * Math.max(1, tok.wd)) return null;
    const usdDe = (tipoDep) => evs.reduce((t, e) => t + ((e.type === "dep") === tipoDep ? e.usd : 0), 0);
    const cercaUSD = (a, b) => isFinite(a) && Math.abs(a - b) <= Math.max(0.01, 1e-6 * Math.abs(b));
    if (!cercaUSD(usdDe(true), p.depositedUSD) || !cercaUSD(usdDe(false), p.withdrawnUSD || 0)) return null;
    const sub = p._subyacenteAhora, interes = p._interesTok;
    if (p.gainsUSD == null || !isFinite(p.gainsUSD) || interes == null || !isFinite(interes)) return null;
    if (p._precioUSD == null || !isFinite(p._precioUSD) || !(sub > 0) || !(p.currentValueUSD > 0)) return null;
    const retiradas = Math.max(0, dentro - (dep - wd)); // interés (en tokens) que ya salió con los retiros
    if (Math.abs(dentro + interes - retiradas - sub) > 4e-6 * Math.max(1, sub)) return null; // lo de dentro + su interés = lo que hay en el vault
    const costes = costeDentroSerie(evs, serie);
    const coste = costes[costes.length - 1];
    if (!isFinite(coste) || coste < 0) return null;
    const precio = p.currentValueUSD / sub; // precio de hoy del activo, el mismo con el que se valoró la ficha
    const precioDentro = dentro * precio - coste;
    return { noEstable: true, conRetiros: true, dentro, coste, retiradas, retiradasUSD: retiradas * precio, precioDentro, precioRetirado: p._precioUSD - precioDentro };
  }
  const cerca = (a, b) => Math.abs(a - b) <= Math.max(0.01, 0.002 * Math.abs(b));
  if (!cerca(dep, p.depositedUSD) || !cerca(wd, p.withdrawnUSD || 0)) return null; // ficha y movimientos no hablan del mismo historial (o el activo no vale $1)
  return { noEstable: false, dentro, retiradas: Math.max(0, dentro - (dep - wd)) };
}

function solLendingLogHTML(p) {
  const { evs, serie } = capitalDentroSerie(p._lendEvents);
  if (!evs.length) return "";
  const fmtDate = (ts) => {
    if (!ts) return "—";
    const d = new Date(ts * 1000);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" })
      + " " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const fmtAmt = (n) => (!(n > 0) ? "0" : n >= 1 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toFixed(6));
  const fmtTx = (sig) => sig
    ? `<a href="https://solscan.io/tx/${sig}" target="_blank" class="font-mono text-fuchsia-300 hover:underline">${sig.slice(0, 6)}…${sig.slice(-4)}</a>`
    : `<span class="text-slate-600">—</span>`;
  const rows = evs.map((e, i) => {
    const esDep = e.type === "dep";
    const dentro = serie[i];
    const tip = (e.usd != null && isFinite(e.usd)) ? ` title="≈ ${fmtUSD(e.usd)} en ese momento"` : "";
    return `
      <tr class="border-t border-slate-800">
        <td class="px-2 py-1 text-slate-400">${fmtDate(e.ts)}</td>
        <td class="px-2 py-1 whitespace-nowrap">${esDep
          ? `<span class="text-emerald-300 font-semibold">Depósito</span>`
          : `<span class="text-rose-300 font-semibold">Retiro</span>`}</td>
        <td class="px-2 py-1 font-mono text-right ${esDep ? "text-emerald-300" : "text-rose-300"}"${tip}><span class="lp-blur">${esDep ? "+" : "−"}${fmtAmt(e.amt)}</span></td>
        <td class="px-2 py-1 font-mono text-slate-300 text-right"><span class="lp-blur">${fmtAmt(dentro)}</span></td>
        <td class="px-2 py-1 text-right">${fmtTx(e.sig)}</td>
      </tr>`;
  }).join("");
  return `
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200 cursor-pointer select-none">📜 logs (${evs.length})</summary>
      <div class="mt-2">
        <div class="overflow-x-auto -mx-1 mt-1">
          <table class="text-[11px] w-full min-w-[340px]">
            <thead>
              <tr class="text-slate-500 text-left align-bottom">
                <th class="px-2 py-1 font-medium">Fecha</th>
                <th class="px-2 py-1 font-medium">Tipo</th>
                <th class="px-2 py-1 font-medium text-right">${p.asset}</th>
                <th class="px-2 py-1 font-medium text-right">Capital dentro</th>
                <th class="px-2 py-1 font-medium text-right">Tx</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="text-[10px] text-slate-500 italic px-2 pt-1">Tus movimientos de capital en el vault. El interés no aparece como movimiento: no se cobra, se va acumulando en el valor de tus participaciones${p.closed ? " (por eso retiraste más de lo que metiste)" : " (por eso el valor actual es mayor que el capital dentro)"}.</div>
        </div>
      </div>
    </details>`;
}

// Card de lending (Jupiter Lend en Solana). Mismo layout que la de Revert Lend
// del lado EVM para que la vista Portfolio sea consistente entre cadenas.
function lendingCard(p) {
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 hover:border-slate-700 transition";
  if (p.color) el.style.borderLeft = `3px solid ${p.color.line}`;
  // Datos inertes (solo lectura) para que el active-management de [pro] inyecte los
  // botones Añadir/Quitar de Jupiter Lend. [main] no los usa: nunca firma. Solo en
  // posiciones ABIERTAS — una cerrada no admite depósito ni retiro.
  if (!p.closed && p.protocol === "jupiter-lend" && p.mint) {
    el.setAttribute("data-jup-lend-mint", p.mint);       // mint de la participación (jlUSDC…)
    el.setAttribute("data-jup-lend-asset", p.asset || ""); // símbolo del subyacente
  }
  const gain = p.gainsUSD;
  const protoLabel = p.protocol === "jupiter-lend" ? "Jupiter Lend" : (p.protocol || "Lending");
  const shareSymbol = p.protocol === "jupiter-lend" ? `jl${p.asset}` : "shares";
  const sharesTxt = p.shares != null ? fmtToken(p.shares, shareSymbol) : "";
  // Activo que NO vale $1 (SOL, BTC…): el valor en dólares se mueve con su precio, y eso no es
  // interés. La ficha lo separa: interés (en el activo y en $) por un lado, precio por otro.
  const noEst = !!p._noEstable;
  const depTokTxt = (noEst && p._lendTok && p._lendTok.dep > 0) ? ` · ${fmtToken(p._lendTok.dep, p.asset)}` : "";
  const cd = capitalDentroAhora(p); // null → se pinta el «depo» de siempre
  const conRet = !!(cd && cd.conRetiros); // no estable del que ya se ha retirado algo
  const hayPrecioRet = conRet && Math.abs(cd.precioRetirado) >= 0.005;
  const precioRetTxt = hayPrecioRet ? `${cd.precioRetirado > 0 ? "+" : ""}${fmtUSD(cd.precioRetirado)}` : "";
  const precioLinea = conRet
    ? (Math.abs(cd.precioDentro) >= 0.005
        ? `<div class="text-[10px] text-slate-400 mt-0.5">${infoToggle(
            `precio de ${p.asset}: <span class="${pnlColor(cd.precioDentro)}">${cd.precioDentro > 0 ? "+" : ""}${fmtUSD(cd.precioDentro)}</span>`,
            `Lo que valen hoy los ${p.asset} que siguen dentro menos lo que te costaron: solo cambia porque ${p.asset} ${cd.precioDentro >= 0 ? "sube" : "baja"} de precio. <b>No es interés</b>: no entra en Ganancias ni en las fees del portfolio, y se da la vuelta si el precio cambia de sentido.${hayPrecioRet ? ` Lo que el precio ya te dio o te quitó con lo que retiraste (${precioRetTxt}) está aparte, en «▾ detalles».` : ""}`)}</div>`
        : "")
    : (noEst && p._precioUSD != null && isFinite(p._precioUSD) && Math.abs(p._precioUSD) >= 0.005)
    ? `<div class="text-[10px] text-slate-400 mt-0.5">${infoToggle(
        `precio de ${p.asset}: <span class="${pnlColor(p._precioUSD)}">${p._precioUSD > 0 ? "+" : ""}${fmtUSD(p._precioUSD)}</span>`,
        `Lo que ha cambiado el valor en dólares solo porque ${p.asset} ha ${p._precioUSD >= 0 ? "subido" : "bajado"} de precio ${p.closed ? "entre que lo depositaste y lo retiraste" : "desde que lo depositaste"}. <b>No es interés</b>: no entra en Ganancias ni en las fees del portfolio${p.closed ? "" : ", y se da la vuelta si el precio cambia de sentido"}.`)}</div>`
    : "";
  const interesTokLinea = (noEst && gain != null && p._interesTok != null)
    ? `<div class="text-[10px] text-slate-400 mt-0.5">${p._interesTok > 0 ? "+" : ""}${fmtToken(p._interesTok, p.asset)}</div>`
    : "";
  const tipoHoy = (p.tipoHoy != null && isFinite(p.tipoHoy) && p.tipoHoy > 0) ? p.tipoHoy : null;
  const capitalLinea = !cd
    ? `<div class="text-[10px] text-slate-400 mt-0.5">depo ${p.depositedUSD == null ? "—" : fmtUSD(p.depositedUSD)}${depTokTxt}</div>`
    : cd.noEstable
      ? `<div class="text-[10px] text-slate-400 mt-0.5">capital dentro ${fmtToken(cd.dentro, p.asset)}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">${conRet
          ? infoToggle(`coste ${fmtUSD(cd.coste)}`, `Lo que te costaron en dólares los ${p.asset} que siguen dentro, a su precio medio de entrada. Cada retiro se lleva su parte de ese coste.`)
          : `coste ${fmtUSD(p.depositedUSD)}`}</div>`
      : `<div class="text-[10px] text-slate-400 mt-0.5">capital dentro ${fmtUSD(cd.dentro)}</div>`;
  const retiradasLinea = (cd && !cd.noEstable && gain != null && cd.retiradas >= 0.005)
    ? `<div class="text-[10px] text-slate-400 mt-0.5">${infoToggle(`ya retiradas ${fmtUSD(cd.retiradas)}`,
        `Interés que ya salió del vault con tus retiros. El resto de las ganancias sigue dentro, sumado al valor actual. Por eso el capital dentro más las ganancias no da el valor actual.`)}</div>`
    : (conRet && gain != null && cd.retiradasUSD >= 0.005)
    ? `<div class="text-[10px] text-slate-400 mt-0.5">${infoToggle(`ya retiradas ${fmtToken(cd.retiradas, p.asset)}`,
        `Interés que ya salió del vault con tus retiros (${fmtUSD(cd.retiradasUSD)} al precio de hoy). El resto de las ganancias sigue dentro, sumado al valor actual. Por eso el coste, el precio y las ganancias no suman el valor actual.`)}</div>`
    : "";
  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${p.color ? p.color.line : "#22d3ee"}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">${protoLabel} · ${p.chainName || "Solana"}</span>
        </div>
        <div class="font-semibold mt-0.5 truncate">${p.asset} (lending)</div>
        <div class="text-[11px] text-slate-400">${[p.closed ? "" : sharesTxt, p.openedAt ? `abierta ${new Date(p.openedAt * 1000).toISOString().slice(0, 10)} (${Math.round(p.ageDays || 0)}d${p.closed ? ", cerrada" : ""})` : ""].filter(Boolean).join(" · ")}</div>
      </div>
      <div class="flex flex-col items-end gap-1 shrink-0">
        ${p.reconstructed ? `<span class="chip bg-violet-500/15 text-violet-300 border border-violet-500/30" title="Lending CERRADO, reconstruido del histórico on-chain (depósitos/retiros). Interés realizado ≈ retirado − depositado.">≈ reconstruida</span>` : ""}
        ${p.closed ? `<span class="chip bg-slate-700 text-slate-300">cerrada</span>` : ""}
        <span class="chip bg-sky-500/15 text-sky-300 border border-sky-500/30">préstamo</span>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-2 text-xs">
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Valor actual</div>
        <div class="font-semibold">${fmtUSD(p.currentValueUSD)}</div>
        ${capitalLinea}
        ${precioLinea}
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Ganancias (interés)</div>
        <div class="font-semibold ${gain == null ? "" : pnlColor(gain)}">${gain == null ? "—" : fmtUSD(gain)}</div>
        ${interesTokLinea}
        ${retiradasLinea}
        <div class="text-[10px] text-slate-400 mt-0.5">${p.apr == null
          ? (p._histIncompleta ? infoToggle("APR — · historial incompleto",
              `Las participaciones de la cadena (${fmtToken(p.shares || 0, shareSymbol)}) no cuadran con los depósitos y retiros del historial: falta algún movimiento que el índice todavía no muestra, o entró jl sin contrapartida (una transferencia entre wallets). Antes que contar un depósito como interés, se deja en blanco y no se suma a las fees. Se completa solo en cuanto cuadre.`)
            : (noEst && gain == null && p.depositedUSD != null) ? infoToggle("APR — · interés sin comprobar",
              `El interés de un préstamo de ${p.asset} se mide en ${p.asset}: lo que sale del vault (o hay ahora en él) menos lo que depositaste. En este análisis no se ha podido comprobar con la cadena —no se leyó el vault, o algún movimiento no cuadra— y, antes que enseñar la subida o bajada del precio como si fuera interés, se deja en blanco y no se suma a las fees. Si fue un fallo de lectura, se rellena solo en el siguiente análisis.`)
            : p._aprTooEarly ? `APR — <span class="text-slate-500">(esperando ≥ 1 día)</span>` : "APR —")
          : infoToggle(`APR ~ ${p.apr.toFixed(1)}% · MPR ~ ${(p.apr / 12).toFixed(2)}%`,
              `Anualizado sobre el <b>capital medio</b> del periodo${p.aprBaseUSD ? " (" + fmtUSD(p.aprBaseUSD) + ")" : ""}, no sobre el de hoy. Si no fuera así, meter dinero nuevo hundiría el APR sin que el vault hubiera cambiado de tasa: el interés viejo se repartiría entre un capital que aún no lo ha generado.${tipoHoy != null ? " <b>Hoy paga</b> es otra cosa: el tipo que Jupiter publica para este vault ahora mismo (con incentivos, si los hay). Cambia cada día." : ""}`)}</div>
        ${tipoHoy != null ? `<div class="text-[10px] text-slate-400 mt-0.5">hoy paga ~${tipoHoy.toFixed(1)}%</div>` : ""}
      </div>
    </div>
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">▾ detalles</summary>
      <div class="mt-2 space-y-1 text-slate-400">
        <div>Vault token: <a href="https://solscan.io/token/${p.mint}" target="_blank" class="font-mono text-slate-300 hover:text-fuchsia-300">${shortAddr(p.mint)}</a></div>
        <div>Activo subyacente: ${p.asset}</div>
        ${p._priceFromOnchain
          ? `<div class="text-emerald-300">Precio share on-chain: <span class="font-semibold">${fmtUSD(p.sharePrice)}</span>${p._heliusSharePrice != null ? ` <span class="text-slate-500">(Jupiter feed daba ${fmtUSD(p._heliusSharePrice)})</span>` : ""}</div>`
          : p._priceFromTx
            ? `<div class="text-amber-300">Precio share corregido: <span class="font-semibold">${fmtUSD(p.sharePrice)}</span> <span class="text-slate-500">(derivado on-chain de tu última operación; Jupiter daba ${fmtUSD(p._heliusSharePrice)})</span></div>`
            : (p.sharePrice != null ? `<div>Precio share: ${fmtUSD(p.sharePrice)}</div>` : "")}
        ${p.withdrawnUSD ? `<div>Total retirado: ${fmtUSD(p.withdrawnUSD)}</div>` : ""}
        ${hayPrecioRet ? `<div>Precio de ${p.asset} en lo ya retirado: <span class="${pnlColor(cd.precioRetirado)}">${precioRetTxt}</span></div>` : ""}
        ${(noEst && p._lendTok && p._subyacenteAhora > 0) ? `<div>En el vault ahora: ${fmtToken(p._subyacenteAhora, p.asset)} · depositado ${fmtToken(p._lendTok.dep, p.asset)}${p._lendTok.wd > 0 ? ` · retirado ${fmtToken(p._lendTok.wd, p.asset)}` : ""}</div>` : ""}
        <div class="text-[10px] text-slate-500 mt-1">${p._priceFromOnchain
          ? "Valor actual leído directamente del vault on-chain de Jupiter Lend (campo token_exchange_price del Lending account). Coste base reconstruido del histórico de transacciones del owner."
          : p.pnlBasis === "tx-scan"
            ? (p._priceFromTx
                ? "Coste base, interés y precio share reconstruidos del histórico de transacciones del owner (verdad on-chain — el price feed de Jupiter/Helius no cuadraba con el último depósito real)."
                : "Coste base e interés reconstruidos del histórico de transacciones (Helius). Precio share del feed de Jupiter (Helius).")
            : "Histórico de depósitos no disponible (sin Helius). Valor actual = shares × precio Jupiter."}</div>
      </div>
    </details>
    ${solLendingLogHTML(p)}
    ${managementFooterHTML(managementLinkSol(p))}`;
  return el;
}

// Acordeón "📜 logs" para cards Solana (Orca / Raydium), análogo al de EVM.
// La fuente son los eventos clasificados que `enrichSolanaPnL` reconstruye desde
// las txs de Helius y guarda en `p._eventLog` ({ts, sig, mint, dir, amount, usd,
// mixed, cls}). cls ∈ deposit | withdraw | withdraw (mixed) | refund (mixed) | fee.
// A diferencia de EVM (par token0/token1 por fila), aquí cada evento es de UN
// mint, así que la tabla muestra Token + Cantidad + USD por fila.
function solEventLogHTML(p) {
  const events = (p._eventLog || []).filter((e) => e && e.amount > 0);
  if (!events.length) return "";

  const symOf = (m) => {
    if (p.token0 && p.token0.mint === m) return p.token0.symbol;
    if (p.token1 && p.token1.mint === m) return p.token1.symbol;
    const md = state.tokenList && state.tokenList.get(m);
    return (md && md.symbol) || (m ? m.slice(0, 4) + "…" + m.slice(-4) : "?");
  };

  // Cash flows = movimientos de capital (depósito/retiro/reembolso).
  // Fees = fees cobradas. (Solana no tiene "compound" trackeado como EVM.)
  const isFee = (e) => e.cls === "fee";
  const cashFlows = events.filter((e) => !isFee(e));
  const fees = events.filter(isFee);

  const uid = `sollog-${p.mint}`;
  const typeLabel = (cls) => {
    if (cls === "deposit") return `<span class="text-emerald-300 font-semibold">Depósito</span>`;
    if (cls === "fee") return `<span class="text-cyan-300 font-semibold">Fee cobrada</span>`;
    if (cls && cls.indexOf("refund") === 0) return `<span class="text-amber-300 font-semibold">Reembolso</span>`;
    if (cls && cls.indexOf("withdraw") === 0) return `<span class="text-rose-300 font-semibold">Retiro</span>`;
    return `<span class="text-slate-400">${cls || "?"}</span>`;
  };
  const fmtDate = (ts) => {
    const d = new Date(ts * 1000);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" })
      + " " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const fmtAmt = (n) => {
    if (!n || !isFinite(n)) return "—";
    if (n >= 1) return n.toFixed(4);
    if (n >= 0.0001) return n.toFixed(6);
    return n.toExponential(2);
  };
  const fmtUsd = (n) => (n != null && isFinite(n)) ? "$" + n.toFixed(2) : "—";
  const fmtTx = (sig) => sig
    ? `<a href="https://solscan.io/tx/${sig}" target="_blank" class="font-mono text-fuchsia-300 hover:underline">${sig.slice(0, 6)}…${sig.slice(-4)}</a>`
    : `<span class="text-slate-600">—</span>`;

  const tableFor = (evts, emptyMsg) => {
    if (!evts.length) return `<div class="text-xs text-slate-500 italic py-3 text-center">${emptyMsg}</div>`;
    return `
      <div class="overflow-x-auto -mx-1 mt-1">
        <table class="text-[11px] w-full min-w-[420px]">
          <thead>
            <tr class="text-slate-500 text-left">
              <th class="px-2 py-1 font-medium whitespace-nowrap">Fecha</th>
              <th class="px-2 py-1 font-medium">Tipo</th>
              <th class="px-2 py-1 font-medium">Token</th>
              <th class="px-2 py-1 font-medium text-right">Cantidad</th>
              <th class="px-2 py-1 font-medium text-right">USD</th>
              <th class="px-2 py-1 font-medium text-right">Tx</th>
            </tr>
          </thead>
          <tbody>
            ${evts.map((e) => `
              <tr class="border-t border-slate-800">
                <td class="px-2 py-1 text-slate-400 whitespace-nowrap">${fmtDate(e.ts)}</td>
                <td class="px-2 py-1 whitespace-nowrap">${typeLabel(e.cls)}</td>
                <td class="px-2 py-1 text-slate-300">${symOf(e.mint)}</td>
                <td class="px-2 py-1 font-mono text-slate-300 text-right">${fmtAmt(e.amount)}</td>
                <td class="px-2 py-1 font-mono text-slate-400 text-right">${fmtUsd(e.usd)}</td>
                <td class="px-2 py-1 text-right">${fmtTx(e.sig)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  };

  return `
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200 cursor-pointer select-none">📜 logs (${events.length})</summary>
      <div class="mt-2">
        <div class="flex gap-1 border-b border-slate-800 mb-1 text-[11px]">
          <button data-tab-btn="cashflows" data-uid="${uid}" class="px-3 py-1.5 border-b-2 border-emerald-400 text-emerald-300 font-semibold">Cash flows (${cashFlows.length})</button>
          <button data-tab-btn="fees" data-uid="${uid}" class="px-3 py-1.5 border-b-2 border-transparent text-slate-400 hover:text-slate-200">Fees (${fees.length})</button>
        </div>
        <div data-tab-panel="cashflows" data-uid="${uid}">${tableFor(cashFlows, "Sin depósitos ni retiros registrados.")}</div>
        <div data-tab-panel="fees" data-uid="${uid}" class="hidden">${tableFor(fees, "Sin fees cobradas registradas.")}</div>
      </div>
    </details>
  `;
}

// Ficha compacta para posiciones CERRADAS reconstruidas desde el histórico (NFT
// quemado al cerrar). No hay ticks/amounts/liquidez vivos → mostramos par + fees
// cobradas + depo/retirado, con un chip "≈ reconstruida" (importes aproximados).
function reconstructedCard(p) {
  const proto = PROTOCOLS[p.protocol] || { name: "Solana", color: "#a78bfa" };
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3";
  el.style.borderLeft = "3px solid #a78bfa";
  el.dataset.reconstructed = "1";
  const fmtDay = (ts) => ts ? new Date(ts * 1000).toISOString().slice(0, 10) : null;
  const realId = p.mint && !String(p.mint).startsWith("recon-");
  const hasWp = p.whirlpool && !String(p.whirlpool).startsWith("recon-");
  // Solo mostramos PnL/IL/coste si capturamos depósito Y retiro (histórico completo);
  // si no (apertura/cierre fuera de la ventana ~1000 txs), evitamos números que no cuadran.
  const hasMoney = (p.depositedUSD || 0) > 0.01 && (p.withdrawnUSD || 0) > 0.01;
  const hasRange = p.tickLower != null && p.tickUpper != null;
  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${proto.color}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">${proto.name}</span>
        </div>
        <div class="font-semibold mt-0.5 flex items-center gap-1.5 min-w-0"><span class="truncate">${p.token0.symbol} / ${p.token1.symbol}</span>${poolPairChartHTML(p)}</div>
        ${(() => {
          const parts = [];
          if (p.feeTier != null) parts.push(`fee ${p.feeTier.toFixed(2)}%`);
          const o = fmtDay(p.openedAt), cl = fmtDay(p.closedAt);
          if (o && cl) parts.push(`abierta ${o} · cerrada ${cl} (${Math.round(p.ageDays || 0)}d)`);
          else if (cl) parts.push(`cerrada ${cl}`);
          return parts.length ? `<div class="text-[11px] text-slate-400">${parts.join(" · ")}</div>` : "";
        })()}
      </div>
      <div class="flex flex-col items-end gap-1 shrink-0">
        <span class="chip bg-slate-700 text-slate-300">cerrada</span>
        <span class="chip bg-violet-500/15 text-violet-300 border border-violet-500/30" title="Posición reconstruida desde el histórico de transacciones on-chain (el NFT se quemó al cerrar). Importes REALIZADOS y APROXIMADOS: fees vs retiros por heurística y precios históricos por día.">≈ reconstruida</span>
      </div>
    </div>

    ${hasRange ? rangeBarHTML(p.tickLower, p.tickUpper, p.tick, p.token0.decimals, p.token1.decimals, false, true, p.token0.symbol, p.token1.symbol) : ""}

    <div class="grid grid-cols-2 gap-2 text-xs">
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Retirado (al cierre)</div>
        <div class="font-semibold">${fmtUSD(p.withdrawnUSD || 0)}</div>
        <div class="text-[10px] text-slate-500 mt-0.5">posición cerrada · sin saldo vivo</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(
          `<span class="text-[10px] uppercase tracking-wide text-slate-500">Fees cobradas</span>`,
          `Valor de las fees cobradas (aprox.): lo retenido <b>idle</b> a precio de hoy más lo vendido a USDC al precio del día.${p._feesAtCollectUSD != null ? ` <span style="color:#94a3b8">Al cobrarlas: ${fmtUSD(p._feesAtCollectUSD)}.</span>` : ""}`
        )}
        <div class="font-semibold text-emerald-400">${fmtUSD(p.feesCollectedUSD || 0)}</div>
      </div>
      ${hasMoney ? `
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">IL vs HODL</span>`, `IL REALIZADO (aprox.): lo que extrajiste al cerrar frente a haber mantenido (HODL) los tokens depositados, ambos a precios del cierre. No incluye gas.`)}
        <div class="font-semibold ${pnlColor(p.ilUSD)}">${fmtUSD(p.ilUSD)}</div>
        <div class="text-[10px] ${pnlColor(p.ilUSD)} mt-0.5">${fmtPct(p.ilPct)}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">PnL neto (realizado)</span>`, `Retirado + fees − depositado. Estimación: fees vs retiros por heurística y precios históricos por día; no incluye gas.`)}
        <div class="font-semibold ${pnlColor(p.pnlUSD)}">${fmtUSD(p.pnlUSD)}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">coste ${fmtUSD(p.depositedUSD)}${p.hodlUSD != null && Math.abs(p.hodlUSD - p.depositedUSD) > 0.01 ? " · HODL " + fmtUSD(p.hodlUSD) : ""}</div>
      </div>` : ""}
    </div>

    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">▾ detalles</summary>
      <div class="mt-2 space-y-1 text-slate-400">
        ${realId ? `<div>Position NFT: <a href="https://solscan.io/token/${p.mint}" target="_blank" class="font-mono text-slate-300 hover:text-purple-300">${shortAddr(p.mint)}</a> <span class="text-[10px] text-slate-500">(quemado)</span></div>` : ""}
        ${hasWp ? `<div>Whirlpool: <a href="https://solscan.io/account/${p.whirlpool}" target="_blank" class="font-mono text-slate-300 hover:text-purple-300">${shortAddr(p.whirlpool)}</a></div>` : ""}
        ${hasRange ? `<div>Rango ticks: ${p.tickLower} → ${p.tickUpper}</div>` : ""}
        ${hasMoney ? `
        <div class="pt-1 mt-1 border-t border-slate-800">Depositado (coste): ${fmtUSD(p.depositedUSD)}</div>
        <div>Retirado: ${fmtUSD(p.withdrawnUSD)} · Fees cobradas: ${fmtUSD(p.feesCollectedUSD)}</div>
        ${p.hodlUSD != null ? `<div>Valor HODL al cierre: ${fmtUSD(p.hodlUSD)}</div>` : ""}` : ""}
        <div class="text-[10px] text-slate-500">Reconstruida del histórico on-chain (NFT quemado al cerrar). Importes realizados y aproximados; el histórico previo a las últimas ~1000 txs del wallet puede estar incompleto.</div>
      </div>
    </details>
    ${solEventLogHTML(p)}
    ${managementFooterHTML(managementLinkSol(p))}
  `;
  return el;
}

function positionCard(p) {
  if (p._lending) return lendingCard(p);
  if (p.reconstructed) return reconstructedCard(p);
  const proto = PROTOCOLS[p.protocol];
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 hover:border-slate-700 transition";
  if (p.color) el.style.borderLeft = `3px solid ${p.color.line}`;

  const rangeChip = p.closed
    ? `<span class="chip bg-slate-700 text-slate-300">cerrada</span>`
    : p.inRange
      ? `<span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">en rango</span>`
      : `<span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">fuera de rango</span>`;

  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${p.color ? p.color.line : proto.color}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">${proto.name}</span>
        </div>
        <div class="font-semibold mt-0.5 flex items-center gap-1.5 min-w-0"><span class="truncate">${p.token0.symbol} / ${p.token1.symbol}</span>${poolPairChartHTML(p)}</div>
        ${(() => {
          const parts = [];
          if (p.feeTier != null) parts.push(`fee ${p.feeTier.toFixed(2)}%`);
          if (p.openedAt) parts.push(`abierta ${new Date(p.openedAt * 1000).toISOString().slice(0, 10)} (${Math.round(p.ageDays || 0)}d)`);
          return parts.length ? `<div class="text-[11px] text-slate-400">${parts.join(" · ")}</div>` : "";
        })()}
      </div>
      ${rangeChip}
    </div>

    ${rangeBarHTML(p.tickLower, p.tickUpper, p.tick, p.token0.decimals, p.token1.decimals, p.inRange, p.closed, p.token0.symbol, p.token1.symbol)}

    <div class="grid grid-cols-2 gap-2 text-xs">
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Valor actual</div>
        <div class="font-semibold">${fmtUSD(p.currentValueUSD)}</div>
        ${(() => {
          const v0 = (p.amounts.amount0 || 0) * (p.token0.priceUSD || 0);
          const v1 = (p.amounts.amount1 || 0) * (p.token1.priceUSD || 0);
          const tot = v0 + v1;
          const pct0 = tot > 0 ? (v0 / tot) * 100 : 0;
          const pct1 = tot > 0 ? (v1 / tot) * 100 : 0;
          return `
            <div class="text-[10px] text-slate-400 mt-0.5">${fmtToken(p.amounts.amount0, p.token0.symbol)} <span class="text-slate-500">(${pct0.toFixed(1)}%)</span></div>
            <div class="text-[10px] text-slate-400">${fmtToken(p.amounts.amount1, p.token1.symbol)} <span class="text-slate-500">(${pct1.toFixed(1)}%)</span></div>
          `;
        })()}
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(
          `<span class="text-[10px] uppercase tracking-wide text-slate-500">Fees</span>`,
          `Fees cobradas a <b>valor realizable</b>: lo que sigues teniendo <b>idle</b> valorado a precio de HOY, más lo que vendiste a USDC valorado al precio del día del swap. "Pendientes" usa precio actual.${p._feesAtCollectUSD != null ? ` <span style="color:#94a3b8">Al cobrarlas valían ${fmtUSD(p._feesAtCollectUSD)}.</span>` : ""}`
        )}
        ${p.pnlBasis === "birdeye" ? `<div class="font-semibold text-emerald-400 leading-tight">${fmtUSD(p.feesCollectedUSD || 0)} <span class="text-[10px] font-normal text-slate-400">cobradas</span></div>` : ""}
        <div class="font-semibold text-amber-300 leading-tight">${fmtUSD(p.feesPendingUSD)} <span class="text-[10px] font-normal text-slate-400">pendientes</span></div>
        <div class="text-[10px] text-slate-400 mt-0.5">${!(p.apr != null && isFinite(p.apr)) ? "APR fees ~ —" : infoToggle(
          `APR fees ~ ${p.apr.toFixed(1)}% · MPR ~ ${(p.apr / 12).toFixed(2)}%`,
          `Anualizado sobre el <b>capital medio</b> del periodo${p.aprBaseUSD ? " (" + fmtUSD(p.aprBaseUSD) + ")" : ""}, no sobre el de hoy. Si no fuera así, añadir liquidez hundiría el APR sin que el pool hubiera cambiado de ritmo: las fees viejas se repartirían entre un capital que aún no las ha generado.`)}</div>
        <div class="text-[10px] text-slate-400">${fmtToken(p.feesA, p.token0.symbol)}</div>
        <div class="text-[10px] text-slate-400">${fmtToken(p.feesB, p.token1.symbol)}</div>
      </div>
      ${p.pnlBasis === "birdeye" ? (() => {
        const src = p.pnlUsedYahoo ? "DefiLlama + Yahoo Finance (fallback xStocks)" : "DefiLlama";
        // Movimiento recién firmado que el registro aún no ve: el valor YA está
        // actualizado pero el retiro/depósito no está contado, así que el PnL y el IL
        // saldrían mal. Se dicen en espera en vez de enseñar un número que no toca.
        if (p._sinIndexar) {
          const hace = Math.max(1, Math.round((Date.now() / 1000 - p._sinIndexar.ts) / 60));
          const enlace = p._sinIndexar.sig ? ` <a href="https://solscan.io/tx/${p._sinIndexar.sig}" target="_blank" class="underline text-amber-200/80">ver la tx</a>` : "";
          return `
      <div class="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2 col-span-2">
        <div class="text-[11px] text-amber-200 leading-snug">⏳ <b>Movimiento reciente sin indexar</b> (hace ~${hace} min).${enlace}</div>
        <div class="text-[10px] text-amber-200/70 mt-0.5">El valor de arriba ya es el bueno —se lee de la cadena—, pero el movimiento todavía no está en el registro, así que el PnL y el IL saldrían mal. Vuelve a analizar en unos minutos.</div>
      </div>`;
        }
        return `
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">IL vs HODL</span>`, `Valor actual del LP frente a haber mantenido (HODL) los tokens depositados. Estimación con precios históricos de ${src}; no incluye gas.`)}
        <div class="font-semibold ${pnlColor(p.ilUSD)}">${fmtUSD(p.ilUSD)}</div>
        <div class="text-[10px] ${pnlColor(p.ilUSD)} mt-0.5">${fmtPct(p.ilPct)}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">PnL neto</span>`, `Valor actual + retirado + fees − depositado, con precios históricos de ${src}. Estimación: fees y retiros se separan por heurística y NO incluye gas.`)}
        <div class="font-semibold ${pnlColor(p.pnlUSD)}">${fmtUSD(p.pnlUSD)}</div>
        ${pnlInBaseHTML(p.pnlUSD, p.token0.symbol, p.token1.symbol, p.token0.priceUSD, p.token1.priceUSD)}
        <div class="text-[10px] text-slate-400 mt-0.5">coste ${fmtUSD(p.depositedUSD)}${p.hodlUSD != null && Math.abs(p.hodlUSD - p.depositedUSD) > 0.01 ? " · HODL " + fmtUSD(p.hodlUSD) : ""}</div>
        ${pnlBreakdownHTML(p.pnlUSD, p.ilUSD, (p.feesCollectedUSD || 0) + (p.feesPendingUSD || 0))}
      </div>`;
      })() : ""}
    </div>

    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">▾ detalles</summary>
      <div class="mt-2 space-y-1 text-slate-400">
        <div>Position NFT: <a href="https://solscan.io/token/${p.mint}" target="_blank" class="font-mono text-slate-300 hover:text-purple-300">${shortAddr(p.mint)}</a></div>
        <div>Whirlpool: <a href="https://solscan.io/account/${p.whirlpool}" target="_blank" class="font-mono text-slate-300 hover:text-purple-300">${shortAddr(p.whirlpool)}</a></div>
        <div>Rango ticks: ${p.tickLower} → ${p.tickUpper} (actual: ${p.tick})</div>
        <div>tickSpacing: ${p.tickSpacing} <span class="text-[10px] text-slate-500">(granularidad mínima del rango — saltos de ${(p.tickSpacing * 0.01).toFixed(2)}% de precio)</span></div>
        <div>Liquidez: <span class="font-mono">${p.liquidity.toString()}</span></div>
        ${p.pnlBasis === "birdeye" ? `
        <div class="pt-1 mt-1 border-t border-slate-800">Depositado (coste): ${fmtUSD(p.depositedUSD)}</div>
        <div>Retirado: ${fmtUSD(p.withdrawnUSD)} · Fees cobradas: ${fmtUSD(p.feesCollectedUSD)}</div>
        <div>Valor HODL hoy: ${fmtUSD(p.hodlUSD)}</div>
        <div class="text-[10px] text-slate-500">PnL/IL con precios históricos de ${p.pnlUsedYahoo
          ? `DefiLlama + <span class="text-amber-300">Yahoo Finance</span> (fallback xStocks: la acción subyacente como proxy del xToken)`
          : "DefiLlama"} (estimación; fees vs retiros por heurística).</div>` : ""}
      </div>
    </details>
    ${solEventLogHTML(p)}
    ${managementFooterHTML(managementLinkSol(p))}
  `;
  return el;
}

function renderCharts() {
  const section = document.getElementById("charts-section");
  if (!state.positions.length) { section.classList.add("hidden"); return; }
  section.classList.remove("hidden");
  renderValueChart();
}

// barValueLabels (plugin Chart.js) vive en common.js (compartido con evm/app.js).

function renderValueChart() {
  const top = [...state.positions]
    .sort((a, b) => b.currentValueUSD - a.currentValueUSD)
    .slice(0, 8);
  const labels = top.map((p) => p._lending ? `${p.asset} (lending)` : `${p.token0.symbol}/${p.token1.symbol}`);
  const data = top.map((p) => p.currentValueUSD);
  const bg = top.map((p) => (p.color ? p.color.line : (PROTOCOLS[p.protocol] && PROTOCOLS[p.protocol].color) || "#22d3ee"));

  if (charts.value) charts.value.destroy();
  charts.value = new Chart(document.getElementById("chart-value"), {
    type: "bar",
    data: { labels, datasets: [{ label: "Valor (USD)", data, backgroundColor: bg, borderRadius: 6 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 20 } },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtUSD(ctx.parsed.y)}` } },
      },
      scales: {
        x: { ticks: { color: "#94a3b8" }, grid: { color: "#1e293b" } },
        y: { ticks: { color: "#94a3b8", callback: (v) => fmtUSDc(v) }, grid: { color: "#1e293b" } },
      },
    },
    plugins: [barValueLabels],
  });
}

// ============================================================================
// Analyze flow
// ============================================================================

async function analyze() {
  try { await ensureNoble(); }
  catch (e) { setStatus(e.message || "Error cargando cifrado Solana", "err"); return; }
  const addr = document.getElementById("addr-input").value.trim();
  if (!isValidSolanaAddress(addr)) { setStatus("Dirección Solana no válida (base58, 32-44 chars).", "err"); return; }
  if (!state.heliusKey && !PROXY_BASE) { setStatus("Falta Helius API key. Abre Settings.", "err"); openSettings(); return; }
  if (!state.selectedProtocols.length) { setStatus("Selecciona al menos un protocolo.", "err"); return; }

  state.address = addr;
  state.positions = [];
  // el cache de transacciones (histórico) se reutiliza por TTL; no se invalida aquí
  setLoading(true);
  setStatus("Analizando…", "info");

  document.getElementById("empty-state").classList.add("hidden");
  document.getElementById("positions-section").classList.add("hidden");
  document.getElementById("summary-section").classList.add("hidden");
  document.getElementById("charts-section").classList.add("hidden");

  try {
    let all = [];
    // Una sola llamada DAS compartida por todos los protocolos basados en NFT
    const candidates = await fetchWalletNftCandidates(addr);

    if (state.selectedProtocols.includes("orca")) {
      const rawOrca = await findOrcaPositions(candidates);
      console.log(`[sol-diag] Orca Whirlpools: ${rawOrca.length} posiciones detectadas (de ${candidates.length} NFTs)`);
      const enrichedOrca = await enrichOrcaPositions(rawOrca);
      all = all.concat(enrichedOrca);
    }
    if (state.selectedProtocols.includes("raydium")) {
      const rawRay = await findRaydiumPositions(candidates);
      console.log(`[sol-diag] Raydium CLMM: ${rawRay.length} posiciones detectadas (de ${candidates.length} NFTs). OJO: solo CLMM; los pools "Standard"/CPMM usan LP token fungible y NO se detectan aquí.`);
      const enrichedRay = await enrichRaydiumPositions(rawRay);
      all = all.concat(enrichedRay);
    }
    // (Meteora / clásicos: pendientes)

    state.positions = all;
    assignColors(state.positions);

    // Tokens "idle" — los que están en la wallet pero no están metidos en LPs.
    // Reusa la misma respuesta de Helius (showFungible) + Jupiter via token_info.price_info.
    state.idleTokens = quitarValorEstafas(await fetchIdleTokens(addr).catch(() => []));

    // Jupiter Lend: los vault-share tokens (jlUSDC, jlSOL…) NO son idle, son
    // posiciones de lending. Los sacamos del listado idle y los añadimos a
    // state.positions como `_lending: true` (mismo patrón que Revert Lend en EVM).
    const jlTokens = (state.idleTokens || []).filter(isJupiterLendToken);
    if (jlTokens.length) {
      state.idleTokens = state.idleTokens.filter((t) => !isJupiterLendToken(t));
      for (const t of jlTokens) state.positions.push(buildJupiterLendPosition(t));
      // Reconstruir coste base / interés / APR escaneando las txs del owner
      // (silencioso: si falla, la card sigue funcionando con depo/gains "—").
      try { await enrichJupiterLendCost(addr); } catch (e) { console.warn("enrichJupiterLendCost:", e); }
      // Leer el ratio share→underlying directo del vault on-chain — la verdad
      // exacta en este instante, sin lag del feed de Helius/Jupiter. Re-calcula
      // currentValueUSD + gainsUSD + apr con el sharePrice on-chain. Se ejecuta
      // DESPUÉS de enrichJupiterLendCost porque depende de depositedUSD para
      // recomputar las ganancias.
      try { await enrichJupiterLendFromVault(); } catch (e) { console.warn("enrichJupiterLendFromVault:", e); }
    }

    // PnL real + IL vs HODL con precios históricos (Birdeye, vía key propia o proxy)
    let beWarn = "";
    let beError = null;
    if (all.length && (state.birdeyeKey || PROXY_BASE)) {
      setStatus("Calculando PnL e IL con históricos (DefiLlama)…", "info");
      try { await enrichSolanaPnL(addr); } catch (e) { console.warn("enrichSolanaPnL:", e); }
      // ¿Se movió algo que el registro todavía no ve? (retiro/depósito recién firmado)
      try { await marcarMovimientosSinIndexar(); } catch (e) { console.warn("sin-indexar:", e); }
      const st = state._beStats || {};
      if (st.ok === 0 && (st.denied > 0)) {
        beWarn = " ⚠ Tu plan de Birdeye no permite precios históricos (o la key es inválida): PnL/IL no disponible.";
        beError = "el plan no permite histórico (o key inválida)";
      } else if (st.ok === 0 && st.rate > 0) {
        beWarn = " ⚠ Birdeye limitó las peticiones (rate limit): PnL/IL incompleto, reintenta en un momento.";
        beError = "rate limit";
      } else if (st.ok === 0 && st.error > 0) {
        beWarn = " ⚠ No se pudo obtener histórico de Birdeye: PnL/IL no disponible.";
        beError = "error de petición";
      } else if (st.partial > 0) {
        beWarn = ` ⚠ ${st.partial} posición(es) sin histórico completo (ni en DefiLlama ni en Yahoo Finance — típico de tokens nuevos o depósitos pre-IPO): PnL/IL omitido en ellas.`;
      }
    }

    // Indicador "convertir a USDC" en tokens idle (no-stables): adjuntamos a cada
    // token su precio de entrada (del coste base reconstruido) y el rango de 30d.
    // La UI (shell.js) pinta el badge "vs entrada" + termómetro. Solo tokens con
    // algo de valor (no polvo) para no disparar llamadas Birdeye innecesarias.
    try {
      const entry = state.tokenEntry || {};
      for (const t of (state.idleTokens || [])) {
        const mint = t.address;
        if (!mint || SOL_STABLES.has(mint)) continue;
        if (t.priceUSD == null && t.balance) t.priceUSD = (t.valueUSD || 0) / t.balance;
        if (entry[mint] != null) t.entryPx = entry[mint];
        if ((t.valueUSD || 0) >= 0.25) {
          const rg = await priceRange30d(mint, t).catch(() => null);
          if (rg) t.range30d = rg;
        }
      }
    } catch (e) { console.warn("[idle-indicator]", e); }

    // Reconstruir posiciones CERRADAS/QUEMADAS desde el histórico (en Solana cerrar
    // quema el NFT → no se descubren por holdings). Recupera sus fees cobradas.
    if (state.heliusKey || PROXY_BASE) {
      try {
        const openVaults = new Set();
        for (const p of state.positions) for (const v of (p.vaults || [])) if (v) openVaults.add(v);
        setStatus("Reconstruyendo posiciones cerradas del histórico…", "info");
        const recon = await reconstructClosedSol(addr, openVaults);
        if (recon.length) { state.positions.push(...recon); console.log(`[sol-diag] reconstruidas ${recon.length} posición(es) cerrada(s)/quemada(s) del histórico`); }
      } catch (e) { console.warn("[sol-recon]", e); }
      // Lending CERRADO (Jupiter Lend): al retirar todo, el share token desaparece de los
      // holdings → se detecta escaneando las txs (interés realizado = retirado − depositado).
      // Reutiliza el histórico ya cacheado por reconstructClosedSol → coste ~0.
      try {
        const lendRecon = await reconstructClosedJupiterLend(addr);
        if (lendRecon.length) state.positions.push(...lendRecon);
      } catch (e) { console.warn("[jl-recon]", e); }
    }

    // Lo que paga HOY cada vault de Jupiter Lend, para sus fichas (abiertas y cerradas). Solo
    // se pinta: no entra en ningún cálculo. Si la lectura falla, la ficha sale sin esa línea.
    try {
      const jlPos = state.positions.filter((p) => p && p._lending && p.protocol === "jupiter-lend" && p.mint);
      if (jlPos.length && typeof document !== "undefined") {
        const tipos = await jupLendTiposHoy();
        for (const p of jlPos) p.tipoHoy = tipos.get(p.mint) || null;
      }
    } catch (e) { console.warn("[jl-tipo-hoy]", e); }

    // Valor realizable de fees (parte A wallet + parte B por posición), YA con las
    // reconstruidas incluidas en el inventario por token. best-effort.
    try { await applyRealizableFeesSol(addr); } catch (e) { console.warn("applyRealizableFeesSol:", e); }

    state.analysisStatus = {
      ok: !beError,
      errors: beError ? [{ source: "Birdeye", reason: beError }] : [],
    };

    if (!all.length) {
      setStatus(`Sin posiciones para ${shortAddr(addr)} en los protocolos activos.`, "info");
    } else {
      const enRango = all.filter((p) => !p.closed && p.inRange).length;
      setStatus(`${all.length} posiciones (${enRango} en rango).${beWarn}`, beWarn ? "err" : "ok");
    }
    renderAll();
  } catch (e) {
    console.error(e);
    setStatus(classifyError(e && e.message), "err");
    state.analysisStatus = { ok: false, errors: [{ source: "Solana", reason: classifyError(e?.message) || (e?.message || "error") }] };
  } finally {
    setLoading(false);
  }
}

// ============================================================================
// Histórico real de Solana (Orca/Raydium) vía Helius Enhanced Transactions API.
// Reconstruye, a nivel de wallet, el capital aportado y fees en el tiempo:
//   tx con source RAYDIUM/ORCA → transfers del owner: envía = depósito, recibe = fee/retiro.
// ============================================================================
const SOL_STABLES = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);
// Descarga (y cachea) las transacciones enriquecidas de Helius para un owner.
const TX_CACHE_TTL = 10 * 60 * 1000; // el histórico de transacciones casi no cambia → cache 10 min

// ── F-cache fase 2: almacén PERSISTENTE por wallet con cursor por FIRMA ──
// Las transacciones son historia inmutable y solo-añade → se guardan en localStorage
// y cada análisis baja SOLO el tramo nuevo (páginas desde el head hasta encontrar la
// última firma vista). Antes: historia completa (hasta 10 páginas de Helius) en cada
// análisis frío. SOLTX_VER invalida el almacén entero si cambia el shape.
const SOLTX_VER = 1;
// Se persisten ADELGAZADAS a los campos que los parsers usan de verdad (auditado:
// firma/fecha/fuente + transfers + instrucciones con data/cuentas para los
// discriminadores CLMM y la atribución por posición). accountData/nativeTransfers/
// events/description no se usan en ningún sitio y son el ~80% del peso (~8KB→~1,5KB).
function slimTx(tx) {
  const slimIx = (ix) => ({
    programId: ix.programId,
    data: ix.data,
    accounts: ix.accounts,
    innerInstructions: (ix.innerInstructions || []).map((i) => ({ programId: i.programId, data: i.data, accounts: i.accounts })),
  });
  return {
    signature: tx.signature,
    timestamp: tx.timestamp,
    source: tx.source,
    tokenTransfers: (tx.tokenTransfers || []).map((t) => ({
      fromUserAccount: t.fromUserAccount, toUserAccount: t.toUserAccount,
      fromTokenAccount: t.fromTokenAccount, toTokenAccount: t.toTokenAccount,
      mint: t.mint, tokenAmount: t.tokenAmount,
    })),
    instructions: (tx.instructions || []).map(slimIx),
  };
}
// Decide qué lista servir según cómo acabó la bajada del delta. Pura → testeable:
//  · red caída con almacén → almacén (stale, mejor que nada; el cursor no avanza)
//  · almacén alcanzado (o nada nuevo) → nuevos + almacén
//  · sin almacén, o hueco (>1000 txs nuevas sin alcanzarlo) → solo lo bajado (reset
//    limpio: mismo tope que el comportamiento histórico, sin agujeros en medio)
function mergeSolTxs(stored, nuevos, alcanzado, redOk) {
  if (!redOk && stored) return stored.txs;
  if (stored && (alcanzado || !nuevos.length)) return nuevos.concat(stored.txs);
  return nuevos;
}
async function fetchEnhancedTxs(owner) {
  if ((!state.heliusKey && !PROXY_BASE) || !owner) return [];
  // Reutiliza el histórico reciente (no se re-pide en cada auto-refresco)
  if (state._txCache && state._txCache.owner === owner && (Date.now() - state._txCache.ts) < TX_CACHE_TTL) return state._txCache.txs;
  const storeKey = `lp:soltx${SOLTX_VER}:${owner}`;
  let stored = null;
  try { const raw = localStorage.getItem(storeKey); if (raw) stored = JSON.parse(raw); } catch (e) {}
  if (stored && !Array.isArray(stored.txs)) stored = null;
  const lastSig = stored && stored.txs.length ? stored.txs[0].signature : null;
  const nuevos = [];
  let before = "", alcanzado = false, redOk = true;
  for (let page = 0; page < 10 && !alcanzado; page++) {
    const bef = before ? "&before=" + before : "";
    const url = state.heliusKey
      ? `https://api.helius.xyz/v0/addresses/${owner}/transactions?api-key=${state.heliusKey}&limit=100${bef}`
      : `${PROXY_BASE}/helius-tx/${owner}?limit=100${bef}`;
    let arr;
    try { const r = await fetch(url, { headers: { ...proxyAuth(url) } }); arr = await r.json(); } catch { redOk = false; break; }
    if (!Array.isArray(arr)) { redOk = false; break; }
    if (!arr.length) break;
    for (const tx of arr) {
      if (lastSig && tx.signature === lastSig) { alcanzado = true; break; }
      nuevos.push(slimTx(tx));
    }
    before = arr[arr.length - 1].signature;
    if (arr.length < 100) break;
  }
  // dedupe defensivo por firma (una firma es única on-chain; el solape no duplica)
  const seen = new Set();
  const txs = mergeSolTxs(stored, nuevos, alcanzado, redOk).filter((t) => t && t.signature && !seen.has(t.signature) && seen.add(t.signature));
  // Persistir solo bajadas SANAS y con guard de tamaño (localStorage ~5MB compartidos);
  // si excede, se sigue funcionando como siempre (sin persistir, memoria 10 min).
  if (redOk && txs.length) {
    try {
      const rec = JSON.stringify({ ver: SOLTX_VER, updatedAt: Date.now(), txs });
      if (rec.length <= 1500000) localStorage.setItem(storeKey, rec);
    } catch (e) { /* cuota llena → sin persistencia, sin drama */ }
  }
  state._txCache = { owner, txs, ts: Date.now() };
  return txs;
}

// ────────────────────────────────────────────────────────────────────────────
// Reconstrucción de posiciones CERRADAS/QUEMADAS desde el histórico.
// En Solana, cerrar una posición CLMM QUEMA el NFT → no se puede descubrir por
// holdings. Recuperamos esas posiciones (sobre todo sus FEES COBRADAS) desde las
// txs Orca/Raydium del owner: agrupamos los eventos "huérfanos" (vaults que no son
// de ninguna posición abierta) en pools por co-ocurrencia de vaults en una misma
// tx, y aplicamos la MISMA heurística depósito/retiro/fee que fetchSolanaHistory.
// Aproximado (sin tick exacto, precios Birdeye por día) → se marca reconstructed.
async function reconstructClosedSol(owner, openVaults) {
  const txs = await fetchEnhancedTxs(owner);
  if (!txs.length) return [];
  const priceOf = (mint) => (state.prices[mint] != null ? state.prices[mint] : (SOL_STABLES.has(mint) ? 1 : 0));
  const events = [];           // {vault, mint, ts, usd, dir:'dep'|'recv', isWd, proto}
  const adj = new Map();       // vault -> Set(vaults co-ocurrentes) (grafo de pools)
  const ensure = (v) => { if (!adj.has(v)) adj.set(v, new Set()); return adj.get(v); };
  const liqDiscs = await clmmLiqDiscs();
  // Atribución por POSICIÓN también aquí: en vez de filtrar por vault compartido (que
  // borraba la pierna VIEJA de un rebalance mismo-pool → salía a $0 fees), saltamos las
  // txs que casan una posición ABIERTA (clmmPosMatch) y reconstruimos el resto. Guarda
  // `trustMatch`: solo si el emparejamiento cubre TODAS las abiertas; si no, fallback al
  // filtro por vault (sin regresión). `openOrder`: para que el par cerrado herede el
  // orden de tokens de su abierta hermana (SOL/USDC, no USDC/SOL).
  const posIdToMint = new Map();
  const openOrder = new Map();
  for (const p of (state.positions || [])) {
    if (p.id) posIdToMint.set(String(p.id), p.mint);
    if (p.token0 && p.token1 && p.token0.mint && p.token1.mint) openOrder.set([p.token0.mint, p.token1.mint].slice().sort().join("|"), [p.token0.mint, p.token1.mint]);
  }
  const _openIdMints = (state.positions || []).filter((p) => p.id && !p.reconstructed).map((p) => p.mint);
  const _matchedEver = new Set();
  for (const tx of txs) for (const m of clmmPosMatch(tx, posIdToMint)) _matchedEver.add(m);
  const trustMatch = _openIdMints.length > 0 && _openIdMints.every((m) => _matchedEver.has(m));
  for (const tx of txs) {
    // Exigir una instrucción REAL de liquidez/fee CLMM (por discriminador). NO fiarse de
    // SRC[tx.source]: Helius etiqueta los SWAPS rutados por Orca/Raydium con source=ORCA/RAYDIUM,
    // y se colaban como "depósitos" creando posiciones FANTASMA (p.ej. un swap JLP↔SOL por un
    // pool Orca aparecía como posición JLP/SOL cerrada). clmmProtoFromTx solo casa increase/
    // decrease/collect/open/close, nunca swap, y además devuelve el protocolo correcto.
    const proto = clmmProtoFromTx(tx, liqDiscs); if (!proto) continue;
    // Op de una posición ABIERTA → se muestra como abierta, no la reconstruimos.
    if (trustMatch && clmmPosMatch(tx, posIdToMint).size >= 1) continue;
    const ts = tx.timestamp || 0;
    const isWd = txHasRealWithdraw(tx);
    const txVaults = [];
    for (const t of (tx.tokenTransfers || [])) {
      let cp = null, dir = null;
      if (t.fromUserAccount === owner) { cp = t.toTokenAccount; dir = "dep"; }
      else if (t.toUserAccount === owner) { cp = t.fromTokenAccount; dir = "recv"; }
      else continue;
      if (!cp || (!trustMatch && openVaults.has(cp))) continue; // con trustMatch ya excluimos por tx (arriba)
      let pr = await birdeyePriceAt(t.mint, ts); if (pr == null) pr = priceOf(t.mint);
      events.push({ vault: cp, mint: t.mint, ts, amount: t.tokenAmount || 0, usd: (t.tokenAmount || 0) * (pr || 0), dir, isWd, proto });
      txVaults.push(cp);
    }
    for (let i = 0; i < txVaults.length; i++) { ensure(txVaults[i]); for (let j = i + 1; j < txVaults.length; j++) { ensure(txVaults[i]).add(txVaults[j]); ensure(txVaults[j]).add(txVaults[i]); } }
  }
  if (!events.length) return [];
  // Componentes conexas de vaults = pools
  const comp = new Map(); let cid = 0;
  for (const v of adj.keys()) {
    if (comp.has(v)) continue;
    const stack = [v]; comp.set(v, cid);
    while (stack.length) { const x = stack.pop(); for (const y of (adj.get(x) || [])) if (!comp.has(y)) { comp.set(y, cid); stack.push(y); } }
    cid++;
  }
  const byComp = new Map();
  for (const e of events) {
    const c = comp.has(e.vault) ? comp.get(e.vault) : ("solo-" + e.vault);
    if (!byComp.has(c)) byComp.set(c, { events: [], mintVol: new Map(), proto: e.proto });
    const rec = byComp.get(c); rec.events.push(e);
    rec.mintVol.set(e.mint, (rec.mintVol.get(e.mint) || 0) + Math.abs(e.usd));
  }
  const out = [];
  for (const [c, rec] of byComp) {
    rec.events.sort((a, b) => a.ts - b.ts);
    let cumDep = 0, cumWd = 0, cumFees = 0, firstTs = null, lastTs = null;
    const feeAmtByMint = {}, feeCollects = []; // cantidades de fee por token (para el valor realizable)
    const depAmt = new Map();  // mint → cantidad DEPOSITADA BRUTA (solo depósitos). Para el HODL:
                               // "si hubieras holdeado lo que metiste". NO el neto (dep−retiro),
                               // que en una cerrada ≈ 0 → daba HODL ridículo e IL absurdo (+300%).
    const evLog = [];          // eventos clasificados → logs (paridad con las abiertas)
    for (const e of rec.events) {
      if (firstTs == null) firstTs = e.ts;
      lastTs = e.ts; // eventos ordenados asc → el último es el CIERRE
      let cls;
      if (e.dir === "dep") { cumDep += e.usd; depAmt.set(e.mint, (depAmt.get(e.mint) || 0) + e.amount); cls = "deposit"; }
      else {
        const r = e.usd;
        if (e.isWd || r > 0.05 * Math.max(cumDep - cumWd, 1)) { cumWd += r; cls = "withdraw"; }
        else {
          cumFees += r; cls = "fee";
          if (e.amount > 0) { feeAmtByMint[e.mint] = (feeAmtByMint[e.mint] || 0) + e.amount; feeCollects.push({ mint: e.mint, amount: e.amount, ts: e.ts }); }
        }
      }
      evLog.push({ ts: e.ts, sig: e.sig || "", mint: e.mint, dir: e.dir === "dep" ? "out" : "in", amount: e.amount, usd: e.usd, cls });
    }
    if (cumFees <= 0.01 && cumDep <= 0.01) continue;     // nada útil que mostrar
    // HODL/IL/PnL REALIZADOS (aprox.): lo extraído (retirado) vs holdear los depósitos
    // netos, ambos valorados al precio del día que CERRÓ (no el de hoy: la posición ya
    // no existe, así que un movimiento posterior no le afecta). PnL = retirado+fees−dep.
    let hodlUSD = 0;
    for (const [m, a] of depAmt) { if (a <= 0) continue; let pc = await birdeyePriceAt(m, lastTs); if (pc == null) pc = priceOf(m); hodlUSD += a * pc; }
    const pnlUSD = cumWd + cumFees - cumDep;
    const ilUSD = cumWd - hodlUSD;
    const ilPct = hodlUSD > 0 ? (ilUSD / hodlUSD) * 100 : null;
    // par = los 2 mints con más volumen
    let mints = [...rec.mintVol.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 2);
    // Orden consistente: si el par coincide con una posición ABIERTA, hereda SU orden
    // (evita "USDC/SOL" cuando la abierta es "SOL/USDC"); si no, stable al final.
    const _sibOrder = mints.length === 2 ? openOrder.get(mints.slice().sort().join("|")) : null;
    if (_sibOrder) mints = _sibOrder.filter((m) => mints.includes(m));
    else mints.sort((a, b) => (SOL_STABLES.has(a) ? 1 : 0) - (SOL_STABLES.has(b) ? 1 : 0));
    const metas = await Promise.all(mints.map((m) => Promise.resolve(getTokenMeta(m)).catch(() => null)));
    const mk = (i) => mints[i] ? { mint: mints[i], symbol: (metas[i] && metas[i].symbol) || shortAddr(mints[i]), decimals: (metas[i] && metas[i].decimals) || 0, priceUSD: priceOf(mints[i]) } : { mint: "", symbol: "—", decimals: 0, priceUSD: null };
    out.push({
      protocol: rec.proto, reconstructed: true, closed: true, inRange: false,
      id: "recon-" + c, mint: "recon-" + c, whirlpool: "",
      token0: mk(0), token1: mk(1),
      amounts: { amount0: 0, amount1: 0 }, liquidity: 0n,
      tickLower: null, tickUpper: null, tick: null, tickSpacing: null,
      currentValueUSD: 0, feesPendingUSD: 0,
      feesCollectedUSD: cumFees, feesUSD: cumFees,
      _feesAtCollectUSD: cumFees,      // referencia "al cobrar" (la parte realizable lo sobrescribe)
      _feeAmtByMint: feeAmtByMint,     // cantidades de fee por token → reparto realizable
      _feeCollects: feeCollects,       // cobros {mint,amount,ts} → inventario FIFO wallet
      _eventLog: evLog,                // logs (paridad con abiertas)
      _vaults: new Set(rec.events.map((e) => e.vault)), // vaults del pool → emparejar con su tx de apertura
      depositedUSD: cumDep, withdrawnUSD: cumWd,
      hodlUSD, pnlUSD, ilUSD, ilPct,   // realizados (aprox.)
      openedAt: firstTs, closedAt: lastTs,
      ageDays: (firstTs && lastTs) ? Math.max(0, (lastTs - firstTs) / 86400) : 0,
      feesA: 0, feesB: 0, pnlBasis: "recon",
    });
  }
  // 2ª fase de la ficha: rango + id del NFT + fee%/tick del pool, desde la tx de
  // apertura (la cuenta de la posición se quemó, pero la instrucción sigue on-chain).
  try { await enrichReconWithOpenData(out, txs, owner); } catch (e) { console.warn("[sol-recon] open-data:", e?.message || e); }
  return out;
}

// ── 2ª fase ficha de cerradas: rango + NFT + pool desde la tx de APERTURA ──────
// Al cerrar, la cuenta de la posición y el NFT se queman, pero la instrucción
// open_position* de su apertura sigue on-chain: los TICKS van en los args y el
// mint del NFT / el pool en las cuentas. Offsets e índices VERIFICADOS con txs
// reales (memoria orca-open-position-layout + validación en vivo 4/4 contra
// posiciones abiertas con ticks conocidos). El fee%/tickSpacing/tick actual salen
// del POOL (sigue vivo): se copian de una posición real hermana del mismo pool si
// la hay (gratis), si no se lee y decodifica el pool por RPC. Best-effort: si algo
// falla, los campos quedan null y la ficha no pinta esa parte (guards del render).
const OPEN_IX_LAYOUTS = [
  { prog: ORCA_WHIRLPOOL_PROGRAM, name: "open_position",                       off: 9,  mintIdx: 3, poolIdx: 5 },
  { prog: ORCA_WHIRLPOOL_PROGRAM, name: "open_position_with_metadata",         off: 10, mintIdx: 3, poolIdx: 6 },
  { prog: ORCA_WHIRLPOOL_PROGRAM, name: "open_position_with_token_extensions", off: 8,  mintIdx: 3, poolIdx: 5 },
  { prog: RAYDIUM_CLMM_PROGRAM,   name: "open_position",                       off: 8,  mintIdx: 2, poolIdx: 5 },
  { prog: RAYDIUM_CLMM_PROGRAM,   name: "open_position_v2",                    off: 8,  mintIdx: 2, poolIdx: 5 },
  { prog: RAYDIUM_CLMM_PROGRAM,   name: "open_position_with_token22_nft",      off: 8,  mintIdx: 2, poolIdx: 4 },
];
async function enrichReconWithOpenData(recons, txs, owner) {
  if (!recons.length || !txs.length) return;
  const layouts = await Promise.all(OPEN_IX_LAYOUTS.map(async (l) => ({ ...l, disc: await globalDisc(l.name) })));
  const discEq = (bytes, d) => { for (let i = 0; i < 8; i++) if (bytes[i] !== d[i]) return false; return true; };
  const i32At = (b, o) => (o + 4 <= b.length) ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) : null;
  const MAXT = 443636; // rango válido de ticks en Orca/Raydium
  // Identidades de posiciones REALES (abiertas o cerradas-con-NFT): sus aperturas no son de una quemada.
  const openKeys = new Set();
  for (const p of (state.positions || [])) if (!p.reconstructed) { if (p.id) openKeys.add(String(p.id)); if (p.mint) openKeys.add(String(p.mint)); }
  const opens = []; // {ts, proto, tickLower, tickUpper, mint, pool, vaults:Set}
  for (const tx of txs) {
    const ts = tx.timestamp || 0;
    let found = null;
    const scan = (ix) => {
      if (found || !ix || (ix.programId !== ORCA_WHIRLPOOL_PROGRAM && ix.programId !== RAYDIUM_CLMM_PROGRAM)) return;
      let bytes; try { bytes = base58Decode(ix.data || ""); } catch (e) { return; }
      if (bytes.length < 16) return;
      for (const l of layouts) {
        if (l.prog !== ix.programId || !discEq(bytes, l.disc)) continue;
        const accs = (ix.accounts || []).map(String);
        if (accs.some((a) => openKeys.has(a))) return;            // apertura de una posición viva
        const tl = i32At(bytes, l.off), tu = i32At(bytes, l.off + 4);
        if (tl == null || tu == null || tl >= tu || tl < -MAXT || tu > MAXT) return; // args no plausibles
        found = { ts, proto: ix.programId === ORCA_WHIRLPOOL_PROGRAM ? "orca" : "raydium",
                  tickLower: tl, tickUpper: tu, mint: accs[l.mintIdx] || null, pool: accs[l.poolIdx] || null, vaults: new Set() };
        return;
      }
    };
    for (const ix of (tx.instructions || [])) { scan(ix); for (const inner of (ix.innerInstructions || [])) scan(inner); }
    if (!found) continue;
    for (const t of (tx.tokenTransfers || [])) {
      if (t.fromUserAccount === owner && t.toTokenAccount) found.vaults.add(t.toTokenAccount);
      else if (t.toUserAccount === owner && t.fromTokenAccount) found.vaults.add(t.fromTokenAccount);
    }
    opens.push(found);
  }
  if (!opens.length) return;
  // Emparejar cada cerrada con su apertura: mismo protocolo + vault en común (la
  // apertura suele depositar en la misma tx); si no hay vínculo por vault, la más
  // cercana en tiempo (con tope de 7 días para no casar aperturas ajenas).
  const used = new Set();
  for (const p of recons) {
    let best = null, bestIdx = -1, bestD = Infinity, bestByVault = false;
    for (let i = 0; i < opens.length; i++) {
      const o = opens[i];
      if (used.has(i) || o.proto !== p.protocol) continue;
      const vaultHit = o.vaults.size && [...(p._vaults || [])].some((v) => o.vaults.has(v));
      const d = Math.abs((o.ts || 0) - (p.openedAt || 0));
      if ((vaultHit && !bestByVault) || ((vaultHit === bestByVault) && d < bestD)) { best = o; bestIdx = i; bestD = d; bestByVault = !!vaultHit; }
    }
    if (!best || (!bestByVault && bestD > 7 * 86400)) continue;
    used.add(bestIdx);
    p.tickLower = best.tickLower; p.tickUpper = best.tickUpper;
    if (best.mint) p.mint = best.mint;       // el NFT real (quemado) → link Solscan + posId estable
    if (best.pool) p.whirlpool = best.pool;
    if (best.ts && (!p.openedAt || best.ts < p.openedAt)) { // la apertura puede preceder al 1er depósito
      p.openedAt = best.ts;
      if (p.closedAt) p.ageDays = Math.max(0, (p.closedAt - p.openedAt) / 86400);
    }
  }
  // fee% / tickSpacing / tick actual desde el pool (sigue vivo).
  const needPool = new Map(); // pool → [posiciones]
  for (const p of recons) {
    if (!p.whirlpool) continue;
    const sib = (state.positions || []).find((q) => !q.reconstructed && String(q.whirlpool) === String(p.whirlpool) && q.feeTier != null);
    if (sib) { p.feeTier = sib.feeTier; p.tickSpacing = sib.tickSpacing ?? null; p.tick = sib.tick ?? null; continue; }
    if (!needPool.has(p.whirlpool)) needPool.set(p.whirlpool, []);
    needPool.get(p.whirlpool).push(p);
  }
  if (needPool.size) {
    try {
      const keys = [...needPool.keys()];
      const res = await rpc("getMultipleAccounts", [keys, { encoding: "base64" }]);
      const vals = (res && res.value) || [];
      for (let i = 0; i < keys.length; i++) {
        const v = vals[i]; if (!v || !v.data) continue;
        const raw = Uint8Array.from(atob(v.data[0]), (ch) => ch.charCodeAt(0));
        for (const p of needPool.get(keys[i])) {
          try {
            if (p.protocol === "orca") {
              const w = await decodeWhirlpool(raw);
              if (w) { p.feeTier = w.feeRate / 10000; p.tickSpacing = w.tickSpacing; p.tick = w.tickCurrentIndex; }
            } else {
              const d = await decodeRaydiumPool(raw);
              if (d) { p.tickSpacing = d.tickSpacing; p.tick = d.tickCurrent; } // el fee de Raydium vive en el AmmConfig (no compensa otra llamada)
            }
          } catch (e) { /* pool no decodificable → campos null, la ficha lo omite */ }
        }
      }
    } catch (e) { console.warn("[sol-recon] pools:", e?.message || e); }
  }
}

// Discriminador de decrease_liquidity_v2 (Orca y Raydium, ambos Anchor →
// sha256("global:decrease_liquidity_v2")[:8], mismo valor para los dos).
const DECREASE_LIQ_V2_DISC = [58, 127, 188, 62, 79, 82, 196, 96];

// ¿La tx contiene una retirada REAL de liquidez? Busca una instrucción top-level
// al programa de Orca/Raydium con ese discriminador y liquidity > 0 (en Raydium
// collect_fees ES decrease con liquidity=0, por eso hay que mirar el campo).
// Permite que un retiro PEQUEÑO no se confunda con un cobro de fees por la
// heurística de tamaño (un retiro < 5% del principal parecía una fee).
function txHasRealWithdraw(tx) {
  for (const ix of (tx.instructions || [])) {
    const pid = ix.programId;
    if (pid !== ORCA_WHIRLPOOL_PROGRAM && pid !== RAYDIUM_CLMM_PROGRAM) continue;
    let bytes;
    try { bytes = base58Decode(ix.data || ""); } catch (e) { continue; }
    if (bytes.length < 24) continue;
    let discOk = true;
    for (let i = 0; i < 8; i++) { if (bytes[i] !== DECREASE_LIQ_V2_DISC[i]) { discOk = false; break; } }
    if (!discOk) continue;
    for (let i = 8; i < 24; i++) { if (bytes[i] !== 0) return true; } // liquidity (u128 LE) > 0
  }
  return false;
}

// Discriminador de instrucción Anchor (primeros 8 bytes de sha256("global:<ix>")).
// Igual que anchorDisc pero con prefijo "global:" (instrucciones, no cuentas).
async function globalDisc(name) {
  const key = "global:" + name;
  if (discriminatorCache.has(key)) return discriminatorCache.get(key);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const disc = new Uint8Array(hash).slice(0, 8);
  discriminatorCache.set(key, disc);
  return disc;
}

// Instrucciones de LIQUIDEZ/FEES de CLMM (NO swaps). Sirven para RESCATAR txs
// que Helius etiqueta mal: cobrar/retirar/añadir por la UI nativa de Raydium/Orca
// suele salir con `source` = "UNKNOWN" (no RAYDIUM/ORCA), y el filtro `SRC` las
// descartaba enteras → las fees cobradas por la UI de Raydium no se contaban.
// Detectamos la instrucción por discriminador (excluyendo swaps) para no
// contaminar depósito/retiro con swaps hechos en el mismo pool.
const CLMM_LIQ_IX_NAMES = [
  "decrease_liquidity_v2", "decrease_liquidity", // retiro + cobro (Raydium cobra con liquidity=0)
  "collect_fees_v2", "collect_fees",             // cobro de fees (Orca)
  "increase_liquidity_v2", "increase_liquidity", // depósito
  "open_position_with_token22_nft", "open_position_with_metadata", "open_position_v2", "open_position",
  "close_position",
];
let _clmmLiqDiscs = null;
async function clmmLiqDiscs() {
  if (!_clmmLiqDiscs) _clmmLiqDiscs = await Promise.all(CLMM_LIQ_IX_NAMES.map(globalDisc));
  return _clmmLiqDiscs;
}
// ¿La tx tiene una op de liquidez/fee CLMM (no swap)? Mira top-level e inner.
function txHasClmmLiqOp(tx, discs) {
  const hit = (ix) => {
    if (!ix) return false;
    const pid = ix.programId;
    if (pid !== ORCA_WHIRLPOOL_PROGRAM && pid !== RAYDIUM_CLMM_PROGRAM) return false;
    let bytes; try { bytes = base58Decode(ix.data || ""); } catch (e) { return false; }
    if (bytes.length < 8) return false;
    for (const d of discs) {
      let ok = true;
      for (let i = 0; i < 8; i++) { if (bytes[i] !== d[i]) { ok = false; break; } }
      if (ok) return true;
    }
    return false;
  };
  for (const ix of (tx.instructions || [])) {
    if (hit(ix)) return true;
    for (const inner of (ix.innerInstructions || [])) if (hit(inner)) return true;
  }
  return false;
}
// Igual que txHasClmmLiqOp pero devuelve el protocolo ("orca"|"raydium") de la
// op de liquidez/fee encontrada, o null. Para reconstructClosedSol, que necesita
// etiquetar el protocolo cuando Helius marca la tx como UNKNOWN.
function clmmProtoFromTx(tx, discs) {
  const proto = (ix) => {
    if (!ix) return null;
    const pid = ix.programId;
    if (pid !== ORCA_WHIRLPOOL_PROGRAM && pid !== RAYDIUM_CLMM_PROGRAM) return null;
    let bytes; try { bytes = base58Decode(ix.data || ""); } catch (e) { return null; }
    if (bytes.length < 8) return null;
    for (const d of discs) {
      let ok = true;
      for (let i = 0; i < 8; i++) { if (bytes[i] !== d[i]) { ok = false; break; } }
      if (ok) return pid === ORCA_WHIRLPOOL_PROGRAM ? "orca" : "raydium";
    }
    return null;
  };
  for (const ix of (tx.instructions || [])) {
    const p = proto(ix); if (p) return p;
    for (const inner of (ix.innerInstructions || [])) { const pi = proto(inner); if (pi) return pi; }
  }
  return null;
}

// ============================================================================
// xStocks fallback: para acciones tokenizadas (TSLAx, MSTRx, NVDAx, CRCLx…)
// que Birdeye no cubre históricamente, usamos el precio del subyacente en
// Stooq (vía proxy /stock). Detección heurística: símbolo `[A-Z]+x` y name
// que mencione "xStock" o "Backed" (Backed Finance es el emisor).
// ============================================================================
const XSTOCK_SYMBOL_RX = /^([A-Z]{1,8})x$/;
function detectXStockTicker(meta) {
  if (!meta) return null;
  const sym = String(meta.symbol || "");
  const name = String(meta.name || "");
  const m = sym.match(XSTOCK_SYMBOL_RX);
  if (!m) return null;
  // Confirmamos con el name para evitar falsos positivos (cualquier token que
  // por casualidad acabe en `x` en mayúsculas no es xStock).
  if (!/xstock|backed/i.test(name)) return null;
  return m[1].toLowerCase(); // "TSLA" → "tsla"
}

// Precio histórico de la acción subyacente de un xStock vía proxy → Stooq.
// Devuelve null si no hay proxy, ticker no se reconoce o Stooq no devuelve dato.
// Cacheado en memoria por (ticker, día) — la KV del Worker hace el cache real.
async function xstockPriceAt(ticker, unixSec) {
  if (!PROXY_BASE || !ticker || !unixSec) return null;
  if (!state._xstockCache) state._xstockCache = new Map();
  const dayStr = new Date(unixSec * 1000).toISOString().slice(0, 10);
  const cacheKey = `${ticker}:${dayStr}`;
  if (state._xstockCache.has(cacheKey)) return state._xstockCache.get(cacheKey);
  const url = `${PROXY_BASE}/stock/${encodeURIComponent(ticker)}/${dayStr}`;
  try {
    const r = await fetch(url, { headers: { ...proxyAuth(url) } });
    if (!r.ok) { state._xstockCache.set(cacheKey, null); return null; }
    const j = await r.json();
    const price = typeof j.price === "number" ? j.price : null;
    state._xstockCache.set(cacheKey, price);
    return price;
  } catch (e) {
    state._xstockCache.set(cacheKey, null);
    return null;
  }
}

// Throttle GLOBAL de llamadas a Birdeye: serializa + espacia ~280ms entre
// requests para no disparar el rate-limit del proxy (429). Antes las llamadas
// salían en ráfaga (varias posiciones × varios días) y el proxy devolvía 429 en
// masa; el backoff reactivo (700-2800ms por intento) recuperaba pero floodeaba
// la consola y ralentizaba el análisis. Espaciar proactivamente evita el 429 de
// entrada; el backoff sigue cubriendo algún 429 puntual. ~3.5 req/s.
let _beQueue = Promise.resolve();
let _beLastTs = 0;
const BE_MIN_GAP_MS = 280;
function beThrottle() {
  const turn = _beQueue.then(async () => {
    const wait = BE_MIN_GAP_MS - (Date.now() - _beLastTs);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    _beLastTs = Date.now();
  });
  _beQueue = turn.catch(() => {}); // la cadena nunca se rompe por un error
  return turn;
}

// Valor REALIZABLE de las fees de UN token. events: [{type:'collect'|'swap', amount,
// usdcOut?, ts}]. Los swaps (token→stable) consumen el inventario de fees FIFO,
// realizando el USDC recibido (topado a lo cobrado: un swap que venda principal NO
// cuenta como fee); el resto no vendido se valora a `currentPrice` (precio de hoy).
function valueRealizableFeesForMint(events, currentPrice) {
  const evs = events.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
  let inv = 0, realized = 0;
  for (const e of evs) {
    if (e.type === "collect") inv += e.amount;
    else if (e.amount > 0) {
      const feePart = Math.min(e.amount, inv);
      if (feePart > 0) realized += feePart * (e.usdcOut / e.amount);
      inv -= feePart;
    }
  }
  return realized + inv * (currentPrice || 0);
}

// Rango de precios de los ÚLTIMOS 30 DÍAS (min/max). Cripto/tokens on-chain → DefiLlama
// chart (1 llamada). xStocks/RWA (TSLAx…) que DefiLlama no cubre → serie de la
// ACCIÓN SUBYACENTE vía proxy → Stooq (muestreada ~cada 3 días; cada día se cachea en
// memoria + KV del proxy). Cacheado por (mint, día). Devuelve { min, max } | null.
async function priceRange30d(mint, meta) {
  if (SOL_STABLES.has(mint) || !mint) return null;
  if (!state._range30dCache) state._range30dCache = new Map();
  const key = mint + ":" + Math.floor(Date.now() / 86400000);
  if (state._range30dCache.has(key)) return state._range30dCache.get(key);
  const now = Math.floor(Date.now() / 1000);
  let res = null;
  // 1) DefiLlama chart (gratis, sin key ni cuota): ~11 puntos en 30d → min/max.
  {
    const start = now - 30 * 86400;
    const url = `https://coins.llama.fi/chart/solana:${mint}?start=${start}&span=11&period=3d&searchWidth=6h`;
    try {
      await beThrottle();
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.ok) {
        const j = await r.json();
        const arr = j && j.coins && j.coins[`solana:${mint}`] && j.coins[`solana:${mint}`].prices;
        if (Array.isArray(arr)) {
          const vals = arr.map((it) => it && it.price).filter((v) => typeof v === "number" && isFinite(v) && v > 0);
          if (vals.length >= 2) res = { min: Math.min(...vals), max: Math.max(...vals) };
        }
      }
    } catch (e) { res = null; }
  }
  // 2) Fallback xStock/RWA: serie de la acción subyacente (Stooq vía proxy), muestreada.
  if (!res && PROXY_BASE) {
    const ticker = detectXStockTicker(meta);
    if (ticker) {
      const vals = [];
      for (let d = 0; d <= 30; d += 3) {
        const p = await xstockPriceAt(ticker, now - d * 86400);
        if (p > 0) vals.push(p);
      }
      if (vals.length >= 2) res = { min: Math.min(...vals), max: Math.max(...vals) };
    }
  }
  state._range30dCache.set(key, res);
  return res;
}

// Precio USD histórico de un token de Solana vía DefiLlama (gratis, sin key ni cuota).
// Fuente PRIMARIA desde que la key compartida de Birdeye del proxy agota sus Compute
// Units (HTTP 400 "Compute units usage limit exceeded"). Devuelve null si no lo cubre.
async function llamaSolPriceAt(mint, unixSec) {
  const url = `https://coins.llama.fi/prices/historical/${unixSec}/solana:${mint}?searchWidth=6h`;
  try {
    const r = await fetch(url, { headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const c = j && j.coins && j.coins[`solana:${mint}`];
    const v = c && c.price;
    return (typeof v === "number" && isFinite(v) && v > 0) ? v : null;
  } catch (e) { return null; }
}

// Precio USD histórico de un token en un instante (unix segundos). DefiLlama primario;
// Birdeye como fallback (útil con key propia). Cachea por (mint, día). Stables → 1.
// Fallback xStocks: si Birdeye no lo cubre y el token es un xStock conocido
// (símbolo `[A-Z]+x`, name "xStock"/"Backed"), usa Stooq via /stock.
async function birdeyePriceAt(mint, unixSec) {
  if (SOL_STABLES.has(mint)) return 1;
  if (!mint || !unixSec) return null;
  if (!state._beStats) state._beStats = { ok: 0, denied: 0, rate: 0, error: 0, partial: 0 };
  if (!state._bePriceCache) state._bePriceCache = new Map();
  const dayNum = Math.floor(unixSec / 86400);
  const dayKey = mint + ":" + dayNum;
  if (state._bePriceCache.has(dayKey)) return state._bePriceCache.get(dayKey);
  // Caché PERSISTENTE en localStorage: el precio histórico de un DÍA PASADO es
  // inmutable, así que se cachea para siempre. Esto evita repetir el storm de
  // llamadas (y de 429) en cada recarga/reanálisis — el caso real del usuario.
  // El día ACTUAL no se persiste (su precio aún se mueve): solo vive en memoria
  // esta sesión. Tampoco persistimos `null` (un fallo transitorio no debe
  // envenenar el caché para siempre).
  const todayNum = Math.floor(Date.now() / 86400000);
  const lsKey = dayNum < todayNum ? ("be:p:" + dayKey) : null;
  if (lsKey) {
    try {
      const cached = localStorage.getItem(lsKey);
      if (cached !== null) {
        const v = parseFloat(cached);
        const p = isFinite(v) ? v : null;
        state._bePriceCache.set(dayKey, p);
        return p;
      }
    } catch (_) { /* localStorage lleno/denegado → seguimos con la red */ }
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Fuente PRIMARIA: DefiLlama (gratis, sin key ni cuota). Si responde, devolvemos ya
  // (y cacheamos), evitando Birdeye por completo en el caso normal.
  await beThrottle();
  {
    const lp = await llamaSolPriceAt(mint, unixSec);
    if (lp != null) {
      state._beStats.ok++;
      state._bePriceCache.set(dayKey, lp);
      if (lsKey) { try { localStorage.setItem(lsKey, String(lp)); } catch (_) {} }
      return lp;
    }
  }
  // Fallback Birdeye (solo útil con key propia; la key compartida del proxy agota sus
  // Compute Units). Espaciado anti-429.
  await beThrottle();
  const qs = `address=${mint}&unixtime=${unixSec}`;
  const url = state.birdeyeKey
    ? `https://public-api.birdeye.so/defi/historical_price_unix?${qs}`              // key propia
    : `${PROXY_BASE}/birdeye/defi/historical_price_unix?${qs}`;                     // proxy (añade X-API-KEY)
  const headers = state.birdeyeKey
    ? { "X-API-KEY": state.birdeyeKey, "x-chain": "solana", accept: "application/json" }
    : { accept: "application/json", ...proxyAuth(url) };
  let price = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { headers });
      if (r.status === 429) {
        // rate limit: espera (backoff) y reintenta antes de rendirse
        if (attempt < 3) { await sleep(700 * (attempt + 1)); continue; }
        state._beStats.rate++; break;
      }
      if (r.status === 401 || r.status === 403) { state._beStats.denied++; break; } // key inválida o plan sin histórico
      let j = null; try { j = await r.json(); } catch (e) {}
      const v = j && j.data && j.data.value;
      if (typeof v === "number" && isFinite(v)) { price = v; state._beStats.ok++; }
      else if (j && j.success === false) { state._beStats.denied++; }
      else { state._beStats.error++; }
      break;
    } catch (e) {
      if (attempt < 3) { await sleep(500); continue; }
      state._beStats.error++;
    }
  }
  // Fallback xStocks: si Birdeye no lo tiene y el token parece xStock (TSLAx,
  // MSTRx, NVDAx, CRCLx…), usa el precio histórico de la acción subyacente
  // vía Yahoo Finance (proxy /stock).
  if (price == null) {
    const meta = state.tokenList && state.tokenList.get(mint);
    const ticker = detectXStockTicker(meta);
    if (ticker) {
      const stockPrice = await xstockPriceAt(ticker, unixSec);
      if (stockPrice != null) {
        price = stockPrice;
        // Contamos como "ok" para que los banners de PnL no se disparen por
        // un fallo de Birdeye que sí resolvió la fuente alternativa.
        state._beStats.ok++;
        // Track per mint para que la card refleje "Birdeye + Yahoo fallback"
        // en lugar de solo "Birdeye". Visible al usuario en el details note.
        if (!state._yahooFallbackMints) state._yahooFallbackMints = new Set();
        state._yahooFallbackMints.add(mint);
        // Debug log: imprime cada vez que el fallback Yahoo resuelve un precio
        // que Birdeye no pudo. Útil para verificar la fuente de cada precio sin
        // tocar la UI. Formato compacto, una línea con styling ámbar.
        const dateStr = new Date(unixSec * 1000).toISOString().slice(0, 10);
        const sym = (meta && meta.symbol) || "?";
        console.log(
          `%c[xStock-fallback]%c ${sym} → ${ticker.toUpperCase()} %c$${stockPrice.toFixed(2)}%c @ ${dateStr} (mint ${mint.slice(0, 6)}…${mint.slice(-4)})`,
          "color:#fbbf24;font-weight:bold",
          "color:inherit",
          "color:#fbbf24",
          "color:#94a3b8",
        );
      }
    }
  }
  state._bePriceCache.set(dayKey, price);
  // Persistir solo precios reales de días pasados (ver nota arriba).
  if (lsKey && price != null && isFinite(price)) {
    try { localStorage.setItem(lsKey, String(price)); } catch (_) {}
  }
  return price;
}

// Calcula PnL real + IL vs HODL por posición usando precios históricos (Birdeye).
// Reconstruye el coste base a partir de las transferencias depósito/retiro/fee.
// Posiciones ABIERTAS (por mint) que una tx referencia por su CUENTA on-chain: la
// Position PDA (`p.id`) aparece en las `accounts` de las instrucciones CLMM de ESA
// posición. Base de la atribución por-posición — distingue posiciones del MISMO pool
// (que comparten vault), imprescindible en rebalances. `posIdToMint`: Map(String(id)→mint).
function clmmPosMatch(tx, posIdToMint) {
  const out = new Set();
  if (!posIdToMint || !posIdToMint.size) return out;
  const scan = (ix) => {
    if (!ix || (ix.programId !== ORCA_WHIRLPOOL_PROGRAM && ix.programId !== RAYDIUM_CLMM_PROGRAM)) return;
    for (const a of (ix.accounts || [])) { const m = posIdToMint.get(String(a)); if (m) out.add(m); }
  };
  for (const ix of (tx.instructions || [])) { scan(ix); for (const inner of (ix.innerInstructions || [])) scan(inner); }
  return out;
}

async function enrichSolanaPnL(owner) {
  state._beStats = { ok: 0, denied: 0, rate: 0, error: 0, partial: 0 };
  state._yahooFallbackMints = new Set(); // reset por análisis
  state._feesRealizableUSD = null; // valor realizable de fees cobradas (nivel wallet)
  if ((!state.birdeyeKey && !PROXY_BASE) || !owner || !(state.positions || []).length) return;
  const txs = await fetchEnhancedTxs(owner);
  if (!txs.length) return;

  // mapa vault -> posición
  const vaultToPos = new Map();
  for (const p of state.positions) for (const v of (p.vaults || [])) if (v) vaultToPos.set(v, p.mint);
  if (!vaultToPos.size) return; // sin atribución por pool no podemos calcular fiable

  // Atribución POR POSICIÓN (no por vault). El vault es del POOL (compartido por TODAS
  // las posiciones del wallet en ese pool), así que un REBALANCE dentro del mismo pool
  // (close + reopen) mezclaba los flujos de la pierna vieja con la nueva → fecha de
  // apertura, coste base, PnL, IL y APR todos sesgados. La CUENTA de posición (`p.id`)
  // sí aparece SIEMPRE en las instrucciones CLMM de ESA posición, así que la usamos para
  // atribuir cada tx a su posición real. Con fallback a la atribución por vault cuando
  // no hay ids o la tx no casa exactamente 1 posición → sin regresión.
  const posIdToMint = new Map();
  for (const p of state.positions) if (p.id) posIdToMint.set(String(p.id), p.mint);
  const posFirstTs = new Map(); // mint → ts de apertura real (1ª tx que referencia su cuenta)
  const txMatchedMints = (tx) => clmmPosMatch(tx, posIdToMint);

  const SRC = new Set(["RAYDIUM", "ORCA", "WHIRLPOOL"]);
  // eventos por posición: { ts, sig, mint, amount(ui), dir: 'in'|'out', mixed }
  //
  // Netting per (tx, mint, position): si dentro de la misma tx el mismo mint
  // sale del wallet hacia el vault Y entra desde el vault al wallet, sólo
  // cuenta el flujo NETO. Esto elimina "round-trips" fantasma — p.ej. cuando
  // Orca devuelve tokens sobrantes en un increase_liquidity single-sided, o
  // un rebalance interno mueve tokens al wallet y vuelven a entrar en la
  // misma operación. Sin netting, el "in" se contaba como retiro (>5% del
  // principal vivo) y el "out" como depósito nuevo, inflando ambos.
  //
  // Además marcamos cada evento con `mixed = true` si la tx (a nivel de
  // posición) tuvo flujos en ambas direcciones. Esto importa porque una
  // recolección PURA de fees (`collect_fees`) sólo genera flujos vault→wallet;
  // si la tx también tiene flujos wallet→vault es un rebalance/compound y un
  // residuo "in" tras netting no es una fee — es la asimetría del rebalance.
  const perPos = new Map();
  const liqDiscs = await clmmLiqDiscs();
  // Pre-pass de confianza: ¿el emparejamiento por CUENTA cubre TODAS las posiciones
  // abiertas (con id)? Solo entonces excluimos las txs CLMM que no casan ninguna abierta
  // (serían de posiciones cerradas/otras). Si alguna abierta no casa NINGUNA tx, el
  // emparejamiento no es fiable en este wallet (p.ej. apertura fuera de la ventana de
  // 1000 txs) → NO excluimos, para no perder eventos legítimos (fallback sin regresión).
  const matchedEver = new Set();
  for (const tx of txs) for (const m of txMatchedMints(tx)) matchedEver.add(m);
  const _openIdMints = state.positions.filter((p) => p.id && !p.reconstructed).map((p) => p.mint);
  const trustExclusion = _openIdMints.length > 0 && _openIdMints.every((m) => matchedEver.has(m));
  for (const tx of txs) {
    // Aceptamos la tx si Helius la etiqueta como Raydium/Orca O si lleva una
    // op de liquidez/fee CLMM (rescata cobros/retiros por la UI nativa que
    // Helius marca "UNKNOWN" y antes se descartaban → fees no contadas).
    if (!SRC.has(tx.source) && !txHasClmmLiqOp(tx, liqDiscs)) continue;
    const ts = tx.timestamp || 0;
    const sig = tx.signature || "";
    const isWd = txHasRealWithdraw(tx); // retiro real → no tratar como fee aunque sea pequeño
    // Atribución POR POSICIÓN: qué posición ABIERTA referencia esta tx por su cuenta.
    const matchedPos = txMatchedMints(tx);
    for (const m of matchedPos) if (ts && (!posFirstTs.has(m) || ts < posFirstTs.get(m))) posFirstTs.set(m, ts);
    // Op CLMM que NO casa ninguna abierta → es de una posición CERRADA/otra (p.ej. la
    // pierna VIEJA de un rebalance) → no la atribuimos a ninguna abierta (si no, sus
    // depósitos/fees inflarían la nueva). Sin ids conocidos no filtramos (fallback vault).
    if (trustExclusion && matchedPos.size === 0 && txHasClmmLiqOp(tx, liqDiscs)) continue;
    // Si la tx casa EXACTAMENTE 1 posición abierta, la forzamos (override del vault, que
    // no distingue posiciones del mismo pool). Si casa >1 o ninguna → cae al vault.
    const forcedPos = matchedPos.size === 1 ? [...matchedPos][0] : null;
    // clave (posId+mint) → { mint, posId, net }; net>0 = depósito, net<0 = retiro
    const perTxMint = new Map();
    // por posición, ¿esta tx tuvo flujos in y/o out?
    const perPosFlows = new Map(); // posId -> { hasIn, hasOut }
    for (const t of (tx.tokenTransfers || [])) {
      let counterparty = null, signFlow = 0;
      if (t.fromUserAccount === owner) { counterparty = t.toTokenAccount; signFlow = +1; }    // wallet→pool
      else if (t.toUserAccount === owner) { counterparty = t.fromTokenAccount; signFlow = -1; } // pool→wallet
      else continue;
      const posId = forcedPos || (counterparty && vaultToPos.get(counterparty));
      if (!posId) continue;
      const key = posId + ":" + t.mint;
      const cur = perTxMint.get(key) || { mint: t.mint, posId, net: 0 };
      cur.net += signFlow * (t.tokenAmount || 0);
      perTxMint.set(key, cur);
      const flows = perPosFlows.get(posId) || { hasIn: false, hasOut: false };
      if (signFlow > 0) flows.hasOut = true; else flows.hasIn = true;
      perPosFlows.set(posId, flows);
    }
    for (const v of perTxMint.values()) {
      if (!v.net) continue; // round-trip exacto: ignorar
      const dir = v.net > 0 ? "out" : "in";
      const amount = Math.abs(v.net);
      const flows = perPosFlows.get(v.posId) || {};
      const mixed = !!(flows.hasIn && flows.hasOut);
      if (!perPos.has(v.posId)) perPos.set(v.posId, []);
      perPos.get(v.posId).push({ ts, sig, mint: v.mint, amount, dir, mixed, isWd });
    }
  }

  const curPrice = (mint) => (state.prices[mint] != null ? state.prices[mint] : (SOL_STABLES.has(mint) ? 1 : 0));

  // Precio medio de ENTRADA por token (para el indicador "vs entrada" de los
  // tokens idle): acumulamos USD y cantidad de cada depósito (restando refunds)
  // a través de TODAS las posiciones. px medio = usd/amt. Se vuelca a
  // state.tokenEntry al cerrar el bucle y lo lee analyze() para los idle.
  const entryAgg = {};
  // El valor REALIZABLE de las fees (lo que sigues teniendo idle a precio de hoy +
  // lo vendido a USDC al precio del swap) se calcula en applyRealizableFeesSol,
  // DESPUÉS de reconstruir las posiciones cerradas, para incluirlas. Aquí solo
  // guardamos en cada posición sus cobros por token (_feeAmtByMint / _feeCollects).

  for (const p of state.positions) {
    const evs = perPos.get(p.mint);
    if (!evs || !evs.length) continue;
    evs.sort((a, b) => a.ts - b.ts);
    let costBasisUSD = 0, withdrawnUSD = 0, feesCollectedUSD = 0;
    let cumDep = 0, cumWd = 0, incomplete = false;
    const feeAmtByMint = {}; // cantidades de fee de ESTA posición (para reparto realizable, parte B)
    const feeCollects = [];  // cobros {mint,amount,ts} de ESTA posición (inventario FIFO wallet)
    const netAmt = new Map(); // mint -> cantidad neta de principal (depósito - retiro)
    const debugLog = []; // diagnóstico: cada evento con su clasificación
    for (const e of evs) {
      if (e.amount <= 0) continue; // transferencias informativas sin importe
      const hp = await birdeyePriceAt(e.mint, e.ts);
      if (hp == null) {
        // sin precio histórico de esta pata: la reconstrucción queda incompleta.
        // Cuando ni Birdeye ni el fallback Yahoo (xStocks) resuelven el precio,
        // típicamente porque el token es muy nuevo o la fecha es pre-IPO. No
        // falseamos: marcamos `incomplete` y la posición se omite del PnL.
        incomplete = true;
        continue;
      }
      const usd = e.amount * hp;
      let cls = "?";
      if (e.dir === "out") {
        costBasisUSD += usd; cumDep += usd;
        netAmt.set(e.mint, (netAmt.get(e.mint) || 0) + e.amount);
        const ea = entryAgg[e.mint] || (entryAgg[e.mint] = { usd: 0, amt: 0 });
        ea.usd += usd; ea.amt += e.amount;
        cls = "deposit";
      } else {
        // heurística refinada:
        //   - tx PURA (sólo flujos vault→wallet): grande = retiro, pequeño = fee
        //   - tx MIXTA (también hubo wallet→vault → rebalance/compound):
        //       grande = retiro real (close-and-reopen con menor redepósito)
        //       pequeño = REEMBOLSO del depósito (Orca devuelve tokens
        //                  sobrantes/de otro lado al hacer add_liquidity).
        //                  Reduce coste base; NO es fee ni retiro.
        const isLarge = usd > 0.05 * Math.max(cumDep - cumWd, 1);
        if (e.mixed) {
          if (isLarge || e.isWd) {
            withdrawnUSD += usd; cumWd += usd;
            netAmt.set(e.mint, (netAmt.get(e.mint) || 0) - e.amount);
            cls = "withdraw (mixed)";
          } else {
            // refund: el pool te devolvió tokens durante una operación de
            // depósito. Resta del coste base y de los tokens netos depositados.
            costBasisUSD -= usd; cumDep -= usd;
            netAmt.set(e.mint, (netAmt.get(e.mint) || 0) - e.amount);
            const ea = entryAgg[e.mint] || (entryAgg[e.mint] = { usd: 0, amt: 0 });
            ea.usd -= usd; ea.amt -= e.amount;
            cls = "refund (mixed)";
          }
        } else {
          if (isLarge || e.isWd) {
            withdrawnUSD += usd; cumWd += usd;
            netAmt.set(e.mint, (netAmt.get(e.mint) || 0) - e.amount);
            cls = "withdraw";
          } else {
            feesCollectedUSD += usd;
            feeAmtByMint[e.mint] = (feeAmtByMint[e.mint] || 0) + e.amount;
            feeCollects.push({ mint: e.mint, amount: e.amount, ts: e.ts });
            cls = "fee";
          }
        }
      }
      debugLog.push({ ts: e.ts, sig: e.sig, mint: e.mint, dir: e.dir, amount: e.amount, usd, mixed: e.mixed, cls });
    }
    // Guardar los eventos clasificados en la posición para el acordeón de logs
    // (solEventLogHTML). Se hace ANTES de los `continue` de PnL incompleto para
    // que el log aparezca aunque no se pueda calcular PnL/IL fiable.
    p._eventLog = debugLog;
    // Si falta el histórico de alguna pata, el coste base es poco fiable → no mostramos PnL/IL.
    if (incomplete) { state._beStats.partial++; continue; }
    if (costBasisUSD <= 0) continue; // no pudimos reconstruir nada útil

    // HODL: lo que valdrían hoy los tokens netos depositados
    let hodlUSD = 0;
    for (const [mint, amt] of netAmt) hodlUSD += Math.max(0, amt) * curPrice(mint);

    const pendFees = p.feesPendingUSD || 0;
    // antigüedad desde el primer depósito → APR de fees anualizado
    const firstDep = evs.find((e) => e.dir === "out");
    // Preferimos la apertura de ESTA posición (por su cuenta on-chain) sobre el 1er
    // depósito atribuido por vault — que en un rebalance mismo-pool sería el de la
    // posición vieja. Fallback al firstDep si no se pudo casar la cuenta.
    const openedAt = posFirstTs.has(p.mint) ? posFirstTs.get(p.mint) : (firstDep ? firstDep.ts : null);
    const ageDays = openedAt ? Math.max((Date.now() / 1000 - openedAt) / 86400, 1 / 24) : null;
    p.depositedUSD = costBasisUSD;
    p.withdrawnUSD = withdrawnUSD;
    p.feesCollectedUSD = feesCollectedUSD;
    p._feesAtCollectUSD = feesCollectedUSD; // valor "al cobrar" (referencia; la parte realizable lo sobreescribe)
    p._feeAmtByMint = feeAmtByMint;          // cantidades de fee por token de esta posición (reparto realizable)
    p._feeCollects = feeCollects;            // cobros {mint,amount,ts} → inventario FIFO wallet
    p.hodlUSD = hodlUSD;
    p.ilUSD = (p.currentValueUSD || 0) - hodlUSD;
    p.ilPct = hodlUSD > 0 ? (p.ilUSD / hodlUSD) * 100 : null;
    p.pnlUSD = (p.currentValueUSD || 0) + withdrawnUSD + feesCollectedUSD + pendFees - costBasisUSD;
    p.openedAt = openedAt;
    p.ageDays = ageDays;
    // Corregido por el reparto del capital en el tiempo: añadir liquidez no debe hundir
    // el APR (el capital nuevo aún no ha generado esas fees). Factor 1 = no cambia nada.
    const _fLP = p.closed ? null : factorCapitalMedioLPSol(p, Math.floor(Date.now() / 1000));
    const _baseLP = costBasisUSD * ((_fLP > 0) ? _fLP : 1);
    p.aprBaseUSD = _baseLP || null;
    p.apr = (ageDays && _baseLP > 0) ? ((feesCollectedUSD + pendFees) / _baseLP) * (365 / ageDays) * 100 : null;
    p.pnlBasis = "birdeye";
    // Debug: imprime la reconstrucción por posición en consola. Útil para
    // verificar qué transferencias se contaron como depósito/retiro/fee/ruido
    // y detectar clasificaciones erróneas. Símbolos resueltos via tokenList.
    try {
      const sym = (m) => {
        const md = state.tokenList && state.tokenList.get(m);
        return (md && md.symbol) || (m ? m.slice(0, 4) + "…" + m.slice(-4) : "?");
      };
      const rows = debugLog.map((d) => ({
        date: new Date(d.ts * 1000).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }),
        token: sym(d.mint),
        dir: d.dir,
        amount: +d.amount.toFixed(6),
        usd: +d.usd.toFixed(2),
        mixed: d.mixed,
        cls: d.cls,
        sig: d.sig ? d.sig.slice(0, 8) + "…" : "",
      }));
      const pair = `${sym(p.token0?.mint)}/${sym(p.token1?.mint)}`;
      console.groupCollapsed(`%c[PnL-debug]%c ${pair} dep:$${costBasisUSD.toFixed(2)} wdr:$${withdrawnUSD.toFixed(2)} fees:$${feesCollectedUSD.toFixed(2)}`,
        "color:#60a5fa;font-weight:bold", "color:#94a3b8");
      console.table(rows);
      // Resumen plano (copiable como texto) sólo de los depósitos, agrupando
      // por tx para ver el USD total de cada operación de aporte. Útil para
      // verificar si algún depósito específico no coincide con lo esperado.
      const byTx = new Map();
      for (const d of debugLog) {
        if (d.cls !== "deposit") continue;
        const k = d.sig || String(d.ts);
        const cur = byTx.get(k) || { ts: d.ts, sig: d.sig, parts: [], total: 0 };
        cur.parts.push(`${sym(d.mint)} ${d.amount.toFixed(4)} ($${d.usd.toFixed(2)})`);
        cur.total += d.usd;
        byTx.set(k, cur);
      }
      const lines = [];
      let running = 0;
      for (const v of [...byTx.values()].sort((a, b) => a.ts - b.ts)) {
        running += v.total;
        const dt = new Date(v.ts * 1000).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
        lines.push(`  ${dt}  $${v.total.toFixed(2).padStart(8)}  Σ$${running.toFixed(2)}  [${v.sig.slice(0, 8)}…]  ${v.parts.join(" + ")}`);
      }
      if (lines.length) {
        console.log(`%cDepositos por tx (orden cronológico):%c\n${lines.join("\n")}`,
          "color:#fbbf24;font-weight:bold", "color:inherit");
      }
      console.groupEnd();
    } catch (e) { /* nunca rompemos el análisis por un log */ }
    // Marca si alguna pata de esta LP usó el fallback Yahoo (xStock) → la card
    // mostrará "Birdeye + Yahoo fallback" en lugar de solo "Birdeye".
    const yh = state._yahooFallbackMints;
    p.pnlUsedYahoo = !!(yh && ((p.token0?.mint && yh.has(p.token0.mint)) || (p.token1?.mint && yh.has(p.token1.mint))));
  }

  // Precio medio de entrada por mint (usd/amt). Solo positivos y con cantidad.
  state.tokenEntry = {};
  for (const m in entryAgg) {
    const a = entryAgg[m];
    if (a.amt > 0 && a.usd > 0) state.tokenEntry[m] = a.usd / a.amt;
  }

  // El valor realizable de las fees (parte A wallet + parte B por posición) se
  // calcula en applyRealizableFeesSol(), invocado tras reconstruir las cerradas.

  // Resumen de fuentes al final del análisis. Visible en consola para que el
  // usuario pueda verificar de dónde salió cada precio sin tocar la UI.
  const st = state._beStats || {};
  const yhCount = (state._yahooFallbackMints || new Set()).size;
  const bgColor = yhCount > 0 ? "#fbbf24" : "#34d399";
  console.log(
    `%c[PnL-sources]%c Birdeye OK: ${st.ok - yhCount} · Yahoo fallback (xStocks): ${yhCount} mint(s) · failures: ${st.denied + st.error + st.rate} · partial pos: ${st.partial}`,
    `color:${bgColor};font-weight:bold`,
    "color:#94a3b8",
  );
}

// ── Valor REALIZABLE de las fees cobradas (parte A wallet + parte B por posición) ──
// Por token: las fees que sigues teniendo idle → precio de HOY; las vendidas a un
// stable (USDC/USDT) → precio del swap (FIFO, topado a lo cobrado; un swap que venda
// principal no infla las fees). Fees ya en stable → su valor nominal. Se ejecuta
// DESPUÉS de reconstruir las posiciones cerradas/quemadas, de modo que SUS fees
// también entran en el inventario por token y se les recalcula el valor.
async function applyRealizableFeesSol(owner) {
  state._feesRealizableUSD = null;
  const positions = state.positions || [];
  if (!positions.length) return;
  // Inventario de cobros por token, de TODAS las posiciones (abiertas + reconstruidas).
  const feeCollectsByMint = {}; // mint -> [{ amount, ts }]
  for (const p of positions) {
    for (const c of (p._feeCollects || [])) {
      if (!(c.amount > 0)) continue;
      (feeCollectsByMint[c.mint] = feeCollectsByMint[c.mint] || []).push({ amount: c.amount, ts: c.ts });
    }
  }
  if (!Object.keys(feeCollectsByMint).length) { state._feesRealizableUSD = 0; return; }
  const curPrice = (mint) => (state.prices[mint] != null ? state.prices[mint] : (SOL_STABLES.has(mint) ? 1 : 0));
  try {
    // ── LIMITACIONES CONOCIDAS del modelo realizable (documentadas para el futuro) ──
    // Una "venta" SOLO se detecta cuando el owner RECIBE un stable neto en la tx. Por
    // tanto NO se reconocen como realización a precio de venta (se quedan "retenidas"
    // a precio de HOY) estos dos casos:
    //   1) COMPOUND (re-depositar la fee al pool): no recibes stable. Además, si el
    //      cobro y el re-add van en la MISMA tx, el netting/“refund (mixed)” lo absorbe
    //      y ni siquiera aparece como fee cobrada (sí cuenta en PnL vía coste base).
    //   2) MOVER la fee a OTRA WALLET: tampoco recibes stable → no es swap. Se sigue
    //      valorando a precio de hoy en ESTA wallet (sobreestima si fue a un tercero;
    //      no se puede distinguir "mi otra wallet" de un pago externo). Si luego la
    //      vendes desde la otra wallet, este análisis no lo ve.
    // MEJORA FUTURA posible: (a) lista de "direcciones propias" → tratar transfers a
    // ellas como movimiento interno (no retenido en origen / atribuible al destino);
    // (b) tratar el compound como dos eventos (cobro + depósito) aunque vengan en 1 tx.
    // Swaps token→stable del histórico: el owner ENVÍA un fee-mint y RECIBE stable.
    let txs = [];
    try { txs = await fetchEnhancedTxs(owner); } catch (e) { txs = []; }
    const swapsByMint = {}; // mint -> [{ amountIn, usdcOut, ts }]
    for (const tx of txs) {
      const ts = tx.timestamp || 0;
      const delta = {};
      for (const t of (tx.tokenTransfers || [])) {
        if (t.fromUserAccount === owner) delta[t.mint] = (delta[t.mint] || 0) - (t.tokenAmount || 0);
        else if (t.toUserAccount === owner) delta[t.mint] = (delta[t.mint] || 0) + (t.tokenAmount || 0);
      }
      let stableIn = 0;
      for (const m in delta) if (SOL_STABLES.has(m) && delta[m] > 0) stableIn += delta[m];
      if (stableIn <= 0) continue; // un swap a USDC recibe stable neto
      let bestMint = null, bestOut = 0;
      for (const m in delta) {
        if (SOL_STABLES.has(m)) continue;
        const out = -delta[m];
        if (out > 0 && feeCollectsByMint[m] && out > bestOut) { bestOut = out; bestMint = m; }
      }
      if (bestMint) (swapsByMint[bestMint] = swapsByMint[bestMint] || []).push({ amountIn: bestOut, usdcOut: stableIn, ts });
    }
    const realizableByMint = {}, collectedTotalByMint = {};
    let realizable = 0;
    for (const mint in feeCollectsByMint) {
      collectedTotalByMint[mint] = feeCollectsByMint[mint].reduce((s, c) => s + c.amount, 0);
      let v;
      if (SOL_STABLES.has(mint)) { v = collectedTotalByMint[mint]; }
      else {
        const events = [];
        for (const c of feeCollectsByMint[mint]) events.push({ type: "collect", amount: c.amount, ts: c.ts });
        for (const sw of (swapsByMint[mint] || [])) events.push({ type: "swap", amount: sw.amountIn, usdcOut: sw.usdcOut, ts: sw.ts });
        v = valueRealizableFeesForMint(events, curPrice(mint));
      }
      realizableByMint[mint] = v;
      realizable += v;
    }
    state._feesRealizableUSD = realizable; // total wallet (parte A)
    // Parte B: reparto del valor realizable POR POSICIÓN (proporcional a lo cobrado)
    // + recálculo de PnL/APR. Cubre abiertas (birdeye) Y reconstruidas (recon).
    for (const p of positions) {
      if (!p._feeAmtByMint || !Object.keys(p._feeAmtByMint).length) continue;
      let rf = 0;
      for (const mint in p._feeAmtByMint) {
        const tot = collectedTotalByMint[mint];
        if (tot > 0) rf += (p._feeAmtByMint[mint] / tot) * (realizableByMint[mint] || 0);
      }
      p.feesCollectedUSD = rf; // valor realizable (el "al cobrar" queda en p._feesAtCollectUSD)
      p.feesUSD = rf;          // shim para shell.js (item.feesUSD)
      const pend = p.feesPendingUSD || 0;
      // Recalcular PnL/APR SOLO si ya tenían un valor fiable (posiciones abiertas con
      // coste base). Las reconstruidas dejan PnL como estaba (su depo/retiro es aprox).
      if (p.pnlUSD != null && p.depositedUSD != null) {
        p.pnlUSD = (p.currentValueUSD || 0) + (p.withdrawnUSD || 0) + rf + pend - (p.depositedUSD || 0);
        const baseLP = (p.aprBaseUSD > 0) ? p.aprBaseUSD : p.depositedUSD;
        p.apr = (p.ageDays && baseLP > 0) ? ((rf + pend) / baseLP) * (365 / p.ageDays) * 100 : p.apr;
      }
    }
  } catch (e) { console.warn("[fees-realizable]", e); state._feesRealizableUSD = null; }
}

// ¿Hay movimientos en la posición que el registro todavía no ha visto?
//
// La liquidez y el valor se leen ON-CHAIN (instantáneo); el registro de movimientos
// (_eventLog) viene de Helius, que tarda unos minutos en indexar. En esa ventana el
// PnL sale MAL: el valor ya bajó por el retiro pero el retiro aún no está contado, así
// que parece una pérdida. Caso real 2026-08-25: retiro del 20% de SOL/USDC — valor
// actualizado al instante, movimiento ausente del registro hasta el análisis siguiente.
//
// Detección barata y exacta: la última firma que TOCÓ la cuenta de la posición (una
// llamada `getSignaturesForAddress` por posición) contra el último evento del registro.
// Si la cadena es más nueva, hay algo sin contar. Margen de 90 s para no chillar por
// desajustes de reloj ni por el propio retardo normal.
const _MARGEN_SIN_INDEXAR = 90;
async function marcarMovimientosSinIndexar() {
  const abiertas = (state.positions || []).filter((p) => p && p.id && !p.closed && !p._lending && Array.isArray(p._eventLog));
  if (!abiertas.length) return;
  await Promise.all(abiertas.map(async (p) => {
    try {
      const sigs = await rpc("getSignaturesForAddress", [p.id, { limit: 1 }]);
      const ultimaCadena = Array.isArray(sigs) && sigs[0] && sigs[0].blockTime;
      if (!ultimaCadena) return;
      const ultimoEvento = (p._eventLog || []).reduce((m, e) => Math.max(m, e.ts || 0), 0);
      if (ultimaCadena > ultimoEvento + _MARGEN_SIN_INDEXAR) {
        p._sinIndexar = { ts: ultimaCadena, sig: sigs[0].signature || null };
        console.warn(`[sol] ${p.pair || p.id}: hay actividad on-chain (${new Date(ultimaCadena * 1000).toISOString()}) que el registro aún no tiene → PnL en espera`);
      }
    } catch (e) { /* si no se puede comprobar, no se avisa: mejor callar que asustar */ }
  }));
}

// Factor de TIEMPO del capital de una LP de Solana: capital medio / capital final.
//
// Gemelo de factorCapitalMedioLP() de evm/app.js. Devuelve un factor sin unidades para
// multiplicar la base que ya usaba el cálculo: así se corrige el reparto en el tiempo sin
// cambiar lo que la base significa (con un solo depósito el factor es 1 y no se mueve nada).
// Solo cuentan los movimientos de CAPITAL: un cobro de fees (`fee`) no entra ni sale.
function factorCapitalMedioLPSol(p, hastaTs) {
  const evs = (p && p._eventLog) || null;
  if (!Array.isArray(evs) || !evs.length) return null;
  const signo = (cls) => {
    if (cls === "deposit") return 1;
    if (cls === "withdraw" || cls === "withdraw (mixed)" || cls === "refund (mixed)") return -1;
    return 0;
  };
  const flujos = evs.filter((e) => e && e.ts > 0 && isFinite(e.usd) && signo(e.cls) !== 0)
    .slice().sort((a, b) => a.ts - b.ts);
  if (flujos.length < 2) return 1;
  const desde = flujos[0].ts;
  const total = hastaTs - desde;
  if (!(total > 0)) return null;
  let dentro = 0, area = 0, prev = desde;
  for (const e of flujos) {
    const t = Math.min(e.ts, hastaTs);
    area += dentro * Math.max(0, t - prev);
    prev = t;
    dentro += signo(e.cls) * Math.abs(Number(e.usd) || 0);
    if (dentro < 0) dentro = 0;
  }
  area += dentro * Math.max(0, hastaTs - prev);
  if (!(dentro > 0)) return null;
  const f = (area / total) / dentro;
  return (f > 0 && isFinite(f)) ? f : null;
}

// Capital MEDIO PONDERADO POR TIEMPO del lending, en USD (los eventos ya traen el USD
// del día, así que aquí no hace falta reprecificar nada).
//
// Sin esto, meter capital nuevo hunde el APR: el interés viejo —generado por el capital
// viejo durante semanas— se repartiría entre un capital que aún no lo ha generado. Con
// esto, un depósito de hoy pesa ~0 y va ganando peso con los días. Mismo criterio que
// `capitalMedioPonderado` de evm/app.js (Revert Lend).
function capitalMedioLendSol(dep, wd, hastaTs, campo = "usd") {
  const evs = [
    ...(dep || []).map((e) => ({ ts: e.ts, v: +e[campo] })),
    ...(wd || []).map((e) => ({ ts: e.ts, v: -e[campo] })),
  ].filter((e) => e.ts > 0 && isFinite(e.v) && e.v !== 0).sort((a, b) => a.ts - b.ts);
  if (!evs.length) return null;
  const desde = evs[0].ts;
  const total = hastaTs - desde;
  if (!(total > 0)) return null;
  let dentro = 0, area = 0, prev = desde;
  for (const e of evs) {
    const t = Math.min(e.ts, hastaTs);
    area += dentro * Math.max(0, t - prev);
    prev = t;
    dentro += e.v;
    if (dentro < 0) dentro = 0; // retiros sin su depósito: no hay capital negativo
  }
  area += dentro * Math.max(0, hastaTs - prev);
  return area / total;
}

// Tipo que Jupiter publica HOY para cada vault de Lend (% anual, con incentivos si los hay). La
// ficha enseña el APR medio de toda la vida del préstamo; esto es lo otro: lo que paga hoy. Es
// el mismo dato y el mismo campo que usa el botón «Prestar» de [pro], para que ficha y botón no
// puedan decir cosas distintas. Una lectura cada 5 min; NUNCA rechaza ni retiene el análisis:
// si falla o tarda más de 6 s devuelve un mapa vacío y la ficha sale sin la línea «hoy paga»
// (jamás con un «0 %» inventado). Un fallo no se guarda. La petición no lleva ninguna dirección.
const JUP_LEND_TOKENS_URL = "https://lite-api.jup.ag/lend/v1/earn/tokens";
let _jupLendTipos = null; // { t, p: Promise<Map(mint de la participación → %)> }
async function jupLendTiposLeer() {
  const r = await fetch(JUP_LEND_TOKENS_URL);
  if (!r.ok) throw new Error("HTTP " + r.status);
  const j = await r.json();
  const lista = Array.isArray(j) ? j : ((j && j.data) || []);
  const m = new Map();
  for (const v of lista) {
    const tipo = Number((v && (v.totalRate || v.supplyRate)) || 0) / 100;
    if (v && v.address && isFinite(tipo) && tipo > 0) m.set(v.address, tipo);
  }
  if (!m.size) throw new Error("lista de vaults vacía");
  return m;
}
function jupLendTiposHoy() {
  if (_jupLendTipos && Date.now() - _jupLendTipos.t < 5 * 60 * 1000) return _jupLendTipos.p;
  const entrada = { t: Date.now(), p: null };
  entrada.p = Promise.race([
    jupLendTiposLeer(),
    new Promise((res) => setTimeout(() => res(null), 6000)),
  ]).catch(() => null).then((m) => {
    if (!m && _jupLendTipos === entrada) _jupLendTipos = null;
    return m || new Map();
  });
  _jupLendTipos = entrada;
  return entrada.p;
}

// Activos cuyo lending se puede medir en dólares sin engañarse: valen ~$1 siempre.
const STABLE_LENDING_ASSETS = new Set(["USDC", "USDT", "USDS", "DAI", "PYUSD", "USDH", "USDR"]);

// Lo que entró y salió del vault EN TOKENS DEL SUBYACENTE (no en dólares). Cada evento guarda
// además las participaciones que movió y el mint de lo que pagó o cobró: son la prueba de que
// `amt` está en la moneda del vault (ver interesLendSolEnTokens).
function tokensLendSol(dep, wd, hastaTs) {
  const suma = (l) => (l || []).reduce((t, e) => t + (Number(e.amt) || 0), 0);
  return {
    dep: suma(dep), wd: suma(wd),
    capMedio: capitalMedioLendSol(dep, wd, hastaTs, "amt"),
    evs: [...(dep || []), ...(wd || [])].map((e) => ({ amt: Number(e.amt) || 0, jl: Number(e.jl) || 0, um: e.um || "" })),
  };
}

// INTERÉS de un lending de Jupiter medido EN TOKENS: lo que hay hoy en el vault (participaciones
// × ratio de la cadena) + lo retirado − lo depositado. A dólares, solo al final y al precio de hoy.
//
// Por qué: restar en dólares ("vale ahora − lo que metí") cuenta como interés la subida o bajada
// del activo. Caso real (2026-11-22): 15,75 SOL prestados y, 5 horas después, "Ganancias
// (interés) $13,86". El interés de verdad eran 0,00033 SOL ($0,02); los otros $13,84 eran el SOL
// subiendo de $69,78 a $70,66 — y se sumaban a las fees del portfolio. Con el SOL bajando habría
// salido un "interés" negativo.
//
// Devuelve null si no se puede DEMOSTRAR que los eventos están en la moneda del vault: el ratio
// subyacente/participación de cada depósito o retiro tiene que ser ≤ el de hoy (el interés solo
// lo sube) y no andar lejos. Un depósito pagado con otro token (zap) no lo cumple.
function interesLendSolEnTokens(tok, subyacenteAhora, ratioAhora, underlyingMint) {
  if (!tok || !tok.evs || !tok.evs.length || !(subyacenteAhora > 0) || !(ratioAhora > 0)) return null;
  for (const e of tok.evs) {
    if (!(e.amt > 0) || !(e.jl > 0)) return null;
    if (e.um && underlyingMint && e.um !== underlyingMint) return null;
    const r = e.amt / e.jl;
    const holgura = 1e-6 + 2e-6 / e.jl; // los importes llegan redondeados a 6 decimales
    if (r > ratioAhora * (1 + holgura) || r < ratioAhora * 0.5) return null;
  }
  return subyacenteAhora + tok.wd - tok.dep;
}

// Lo mismo para un lending ya CERRADO: no queda vault que leer, así que el interés es lo que
// salió menos lo que entró, en tokens. Prueba: todos los movimientos en la misma moneda, las
// participaciones netean a 0 (se cerró entera) y el ratio subyacente/participación no da saltos
// (solo sube con el interés). Sin prueba → null.
function interesLendSolCerrado(dep, wd) {
  if (!dep || !wd || !dep.length || !wd.length) return null;
  const evs = [...dep, ...wd];
  const um = evs[0].um;
  let rMin = Infinity, rMax = 0;
  for (const e of evs) {
    if (!(e.amt > 0) || !(e.jl > 0) || !e.um || e.um !== um) return null;
    const r = e.amt / e.jl;
    rMin = Math.min(rMin, r);
    rMax = Math.max(rMax, r);
  }
  if (rMax > rMin * 2) return null;
  if (!cuadraJl(netoJl({ dep, wd }), 0)) return null;
  return wd.reduce((t, e) => t + e.amt, 0) - dep.reduce((t, e) => t + e.amt, 0);
}

// Reconstruye coste base / interés / APR de posiciones Jupiter Lend a partir
// de las txs del owner. Estrategia: por cada transferencia de un mint jl-* en
// el que el owner es origen o destino, busca en el mismo tx la transferencia
// del underlying (USDC/USDT/SOL…) en dirección opuesta — eso da el USD pagado
// en el depósito o recibido en el retiro.
//
// Requisitos:
//   - Helius (key o proxy) para fetchEnhancedTxs.
//   - underlying = stable (USDC/USDT) → precio = $1, sin Birdeye.
//   - underlying = non-stable (SOL, etc.) → Birdeye histórico si está, si no
//     fallback al precio actual (puede ser inexacto en depósitos antiguos).
// Normaliza los buckets dep/wd de Jupiter Lend al shape del visor 📜 de la ficha:
// [{ts, type:"dep"|"wth", amt (subyacente), usd, sig}] ordenados. Mismo campo
// `_lendEvents` que usa el lending EVM, para que las dos fichas se lean igual.
function lendEventsFrom(dep, wd) {
  const evs = [];
  for (const e of (dep || [])) evs.push({ ts: e.ts, type: "dep", amt: e.amt != null ? e.amt : e.usd, usd: e.usd, sig: e.sig || "" });
  for (const e of (wd || [])) evs.push({ ts: e.ts, type: "wth", amt: e.amt != null ? e.amt : e.usd, usd: e.usd, sig: e.sig || "" });
  return evs.sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

// Cola ON-CHAIN del lending de Jupiter: los depositos/retiros que el indice de Helius
// todavia no ha visto.
//
// Sin esto se mezclan dos relojes: el valor actual se lee de la cadena (al instante) y el
// coste del indice (minutos de retraso), asi que el dinero recien metido aparece como
// INTERES. Caso real (2026-09-20): deposito de 10,35 USDC -> "ganancias $11,79" y APR
// 38,6% sobre un vault que da el 5%. Mismo fallo y mismo remedio que en EVM (v368).
//
// Solo mira las firmas MAS NUEVAS que el ultimo evento ya indexado, asi que en el caso
// normal no pide ni una transaccion.
async function colaJupiterLendOnChain(owner, jlMints, desdeTs) {
  const out = [];
  let sigs = [];
  try { sigs = (await rpc("getSignaturesForAddress", [owner, { limit: 15 }])) || []; }
  catch (e) { return out; }
  const nuevas = sigs.filter((x) => x && !x.err && (x.blockTime || 0) > desdeTs).slice(0, 8);
  // Precio del subyacente: para un movimiento de hace minutos, el de ahora ES el historico.
  const precioAhora = async (mint) => (SOL_STABLES.has(mint) ? 1 : (state.prices[mint] || null));
  for (const x of nuevas) {
    let t = null;
    try { t = await rpc("getTransaction", [x.signature, { maxSupportedTransactionVersion: 0, encoding: "jsonParsed" }]); }
    catch (e) { continue; }
    out.push(...await movimientosJlDeTx(t, x.signature, x.blockTime, owner, jlMints, precioAhora));
  }
  return out;
}

// Movimientos de participaciones jl del owner en UNA tx: el saldo de jl que sube o baja y, en
// sentido contrario, el subyacente que lo paga o lo cobra. `precioDe(mint, ts)` valora el
// subyacente; sin precio, el movimiento no se cuenta.
async function movimientosJlDeTx(t, sig, ts, owner, jlMints, precioDe) {
  const out = [];
  if (!t || (t.meta && t.meta.err)) return out;
  // Saldos del OWNER antes y despues, por cuenta de token.
  const saldos = new Map();
  for (const b of (t.meta?.preTokenBalances || [])) {
    if (b.owner !== owner) continue;
    saldos.set(b.accountIndex, { mint: b.mint, pre: Number(b.uiTokenAmount?.uiAmountString || 0), post: 0 });
  }
  for (const b of (t.meta?.postTokenBalances || [])) {
    if (b.owner !== owner) continue;
    const e = saldos.get(b.accountIndex) || { mint: b.mint, pre: 0, post: 0 };
    e.post = Number(b.uiTokenAmount?.uiAmountString || 0);
    saldos.set(b.accountIndex, e);
  }
  const movs = [...saldos.values()].map((e) => ({ mint: e.mint, d: e.post - e.pre })).filter((e) => Math.abs(e.d) > 1e-12);
  for (const m of movs) {
    if (!jlMints.has(m.mint)) continue;
    // El subyacente es el otro token que se movio en sentido CONTRARIO.
    const contra = movs.find((y) => y.mint !== m.mint && Math.sign(y.d) === -Math.sign(m.d));
    if (!contra) continue;
    const px = await precioDe(contra.mint, ts);
    if (px == null) continue;
    out.push({
      mint: m.mint, dir: m.d > 0 ? "dep" : "wd", ts,
      usd: Math.abs(contra.d) * px, jl: Math.abs(m.d), amt: Math.abs(contra.d), um: contra.mint, sig,
    });
  }
  return out;
}

// Participaciones jl del owner LEÍDAS DE LA CADENA, con sus cuentas de token. Las de DAS
// (p.shares) también van con retraso: justo tras un depósito la cola ya ve el movimiento y DAS
// todavía no el saldo → el oráculo daría un falso "incompleto". null = no se pudo leer.
async function saldoJlOnChain(owner, mint) {
  try {
    const r = await rpc("getTokenAccountsByOwner", [owner, { mint }, { encoding: "jsonParsed" }]);
    const cuentas = (r && r.value) || [];
    let saldo = 0;
    for (const c of cuentas) saldo += Number(c.account?.data?.parsed?.info?.tokenAmount?.uiAmountString || 0);
    return { saldo, cuentas: cuentas.map((c) => c.pubkey).filter(Boolean) };
  } catch (e) { return null; }
}

// jl es una participación, como las de un vault ERC-4626: el interés sube su PRECIO, no su
// número → el neto de jl del histórico tiene que dar el saldo de la cadena. Si no, al histórico
// le falta un movimiento (o entró jl sin contrapartida, p. ej. una transferencia entre wallets).
function netoJl(ev) {
  return ev.dep.reduce((s, e) => s + (e.jl || 0), 0) - ev.wd.reduce((s, e) => s + (e.jl || 0), 0);
}
function cuadraJl(neto, saldo) {
  return Math.abs(neto - saldo) <= Math.max(2e-6, Math.abs(saldo) * 1e-7); // importes UI de 6 decimales
}

// Hueco del índice: las tx que tocaron las cuentas de jl del owner (cada depósito o retiro las
// mueve) y que el histórico no tiene. Un hueco puede ser de días → cada movimiento al precio de
// SU día. Acotado (3 páginas de firmas, 40 tx); lo que encuentre lo juzga después el oráculo.
async function huecoJupiterLend(owner, cuentas, vistos, jlMints) {
  const out = [];
  let leidas = 0;
  const precioDelDia = async (mint, ts) => {
    if (SOL_STABLES.has(mint)) return 1;
    let px = null;
    try { px = await birdeyePriceAt(mint, ts); } catch (e) {}
    return px != null ? px : (state.prices[mint] || null);
  };
  for (const cuenta of cuentas) {
    let before = null;
    for (let pag = 0; pag < 3; pag++) {
      let sigs;
      try { sigs = (await rpc("getSignaturesForAddress", [cuenta, before ? { limit: 100, before } : { limit: 100 }])) || []; }
      catch (e) { break; }
      for (const x of sigs) {
        if (!x || x.err || vistos.has(x.signature)) continue;
        if (++leidas > 40) return out;
        let t = null;
        try { t = await rpc("getTransaction", [x.signature, { maxSupportedTransactionVersion: 0, encoding: "jsonParsed" }]); }
        catch (e) { continue; }
        out.push(...await movimientosJlDeTx(t, x.signature, x.blockTime, owner, jlMints, precioDelDia));
      }
      if (sigs.length < 100) break;
      before = sigs[sigs.length - 1].signature;
    }
  }
  return out;
}

async function enrichJupiterLendCost(owner) {
  const jl = (state.positions || []).filter((p) => p._lending && p.protocol === "jupiter-lend");
  if (!jl.length || (!state.heliusKey && !PROXY_BASE) || !owner) return;
  let txs = [];
  try { txs = await fetchEnhancedTxs(owner); } catch (e) { console.warn("enrichJupiterLendCost:", e); return; }
  if (!txs.length) return;

  const jlMints = new Set(jl.map((p) => p.mint));
  const events = new Map(jl.map((p) => [p.mint, { dep: [], wd: [] }]));
  const now = Math.floor(Date.now() / 1000);

  for (const tx of txs) {
    const ts = tx.timestamp || 0;
    if (!ts) continue;
    const tts = tx.tokenTransfers || [];
    for (const t of tts) {
      if (!jlMints.has(t.mint)) continue;
      const isIn = t.toUserAccount === owner;
      const isOut = t.fromUserAccount === owner;
      if (!isIn && !isOut) continue;
      // Contraparte: otra transferencia del owner, mint != jl, dirección opuesta
      const wantDir = isIn ? "out" : "in";
      let underlying = null;
      for (const u of tts) {
        if (u === t) continue;
        if (u.mint === t.mint) continue;
        const uIn = u.toUserAccount === owner;
        const uOut = u.fromUserAccount === owner;
        const uDir = uIn ? "in" : (uOut ? "out" : null);
        if (uDir !== wantDir) continue;
        const amt = u.tokenAmount || 0;
        if (amt <= 0) continue;
        underlying = { mint: u.mint, amount: amt };
        break;
      }
      if (!underlying) continue;
      // Precio del underlying en ese instante. Stables = $1. Resto: Birdeye
      // histórico (si está) → precio actual como fallback.
      let priceUSD = null;
      if (SOL_STABLES.has(underlying.mint)) priceUSD = 1;
      else {
        try { priceUSD = await birdeyePriceAt(underlying.mint, ts); } catch (e) {}
        if (priceUSD == null) priceUSD = state.prices[underlying.mint] || null;
      }
      if (priceUSD == null) continue;
      const usd = underlying.amount * priceUSD;
      const jlAmt = t.tokenAmount || 0; // shares jl movidas en este mismo tx
      const bucket = events.get(t.mint);
      // `amt`/`sig` no entran en el cálculo: alimentan el visor 📜 de la ficha.
      if (isIn) bucket.dep.push({ ts, usd, jl: jlAmt, amt: underlying.amount, um: underlying.mint, sig: tx.signature || "" });
      else      bucket.wd.push({ ts, usd, jl: jlAmt, amt: underlying.amount, um: underlying.mint, sig: tx.signature || "" });
    }
  }

  // COLA ON-CHAIN: lo que el índice todavía no ha visto. Va ANTES de sumar, porque si
  // no el depósito recién hecho se cuenta como interés (ver colaJupiterLendOnChain).
  try {
    const vistos = new Set();
    let masNuevo = 0;
    for (const b of events.values()) {
      for (const e of [...b.dep, ...b.wd]) { if (e.sig) vistos.add(e.sig); masNuevo = Math.max(masNuevo, e.ts || 0); }
    }
    const cola = await colaJupiterLendOnChain(owner, jlMints, masNuevo);
    let n = 0;
    for (const e of cola) {
      if (e.sig && vistos.has(e.sig)) continue;
      const bucket = events.get(e.mint);
      if (!bucket) continue;
      (e.dir === "dep" ? bucket.dep : bucket.wd).push({ ts: e.ts, usd: e.usd, jl: e.jl, amt: e.amt, um: e.um, sig: e.sig });
      n++;
    }
    if (n) console.info(`[jl-cola] ${n} movimiento(s) recuperados de la cadena (el índice aún no los tenía)`);
  } catch (e) { console.warn("[jl-cola]", e); }

  // ¿El histórico está ENTERO? (netoJl). La cola de arriba solo mira las 15 últimas firmas del
  // owner, y el índice de Helius —con su caché soltx— puede quedarse días atrás, como el proxy
  // de EVM el 2026-11-01 (340 USDC depositados contados como interés). Sin saldo de la cadena no
  // hay prueba posible y se sigue como siempre.
  const vistosIdx = new Set(txs.map((t) => t && t.signature).filter(Boolean));
  for (const ev of events.values()) for (const e of [...ev.dep, ...ev.wd]) if (e.sig) vistosIdx.add(e.sig);
  for (const p of jl) {
    const ev = events.get(p.mint);
    if (!ev) continue;
    let sc = null;
    try { sc = await saldoJlOnChain(owner, p.mint); } catch (e) {}
    if (!sc) continue;
    if (Math.abs(sc.saldo - (p.shares || 0)) > 1e-9) { // la cadena manda sobre DAS (y con ella el valor)
      if (p.sharePrice) p.currentValueUSD = sc.saldo * p.sharePrice;
      p._dasShares = p.shares;
      p.shares = sc.saldo;
    }
    if (cuadraJl(netoJl(ev), sc.saldo)) continue;
    let hueco = [];
    try { hueco = await huecoJupiterLend(owner, sc.cuentas, vistosIdx, jlMints); } catch (e) {}
    let n = 0;
    for (const e of hueco) {
      vistosIdx.add(e.sig);
      const b = events.get(e.mint);
      if (!b) continue;
      (e.dir === "dep" ? b.dep : b.wd).push({ ts: e.ts, usd: e.usd, jl: e.jl, amt: e.amt, um: e.um, sig: e.sig });
      n++;
    }
    if (n) console.info(`[jl-hueco] ${n} movimiento(s) que el índice no tenía, recuperados de la cadena`);
    if (!cuadraJl(netoJl(ev), sc.saldo)) {
      p._histIncompleta = true;
      console.warn(`[jl-hueco] historial INCOMPLETO de jl${p.asset}: el histórico da ${netoJl(ev)} y la cadena ${sc.saldo} → interés en "—" hasta que cuadre`);
    }
  }

  // Stable assets cuyo share price (en USD) crece monotónicamente con el
  // interés; cualquier movimiento ≠ interés del feed Helius/Jupiter es un bug.
  // Para non-stables (jlSOL, jlBTC…) NO podemos comparar así, porque el cambio
  // de precio del subyacente domina el USD del share legítimamente.
  const MAX_REALISTIC_LENDING_APR = 0.30; // 30% APR — generoso para stable lending

  for (const p of jl) {
    const { dep, wd } = events.get(p.mint) || { dep: [], wd: [] };
    if (!dep.length) continue;
    if (p._histIncompleta) {
      // Sin coste base demostrado no hay interés que enseñar ni que sumar: "—" y fuera de las
      // fees. El visor 📜 sí enseña lo que se sabe.
      const openedAt = Math.min(...dep.map((e) => e.ts));
      p.depositedUSD = null;
      p.withdrawnUSD = null;
      p.gainsUSD = null;
      p.feesUSD = 0;
      p.feesCollectedUSD = 0;
      p.pnlUSD = null;
      p.apr = null;
      p.aprBaseUSD = null;
      p.openedAt = openedAt;
      p.ageDays = Math.max((now - openedAt) / 86400, 1 / 24);
      p.pnlBasis = "tx-scan";
      p._lendEvents = lendEventsFrom(dep, wd);
      continue;
    }
    const depositedUSD = dep.reduce((s, e) => s + e.usd, 0);
    const withdrawnUSD = wd.reduce((s, e) => s + e.usd, 0);

    // Derivar share price real on-chain del evento MÁS RECIENTE: USD pagado /
    // jl recibido. Esto es literalmente la verdad on-chain en ese instante.
    const allEvs = [...dep, ...wd].sort((a, b) => b.ts - a.ts);
    let derivedPrice = null, derivedFromTs = null;
    for (const e of allEvs) {
      if (e.jl > 0 && e.usd > 0) {
        derivedPrice = e.usd / e.jl;
        derivedFromTs = e.ts;
        break;
      }
    }

    // Override del precio Helius cuando es claramente irreal:
    //
    //   1) Helius < derivado × 0.95  →  imposible (interés solo sube, nunca
    //      baja). Helius está reportando un precio antiguo/stale → usar derivado.
    //
    //   2) Para STABLE lending (jlUSDC, jlUSDT…): si el precio Helius implica
    //      un APR anualizado desde el último depósito > 30%, también es bug
    //      del feed (los vaults USDC no rinden tanto). Usar derivado.
    //
    //   3) Para NON-STABLE (jlSOL, jlBTC…): NO comparamos, porque la subida/
    //      bajada del USD del subyacente puede mover la share USD muchísimo de
    //      forma legítima. Confiamos en Helius siempre.
    // SOLO estables: el precio derivado es dólares por participación DEL DÍA de la operación. En
    // un no-estable, una bajada del 5 % del activo disparaba la regla (1a) y devolvía el valor
    // actual al precio de aquel día (el comentario de arriba ya decía que no se comparan).
    const isStable = STABLE_LENDING_ASSETS.has(p.asset);
    if (isStable && derivedPrice && p.sharePrice && derivedFromTs) {
      const ageSec = Math.max(now - derivedFromTs, 1);
      const ageDays = ageSec / 86400;
      // (1a) Helius MUY por debajo del derivado (claramente stale, cualquier asset)
      const heliusTooLowGeneral = p.sharePrice < derivedPrice * 0.95;
      // (1b) Para STABLE lending: cualquier sharePrice de Helius por debajo del
      //      derivado on-chain es imposible. Los vaults de stables (USDC/USDT/…)
      //      tienen share price monotónicamente creciente; si Helius reporta
      //      un valor MÁS BAJO que el del último depósito del propio usuario,
      //      el feed está stale. Sin esto, mostraríamos "pérdidas" en
      //      posiciones de stable lending recién abiertas, que es absurdo.
      const heliusTooLowForStable = isStable && p.sharePrice < derivedPrice;
      // (2) Stable + APR irreal desde el último evento (Helius reportando ALTO)
      let heliusTooHigh = false;
      if (isStable && p.sharePrice > derivedPrice) {
        const annualizedReturn = Math.pow(p.sharePrice / derivedPrice, 365 / ageDays) - 1;
        heliusTooHigh = annualizedReturn > MAX_REALISTIC_LENDING_APR;
      }
      if (heliusTooLowGeneral || heliusTooLowForStable || heliusTooHigh) {
        p._heliusSharePrice = p.sharePrice;
        p._heliusValueUSD = p.currentValueUSD;
        p.sharePrice = derivedPrice;
        p.currentValueUSD = (p.shares || 0) * derivedPrice;
        p._priceFromTx = true;
        p._priceFromTs = derivedFromTs;
      }
    }

    // gains = lo que tienes ahora + lo que retiraste − lo que pusiste (interés
    // acumulado real, no afectado por retiros parciales).
    const gainsUSD = (p.currentValueUSD || 0) + withdrawnUSD - depositedUSD;
    const openedAt = Math.min(...dep.map((e) => e.ts));
    const ageDays = Math.max((now - openedAt) / 86400, 1 / 24);
    const netInvested = Math.max(depositedUSD - withdrawnUSD, 0);
    // Sanity guard: extrapolar APR sobre ventanas < 1 día da ruido absurdo
    // (cualquier $1 de ganancia × 365 días se vuelve cientos de %). Marcamos
    // null y la card lo muestra como "— (esperando ≥ 1 día)".
    // Sobre el capital MEDIO del periodo, no sobre el de hoy (ver capitalMedioLendSol).
    const capMedio = capitalMedioLendSol(dep, wd, now);
    const aprBaseUSD = (capMedio > 0) ? capMedio : netInvested;
    const apr = (aprBaseUSD > 0 && ageDays >= 1)
      ? (gainsUSD / aprBaseUSD) * (365 / ageDays) * 100
      : null;
    p.depositedUSD = depositedUSD;
    p.withdrawnUSD = withdrawnUSD;
    p.gainsUSD = gainsUSD;
    p.feesUSD = gainsUSD;            // shim para shell.js (suma feesUSD a "Fees acumuladas")
    p.feesCollectedUSD = gainsUSD;
    p.pnlUSD = gainsUSD;
    p.openedAt = openedAt;
    p.ageDays = ageDays;
    p.apr = apr;
    p.aprBaseUSD = aprBaseUSD || null;
    p._aprTooEarly = (netInvested > 0 && ageDays < 1); // para la card
    p.pnlBasis = "tx-scan";
    p._lendEvents = lendEventsFrom(dep, wd); // visor 📜 (depósitos/retiros del vault)
    p._lendTok = tokensLendSol(dep, wd, now); // para medir el interés en tokens (lectura del vault)
    if (!isStable) {
      // Activo que NO vale $1 (SOL, BTC…): la resta en dólares de arriba es interés + movimiento
      // del PRECIO, y casi todo es precio. Eso es PnL, nunca interés ni fees. El interés sale en
      // enrichJupiterLendFromVault (justo después), restando en tokens con el ratio de la cadena;
      // si esa lectura falla se queda en "—" (ver interesLendSolEnTokens).
      p._noEstable = true;
      p.pnlUSD = gainsUSD;
      p.gainsUSD = null;
      p.feesUSD = 0;
      p.feesCollectedUSD = 0;
      p.apr = null;
      p.aprBaseUSD = null;
    }
  }
}

// Reconstruye posiciones de Jupiter Lend CERRADAS (retiradas por completo). Al cerrar,
// el share token (jlUSDC…) desaparece de los holdings → no se descubre por saldo. Las
// detectamos escaneando las txs del owner (histórico ya cacheado por reconstructClosedSol):
// un mint que el owner recibió Y devolvió (con USDC/underlying en contrapartida) y que YA
// no tiene. Se confirma que es Jupiter Lend resolviendo su NOMBRE por metadata (getTokenMeta
// → JUPITER_LEND_NAME_RX), el mismo criterio que las abiertas. Interés realizado = retirado
// − depositado (valor actual 0). Devuelve fichas closed+reconstructed para no perder el interés.
async function reconstructClosedJupiterLend(owner) {
  if ((!state.heliusKey && !PROXY_BASE) || !owner) return [];
  let txs = [];
  try { txs = await fetchEnhancedTxs(owner); } catch (e) { return []; }
  if (!txs.length) return [];
  const now = Math.floor(Date.now() / 1000);

  // Mints que el owner TIENE ahora (abiertos / idle) → no son posiciones cerradas.
  const heldMints = new Set();
  for (const p of (state.positions || [])) if (p.mint) heldMints.add(p.mint);
  for (const t of (state.idleTokens || [])) if (t.address) heldMints.add(t.address);

  // Emparejar transferencias del owner con su contrapartida (underlying en dirección
  // opuesta), igual que enrichJupiterLendCost pero para TODOS los mints no-retenidos.
  const events = new Map(); // mint -> { dep:[], wd:[] }
  for (const tx of txs) {
    const ts = tx.timestamp || 0; if (!ts) continue;
    const tts = tx.tokenTransfers || [];
    for (const t of tts) {
      const mint = t.mint; if (!mint) continue;
      if (SOL_STABLES.has(mint) || heldMints.has(mint)) continue; // underlying o aún en cartera → no candidato
      const isIn = t.toUserAccount === owner, isOut = t.fromUserAccount === owner;
      if (!isIn && !isOut) continue;
      const wantDir = isIn ? "out" : "in";
      let underlying = null;
      for (const u of tts) {
        if (u === t || u.mint === mint) continue;
        const uDir = (u.toUserAccount === owner) ? "in" : (u.fromUserAccount === owner ? "out" : null);
        if (uDir !== wantDir) continue;
        const amt = u.tokenAmount || 0; if (amt <= 0) continue;
        underlying = { mint: u.mint, amount: amt }; break;
      }
      if (!underlying) continue;
      let priceUSD = SOL_STABLES.has(underlying.mint) ? 1 : (state.prices[underlying.mint] || null);
      if (priceUSD == null) { try { priceUSD = await birdeyePriceAt(underlying.mint, ts); } catch (e) {} }
      if (priceUSD == null) continue;
      const usd = underlying.amount * priceUSD;
      if (!events.has(mint)) events.set(mint, { dep: [], wd: [] });
      (isIn ? events.get(mint).dep : events.get(mint).wd).push({ ts, usd, jl: t.tokenAmount || 0, amt: underlying.amount, um: underlying.mint, sig: tx.signature || "" });
    }
  }

  // Candidatos: ciclados (depósito Y retiro) y no retenidos → confirmar que es Jupiter Lend
  // por NOMBRE (getTokenMeta cachea, así que no re-resuelve en cada análisis). Tope de
  // seguridad por si el wallet tiene muchos tokens ciclados (traders).
  const out = [];
  let checked = 0;
  for (const [mint, { dep, wd }] of events) {
    if (!dep.length || !wd.length) continue;
    if (checked >= 25) { console.warn("[jl-recon] tope de candidatos (25) alcanzado"); break; }
    checked++;
    let name = "";
    try { name = ((await getTokenMeta(mint)) || {}).name || ""; } catch (e) {}
    if (!JUPITER_LEND_NAME_RX.test(name)) continue; // no es Jupiter Lend
    let asset = (name.match(/jupiter\s+lend\s+(\S+)/i) || [])[1];
    asset = asset ? asset.toUpperCase() : "?";
    const noEstable = !STABLE_LENDING_ASSETS.has(asset);
    if (noEstable) {
      // Activo que no vale $1: cada tramo al precio de SU día. La pasada de arriba le pone el de
      // HOY si lo tiene a mano y el del día si no, así que la misma ficha salía distinta según
      // la wallet. (Solo aquí, ya confirmada la posición: son un puñado de movimientos.)
      for (const e of [...dep, ...wd]) {
        let px = null;
        try { px = await birdeyePriceAt(e.um, e.ts); } catch (_) {}
        if (px != null) e.usd = e.amt * px;
      }
    }
    const depositedUSD = dep.reduce((s, e) => s + e.usd, 0);
    const withdrawnUSD = wd.reduce((s, e) => s + e.usd, 0);
    if (!(depositedUSD > 0 && withdrawnUSD > 0)) continue;
    const usdTotal = withdrawnUSD - depositedUSD; // valor actual 0 (cerrada)
    const openedAt = Math.min(...dep.map((e) => e.ts));
    // Su vida es apertura → ÚLTIMO retiro. Anualizar hasta hoy diluía el APR con los meses que
    // ya no estaba abierta (el de RWA SOL, cerrado en mayo, salía al 0,8% en noviembre).
    const closedAt = Math.max(...wd.map((e) => e.ts));
    const ageDays = Math.max((closedAt - openedAt) / 86400, 1 / 24);
    // Estable: retirado − depositado ES el interés realizado. No estable: esa resta es interés +
    // PRECIO (un SOL que cae de $90 a $70 daba −$300 de "interés") → el interés, en tokens y al
    // precio del día del cierre; sin prueba, "—" (ver interesLendSolEnTokens).
    let gainsUSD = usdTotal;
    let apr = (depositedUSD > 0 && ageDays >= 1) ? (gainsUSD / depositedUSD) * (365 / ageDays) * 100 : null;
    let lendTok = null, interesTok = null, precioUSD = null;
    if (noEstable) {
      lendTok = tokensLendSol(dep, wd, closedAt);
      interesTok = interesLendSolCerrado(dep, wd);
      let pxCierre = null;
      if (interesTok != null) {
        try { pxCierre = await birdeyePriceAt(dep[0].um, closedAt); } catch (_) {}
        if (pxCierre == null) pxCierre = state.prices[dep[0].um] || null;
      }
      if (interesTok != null && pxCierre != null) {
        gainsUSD = interesTok * pxCierre;
        apr = (lendTok.dep > 0 && ageDays >= 1) ? (interesTok / lendTok.dep) * (365 / ageDays) * 100 : null;
        precioUSD = usdTotal - gainsUSD;
      } else {
        interesTok = null;
        gainsUSD = null;
        apr = null;
      }
    }
    out.push({
      _lending: true, protocol: "jupiter-lend", chainName: "Solana",
      mint, asset, shares: 0, sharePrice: null,
      currentValueUSD: 0, depositedUSD, withdrawnUSD, gainsUSD, apr,
      feesUSD: gainsUSD || 0, feesPendingUSD: 0, feesCollectedUSD: gainsUSD || 0,
      ilUSD: 0, pnlUSD: noEstable ? usdTotal : gainsUSD, pnlBasis: "tx-scan",
      _noEstable: noEstable, _lendTok: lendTok, _interesTok: interesTok, _precioUSD: precioUSD,
      inRange: false, closed: true, reconstructed: true,
      ageDays, openedAt, closedAt,
      _lendEvents: lendEventsFrom(dep, wd), // visor 📜 (depósitos/retiros del vault)
      color: hexToColorObj(JUPITER_LEND_COLOR_HEX),
      token0: { symbol: asset, decimals: 0, priceUSD: null },
      token1: { symbol: "lending", decimals: 0, priceUSD: null },
      amounts: { amount0: 0, amount1: 0 }, logo: null,
    });
  }
  if (out.length) console.log(`[jl-recon] ${out.length} lending Jupiter cerrado(s) reconstruido(s)`);
  return out;
}

// ============================================================================
// Jupiter Lend — leer el ratio share→underlying directo del vault on-chain.
// ============================================================================
// Por qué: el `price_info.price_per_token` que devuelve Helius/Jupiter para
// jlUSDC/jlSOL/etc se actualiza con retraso (horas a días). Para posiciones
// recién abiertas, eso muestra "0 ganancias" o incluso pérdidas falsas porque
// el feed reporta un sharePrice por debajo del que el usuario mismo pagó.
// La verdad on-chain vive en la cuenta `Lending` del programa Jupiter Lend
// (jup3YeL8QhtSx1e253b2FDvsMNC87fDrgQZivbrndc9), que contiene un campo
// `token_exchange_price` (u64, escalado 1e12) que es la ratio exacta:
//
//   underlying_amount = shares * token_exchange_price / 1e12
//
// El layout viene del IDL público del SDK @jup-ag/lend-read:
//   discriminator: [135, 199, 82, 16, 249, 131, 182, 241]
//   offsets tras discriminator:
//     0..32   mint (underlying — USDC para jlUSDC)
//     32..64  f_token_mint (= jlUSDC mint)
//     64..66  lending_id (u16)
//     66..67  decimals (u8) — del fToken (= del underlying)
//     67..99  rewards_rate_model (pubkey)
//     99..107 liquidity_exchange_price (u64) — sin rewards
//     107..115 token_exchange_price (u64) — CON rewards, este es el que usamos
//     ...
//
// Cómo encontramos la Lending account dado un jl* mint sin escanear: el
// mintAuthority del fToken mint apunta a la Lending account (porque el
// programa Lending mintea/quema fTokens). Lo leemos del campo de
// SPL Token Mint (offset 0..4 flag, 4..36 pubkey).
async function enrichJupiterLendFromVault() {
  const jl = (state.positions || []).filter((p) => p._lending && p.protocol === "jupiter-lend");
  if (!jl.length) return;

  const LENDING_PROGRAM = "jup3YeL8QhtSx1e253b2FDvsMNC87fDrgQZivbrndc9";
  const LENDING_DISC = new Uint8Array([135, 199, 82, 16, 249, 131, 182, 241]);

  // Pedimos TODAS las Lending accounts del programa con un filtro memcmp
  // por discriminator. Hay ~10-30 (una por asset soportado); ~200 bytes cada
  // una → respuesta total <10KB. Una sola llamada en vez de adivinar la PDA
  // desde el lado del cliente.
  //
  // Por qué este enfoque y no via mintAuthority: el mintAuthority del fToken
  // mint NO siempre es la propia Lending account — depende de cómo el
  // programa inicializa el mint. Escanear el programa es robusto a cualquier
  // configuración interna.
  const discB58 = base58Encode(LENDING_DISC);
  let progAccs = [];
  try {
    progAccs = await rpc("getProgramAccounts", [
      LENDING_PROGRAM,
      {
        encoding: "base64",
        filters: [{ memcmp: { offset: 0, bytes: discB58 } }],
      },
    ]) || [];
  } catch (e) {
    console.warn("getProgramAccounts Jupiter Lend failed:", e?.message || e);
    return;
  }

  // Decodificar todas y construir un map: fTokenMint → { underlyingMint, decimals, tokenExchangePrice }
  const fTokenMap = new Map();
  for (const a of progAccs) {
    const dataField = a?.account?.data;
    if (!dataField) continue;
    const data = Uint8Array.from(atob(dataField[0]), (c) => c.charCodeAt(0));
    if (data.length < 8 + 115) continue;
    if (!bytesEqual(data.subarray(0, 8), LENDING_DISC)) continue;

    const r = new BorshReader(data);
    r.skip(8); // discriminator
    const underlyingMint = r.pubkey().toBase58();
    const fTokenMint = r.pubkey().toBase58();
    r.skip(2);  // lending_id
    const decimals = r.u8();
    r.skip(32); // rewards_rate_model
    r.skip(8);  // liquidity_exchange_price
    const tokenExchangePrice = r.u64(); // u64 LE, escalado 1e12
    fTokenMap.set(fTokenMint, { underlyingMint, decimals, tokenExchangePrice });
  }

  if (!fTokenMap.size) {
    console.warn("Jupiter Lend: 0 Lending accounts found via getProgramAccounts");
    return;
  }

  // Aplicar a cada posición del usuario buscando su mint en el map
  for (const p of jl) {
    const lending = fTokenMap.get(p.mint);
    if (!lending) continue;

    // ratio = tokenExchangePrice / 1e12 → underlying_human / shares_human
    // (las decimales del fToken == decimales del underlying según el IDL, así
    // que la ratio en raw también funciona en human-readable sin re-scaling)
    const sharesHuman = p.shares || 0;
    if (sharesHuman <= 0) continue;
    const ratio = Number(lending.tokenExchangePrice) / 1e12;
    const assetsHuman = sharesHuman * ratio;

    // USD value: necesitamos el precio del underlying.
    // USDC/USDT/... = $1 (stables); resto usa state.prices o falla silenciosa.
    let underlyingPrice = state.prices[lending.underlyingMint];
    if (underlyingPrice == null && SOL_STABLES.has(lending.underlyingMint)) underlyingPrice = 1;
    if (underlyingPrice == null || underlyingPrice <= 0) continue;

    const currentValueUSD = assetsHuman * underlyingPrice;
    if (!isFinite(currentValueUSD) || currentValueUSD <= 0) continue;

    // Guardamos lo que reportaba Helius/Jupiter para mostrarlo en detalles
    // (solo si no lo hizo ya enrichJupiterLendCost via _priceFromTx).
    if (!p._priceFromTx && p._heliusSharePrice == null) {
      p._heliusSharePrice = p.sharePrice;
      p._heliusValueUSD = p.currentValueUSD;
    }
    p.sharePrice = currentValueUSD / sharesHuman;
    p.currentValueUSD = currentValueUSD;
    p._priceFromOnchain = true;
    delete p._priceFromTx; // el on-chain sustituye al derivado-de-tx

    // Re-calcular gainsUSD/apr ahora que tenemos el valor real on-chain
    if (p.depositedUSD != null) {
      const withdrawn = p.withdrawnUSD || 0;
      const ageDays = p.ageDays || 0;
      const netInvested = Math.max(p.depositedUSD - withdrawn, 0);
      const usdTotal = currentValueUSD + withdrawn - p.depositedUSD; // interés + movimiento del precio
      // El interés, EN TOKENS (subyacente de la cadena + retirado − depositado) siempre que los
      // eventos demuestren estar en la moneda del vault. En un estable da lo mismo que la resta
      // en dólares; en SOL/BTC es la única forma de no contar el precio como interés.
      const interesTok = interesLendSolEnTokens(p._lendTok, assetsHuman, ratio, lending.underlyingMint);
      p._subyacenteAhora = assetsHuman;
      if (interesTok != null) {
        const baseTok = (p._lendTok.capMedio > 0) ? p._lendTok.capMedio : Math.max(p._lendTok.dep - p._lendTok.wd, 0);
        p._interesTok = interesTok;
        p.gainsUSD = interesTok * underlyingPrice;
        p.apr = (baseTok > 0 && ageDays >= 1) ? (interesTok / baseTok) * (365 / ageDays) * 100 : null;
        p.aprBaseUSD = baseTok > 0 ? baseTok * underlyingPrice : null;
      } else if (!p._noEstable) {
        // Estable sin prueba en tokens (p. ej. depósito pagado con otro token): la resta en
        // dólares de siempre, que en un activo de $1 es interés.
        p.gainsUSD = usdTotal;
        const baseApr = (p.aprBaseUSD > 0) ? p.aprBaseUSD : netInvested;
        p.apr = (baseApr > 0 && ageDays >= 1) ? (p.gainsUSD / baseApr) * (365 / ageDays) * 100 : null;
      } else {
        // No estable sin prueba → "—" y fuera de las fees: antes vacío que precio disfrazado.
        p._interesTok = null;
        p.gainsUSD = null;
        p.apr = null;
        p.aprBaseUSD = null;
      }
      p.feesUSD = p.gainsUSD || 0;
      p.feesCollectedUSD = p.gainsUSD || 0;
      p.pnlUSD = p._noEstable ? usdTotal : p.gainsUSD;
      // Lo que ha cambiado el valor en dólares SOLO por el precio del activo (la ficha lo enseña aparte).
      p._precioUSD = (p._noEstable && p.gainsUSD != null) ? usdTotal - p.gainsUSD : null;
      p._aprTooEarly = (netInvested > 0 && ageDays < 1);
    }
  }
}

async function fetchSolanaHistory(owner) {
  if ((!state.heliusKey && !PROXY_BASE) || !owner) return [];
  const priceOf = (mint) => (state.prices[mint] != null ? state.prices[mint] : (SOL_STABLES.has(mint) ? 1 : 0));
  const txs = await fetchEnhancedTxs(owner);
  // mapa vault (cuenta de token del pool) -> posición, para atribuir cada transferencia
  const vaultToPos = new Map();
  for (const p of (state.positions || [])) {
    const label = `${p.token0.symbol}/${p.token1.symbol}`;
    for (const v of (p.vaults || [])) if (v) vaultToPos.set(v, { posId: p.mint, label });
  }
  const hasVaultMap = vaultToPos.size > 0;
  // Atribución POR POSICIÓN (mismo fix que enrichSolanaPnL): la cuenta de posición
  // (`p.id`) distingue posiciones del MISMO pool (el vault es compartido) → la serie de
  // una posición rebalanceada arranca en su reopen, no en la fecha vieja.
  const posIdToMint = new Map(), mintToLabel = new Map();
  for (const p of (state.positions || [])) {
    if (p.id) posIdToMint.set(String(p.id), p.mint);
    mintToLabel.set(p.mint, `${p.token0.symbol}/${p.token1.symbol}`);
  }

  const SRC = new Set(["RAYDIUM", "ORCA", "WHIRLPOOL"]);
  // acumular eventos por posición (o agregado si no hay mapa de vaults)
  const perPos = new Map(); // posId -> { label, events: [{ts, net}] }
  const pushEvent = (posId, label, ts, net, isWd) => {
    if (!perPos.has(posId)) perPos.set(posId, { label, events: [] });
    perPos.get(posId).events.push({ ts, net, isWd });
  };
  const liqDiscs = await clmmLiqDiscs();
  // Pre-pass de confianza (igual que enrichSolanaPnL): solo excluimos txs sin match si el
  // emparejamiento por cuenta cubre TODAS las abiertas; si no, fallback a vault (sin regresión).
  const matchedEver = new Set();
  for (const tx of txs) for (const m of clmmPosMatch(tx, posIdToMint)) matchedEver.add(m);
  const _openIdMints = (state.positions || []).filter((p) => p.id && !p.reconstructed).map((p) => p.mint);
  const trustExclusion = _openIdMints.length > 0 && _openIdMints.every((m) => matchedEver.has(m));
  for (const tx of txs) {
    // Igual que en enrichSolanaPnL: rescatar txs de liquidez/fee que Helius
    // etiqueta mal (source != RAYDIUM/ORCA) para no perder cobros por la UI nativa.
    if (!SRC.has(tx.source) && !txHasClmmLiqOp(tx, liqDiscs)) continue;
    const ts = tx.timestamp || 0;
    const isWd = txHasRealWithdraw(tx); // retiro real → no tratar como fee aunque sea pequeño
    const matchedPos = clmmPosMatch(tx, posIdToMint);
    if (trustExclusion && matchedPos.size === 0 && txHasClmmLiqOp(tx, liqDiscs)) continue; // op de cerrada/otra
    const forcedPos = matchedPos.size === 1 ? [...matchedPos][0] : null;
    // agregado por tx para el fallback
    let aggSent = 0, aggRecv = 0;
    for (const t of (tx.tokenTransfers || [])) {
      let p = await birdeyePriceAt(t.mint, ts); // precio histórico (cacheado por mint+día)
      if (p == null) p = priceOf(t.mint);        // fallback al precio actual si no hay histórico
      if (!p) continue;
      const usd = (t.tokenAmount || 0) * p;
      let counterparty = null, net = 0;
      if (t.fromUserAccount === owner) { counterparty = t.toTokenAccount; net = usd; aggSent += usd; }       // depósito
      else if (t.toUserAccount === owner) { counterparty = t.fromTokenAccount; net = -usd; aggRecv += usd; } // recibido (fees/retiro)
      else continue;
      if (forcedPos) {
        pushEvent(forcedPos, mintToLabel.get(forcedPos) || "", ts, net, isWd);
      } else if (!trustExclusion && hasVaultMap && counterparty && vaultToPos.has(counterparty)) {
        // Fallback por vault SOLO sin trustExclusion (comportamiento anterior). CON
        // trustExclusion las txs sin match son de posiciones CERRADAS: no se fusionan
        // aquí (el vault del pool es compartido con la abierta hermana → inflaba sus
        // fees al colar el retiro de principal troceado como fee). Se reconstruyen por
        // separado desde su _eventLog al final (aislado, misma base que las fichas).
        const pos = vaultToPos.get(counterparty);
        pushEvent(pos.posId, pos.label, ts, net, isWd);
      }
    }
    if (!hasVaultMap) {
      const net = aggSent - aggRecv;
      if (Math.abs(net) >= 1e-9) pushEvent("sol-agg", "Solana (Orca/Raydium)", ts, net, isWd);
    }
  }

  // Posiciones con `_eventLog` ya clasificado (enrichSolanaPnL para ABIERTAS,
  // reconstructClosedSol para CERRADAS): su serie se deriva de ESE log → el Histórico
  // usa la MISMA clasificación que las fichas y cuadra por construcción (evita la
  // heurística más burda del bucle raw, que colaba reembolsos/mixtos como fees). Solo
  // con trustExclusion; si no, todo va por el bucle raw (fallback, sin regresión).
  const eventLogMints = trustExclusion
    ? new Set((state.positions || []).filter((p) => Array.isArray(p._eventLog) && p._eventLog.length).map((p) => p.mint))
    : new Set();
  const series = [];
  for (const [posId, rec] of perPos) {
    if (eventLogMints.has(posId)) continue; // se construye desde su _eventLog (abajo)
    rec.events.sort((a, b) => a.ts - b.ts);
    let cumDep = 0, cumWd = 0, cumFees = 0;
    const byDay = new Map();
    for (const e of rec.events) {
      if (e.net > 0) {
        cumDep += e.net; // depósito
      } else {
        const r = -e.net; // importe recibido del pool
        // heurística: recibir un importe grande vs lo depositado = retiro de principal;
        // un importe pequeño = cobro de fees. EXCEPCIÓN: si la tx tiene una
        // instrucción decrease_liquidity real (isWd), es un retiro aunque sea pequeño.
        if (e.isWd || r > 0.05 * Math.max(cumDep - cumWd, 1)) cumWd += r; // retiro de principal
        else cumFees += r;                                                // fee cobrada
      }
      const day = Math.floor((e.ts * 1000) / 86400000) * 86400000;
      byDay.set(day, { depositedUSD: Math.max(0, cumDep - cumWd), withdrawnUSD: cumWd, feesUSD: cumFees });
    }
    const points = [...byDay.entries()].map(([ts, v]) => ({ ts, ...v })).sort((a, b) => a.ts - b.ts);
    if (points.length) series.push({ posId, label: rec.label, points });
  }
  // Series de posiciones (ABIERTAS y CERRADAS) con `_eventLog`: derivadas de ese log ya
  // clasificado (enrichSolanaPnL las abiertas, reconstructClosedSol las cerradas — cada
  // pierna aislada, con su propio cumDep → el retiro se clasifica bien como retiro, no fee).
  // Reutilizar esa clasificación garantiza que el Histórico cuadre con las fichas por
  // construcción (mismas fees "al cobrar"). Solo con trustExclusion; si no, las cerradas
  // ya se capturaron por vault en el bucle de arriba (comportamiento anterior, sin regresión).
  if (trustExclusion) {
    for (const p of (state.positions || [])) {
      if (!Array.isArray(p._eventLog) || !p._eventLog.length) continue;
      const label = `${p.token0.symbol}/${p.token1.symbol}`;
      let cD = 0, cW = 0, cF = 0;
      const byDay = new Map();
      for (const e of p._eventLog) { // ya en orden ascendente por ts
        if (e.cls === "deposit") cD += e.usd;
        else if (e.cls === "refund (mixed)") cD -= e.usd;  // Orca devuelve sobrante → reduce coste
        else if (e.cls === "fee") cF += e.usd;
        else if (typeof e.cls === "string" && e.cls.indexOf("withdraw") === 0) cW += e.usd; // withdraw | withdraw (mixed)
        const day = Math.floor((e.ts * 1000) / 86400000) * 86400000;
        byDay.set(day, { depositedUSD: Math.max(0, cD - cW), withdrawnUSD: cW, feesUSD: cF });
      }
      const points = [...byDay.entries()].map(([ts, v]) => ({ ts, ...v })).sort((a, b) => a.ts - b.ts);
      if (points.length) series.push({ posId: p.mint, label, points });
    }
  }
  return series;
}

// ============================================================================
// Init
// ============================================================================

async function init() {
  renderProtocolChips();
  document.getElementById("btn-settings").onclick = openSettings;
  document.getElementById("btn-analyze").onclick = analyze;
  document.getElementById("addr-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") analyze();
  });
  document.getElementById("sort-by").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    renderPositions();
  });

  // Pre-carga el cifrado (no crítico aquí; analyze() lo re-asegura). Toleramos
  // fallo para no provocar un unhandled rejection en el init.
  try { await ensureNoble(); } catch (e) { console.warn("[noble] pre-carga falló:", e.message); }

  if (!state.heliusKey && !PROXY_BASE) {
    setStatus("Configura tu Helius API key en Settings antes de analizar.", "info");
  } else {
    setStatus("Listo. Pega una dirección Solana y pulsa Analizar.", "info");
  }
}

document.addEventListener("DOMContentLoaded", init);

// ============================================================================
// Modo embebido (cuando corre dentro del shell unificado lp-analyzer)
// ============================================================================
(function () {
  if (window.parent === window) return; // no embebido
  const style = document.createElement("style");
  // Embebido: ocultamos header, input block y summary interno (el shell pinta uno
  // idéntico al de Portfolio sobre el iframe).
  style.textContent = "header{display:none!important}#addr-block{display:none!important}#input-section{margin-top:0}#summary-section{display:none!important}";
  document.head.appendChild(style);
  document.documentElement.classList.add("embedded");
  // Normaliza las posiciones Solana para el portfolio del shell
  function toPortfolioItems() {
    return (state.positions || []).map((p) => {
      const cardHTML = (() => { try { return positionCard(p).outerHTML; } catch (e) { return ""; } })();
      if (p._lending) {
        const protoName = p.protocol === "jupiter-lend" ? "Jupiter Lend" : (p.protocol || "Lending");
        return {
          kind: "sol", lending: true, cardHTML,
          venue: `${protoName} · ${p.chainName || "Solana"}`,
          pair: `${p.asset} (lending)`,
          valueUSD: p.currentValueUSD || 0,
          feesUSD: p.gainsUSD || 0,        // interés acumulado (si lo conocemos)
          feesPendingUSD: 0,
          ilUSD: null,
          // PnL ≠ interés en un activo que no vale $1: ahí el PnL incluye el movimiento del precio
          // (como en un LP) y las fees de arriba son solo el interés.
          pnlUSD: p.pnlUSD == null ? null : p.pnlUSD,
          apr: typeof p.apr === "number" ? p.apr : null,
          inRange: !p.closed, closed: !!p.closed, reconstructed: !!p.reconstructed,
          id: String(p.mint || ""),
        };
      }
      return {
        kind: "sol", cardHTML,
        venue: (PROTOCOLS[p.protocol] && PROTOCOLS[p.protocol].name) || p.protocol,
        pair: `${p.token0.symbol}/${p.token1.symbol}`,
        valueUSD: p.currentValueUSD || 0,
        feesUSD: p.feesCollectedUSD || 0,
        feesPendingUSD: p.feesPendingUSD == null ? null : p.feesPendingUSD,
        ilUSD: p.ilUSD == null ? null : p.ilUSD,
        pnlUSD: p.pnlUSD == null ? null : p.pnlUSD,
        apr: typeof p.apr === "number" && isFinite(p.apr) ? p.apr : null,
        inRange: !!p.inRange,
        closed: !!p.closed,
        reconstructed: !!p.reconstructed,
        tickLower: p.tickLower, tickUpper: p.tickUpper, tick: p.tick,
        dec0: p.token0.decimals, dec1: p.token1.decimals,
        id: String(p.mint || ""),
        // Aditivos (observación): dirección del pool + chain, para gráficos/OHLCV externos
        pool: String(p.whirlpool || ""), chainKey: "solana",
      };
    });
  }
  window.addEventListener("message", (e) => {
    const d = e.data || {};
    if (d.type === "lp-clear") {
      if (typeof state !== "undefined") state.positions = [];
      ["positions-section", "summary-section", "charts-section"].forEach((id) => { const e = document.getElementById(id); if (e) e.classList.add("hidden"); });
      const es = document.getElementById("empty-state"); if (es) es.classList.remove("hidden");
      const sm = document.getElementById("status-msg"); if (sm) sm.classList.add("hidden");
      const inp = document.getElementById("addr-input"); if (inp) inp.value = "";
    } else if (d.type === "lp-set-token") {
      proxyToken = d.token || "";
    } else if (d.type === "lp-set-fx") {
      if (typeof setCurrency === "function") setCurrency(d.rate, d.sym);
      if (typeof renderAll === "function" && (state.positions || []).length) renderAll();
    } else if (d.type === "lp-apply-keys") {
      // El shell envía las API keys que configura el admin en su modal de Settings.
      if (typeof d.helius === "string") {
        state.heliusKey = d.helius;
        try { localStorage.setItem("sol:heliusKey", d.helius); } catch (e) {}
      }
      if (typeof d.birdeye === "string") {
        state.birdeyeKey = d.birdeye;
        try { localStorage.setItem("sol:birdeyeKey", d.birdeye); } catch (e) {}
      }
    } else if (d.type === "lp-analyze" && typeof d.address === "string") {
      const input = document.getElementById("addr-input");
      if (input) input.value = d.address;
      Promise.resolve(typeof analyze === "function" ? analyze() : null)
        .finally(() => {
          // Mismos items normalizados que Portfolio → el shell pinta su resumen Quick
          // con la misma plantilla y queda idéntico al global.
          try {
            const items = (typeof toPortfolioItems === "function") ? toPortfolioItems() : [];
            const analysisStatus = state.analysisStatus || { ok: true, errors: [] };
            const idleTokens = state.idleTokens || [];
            window.parent.postMessage({ type: "lp-summary", app: "sol", items, analysisStatus, idleTokens }, "*");
          } catch (e) {}
          try { window.parent.postMessage({ type: "lp-analyze-done", app: "sol" }, "*"); } catch (e) {}
        });
    } else if (d.type === "lp-open-settings") {
      if (typeof openSettings === "function") openSettings();
    } else if (d.type === "lp-set-protocols" && Array.isArray(d.protocols)) {
      state.selectedProtocols = d.protocols.slice();
      localStorage.setItem("sol:selectedProtocols", JSON.stringify(state.selectedProtocols));
      if (typeof renderProtocolChips === "function") renderProtocolChips();
    } else if (d.type === "lp-portfolio-analyze" && typeof d.address === "string") {
      const input = document.getElementById("addr-input");
      if (input) input.value = d.address;
      Promise.resolve(typeof analyze === "function" ? analyze() : null)
        .then(async () => {
          const status = (document.getElementById("status-msg") || {}).textContent || "";
          // Histórico real (Helius enhanced txs); si falla, serie "plana" con el valor actual
          let timeline = [];
          try { timeline = await fetchSolanaHistory(d.address); } catch (e) { console.warn("sol history:", e); }
          const nowMs = Math.floor(Date.now() / 86400000) * 86400000;
          const haveSeriesFor = new Set(timeline.map((s) => s.posId));
          // Series para Jupiter Lend: si tenemos openedAt (tx-scan ok) → 2 puntos
          // (depo en su día + valor hoy con interés). Si no, plana en hoy.
          for (const p of (state.positions || [])) {
            if (p.closed || !p._lending) continue;
            if (haveSeriesFor.has(p.mint)) continue;
            const dep = p.depositedUSD != null ? p.depositedUSD : (p.currentValueUSD || 0);
            const gain = p.gainsUSD || 0;
            const label = `${p.asset} (lending)`;
            if (p.openedAt) {
              const openedDay = Math.floor((p.openedAt * 1000) / 86400000) * 86400000;
              if (openedDay < nowMs) {
                timeline.push({ posId: p.mint, label, flat: false, points: [
                  { ts: openedDay, depositedUSD: dep, withdrawnUSD: 0, feesUSD: 0 },
                  { ts: nowMs,     depositedUSD: dep, withdrawnUSD: 0, feesUSD: gain },
                ] });
                haveSeriesFor.add(p.mint);
                continue;
              }
            }
            timeline.push({ posId: p.mint, label, flat: true, points: [{ ts: nowMs, depositedUSD: dep, withdrawnUSD: 0, feesUSD: gain }] });
            haveSeriesFor.add(p.mint);
          }
          // LPs sin histórico real → serie plana (compat con comportamiento anterior).
          for (const p of (state.positions || [])) {
            if (p.closed || p._lending) continue;
            if (haveSeriesFor.has(p.mint)) continue;
            const fees = p.feesPendingUSD || 0;
            const dep = Math.max(0, (p.currentValueUSD || 0) - fees);
            timeline.push({ posId: p.mint, label: `${p.token0.symbol}/${p.token1.symbol}`, flat: true, points: [{ ts: nowMs, depositedUSD: dep, withdrawnUSD: 0, feesUSD: fees }] });
          }
          // Taguear cada serie con `closed` (de la posición) como metadato. Las
          // cerradas siempre cuentan en el Histórico; las que tienen histórico real
          // (vía fetchSolanaHistory) quedan tagueadas, las que no, no generan serie.
          const _posByMint = new Map((state.positions || []).map((p) => [p.mint, p]));
          for (const s of timeline) { const pp = _posByMint.get(s.posId); s.closed = !!(pp && pp.closed); }
          const analysisStatus = state.analysisStatus || { ok: true, errors: [] };
          const idleTokens = state.idleTokens || [];
          window.parent.postMessage({ type: "lp-result", app: "sol", reqId: d.reqId, address: d.address, items: toPortfolioItems(), status, timeline, analysisStatus, idleTokens, feesRealizableUSD: state._feesRealizableUSD }, "*");
        })
        .catch((err) => {
          window.parent.postMessage({ type: "lp-result", app: "sol", reqId: d.reqId, address: d.address, items: [], status: "error", error: String(err), idleTokens: [], analysisStatus: { ok: false, errors: [{ source: "Solana", reason: String(err) }] } }, "*");
        });
    }
  });
  try { window.parent.postMessage({ type: "lp-ready", app: "sol" }, "*"); } catch (e) {}
})();
