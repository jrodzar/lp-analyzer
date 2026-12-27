"use strict";

// ============================================================================
// Config: redes y subgraph IDs (Uniswap V3 oficiales en la red descentralizada)
// ============================================================================

const DEFAULT_CHAINS = {
  ethereum: {
    name: "Ethereum",
    short: "ETH",
    color: "#627EEA",
    subgraphId: "5zvR82QoaXYFyDEKLZ9t6v9adgnptxYpKpSbxtgVENFV",
    explorer: "https://etherscan.io",
    nativeUsdField: "ethPriceUSD",
    blockscoutApi: "https://eth.blockscout.com/api",
    // Ver el comentario de `polygon`: sin RPC no hay red de seguridad contra un
    // explorador que miente. Probados desde el navegador (eth.llamarpc.com NO pasa CORS).
    rpcUrls: ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://rpc.flashbots.net"],
    llamaChain: "ethereum",
    dexscreenerChain: "ethereum",
    uniNftManager: "0xC36442b4a4522E871399CD717aBDD847Ab11FE88",
    nativeSymbol: "ETH", nativeName: "Ethereum", nativeCoingecko: "ethereum",
  },
  arbitrum: {
    name: "Arbitrum",
    short: "ARB",
    color: "#28A0F0",
    subgraphId: "3V7ZY6muhxaQL5qvntX1CFXJ32W7BxXZTGTwmpH5J4t3",
    explorer: "https://arbiscan.io",
    tickField: "scalar", // tickLower/Upper son BigInt directo
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    blockscoutApi: "https://arbitrum.blockscout.com/api",
    llamaChain: "arbitrum",
    dexscreenerChain: "arbitrum",
    uniNftManager: "0xC36442b4a4522E871399CD717aBDD847Ab11FE88",
    nativeSymbol: "ETH", nativeName: "Ethereum", nativeCoingecko: "ethereum",
  },
  optimism: {
    name: "Optimism",
    short: "OP",
    color: "#FF0420",
    subgraphId: "Cghf4LfVqPiFw6fp6Y5X5Ubc8UpmUhSfJL82zwiBFLaj",
    explorer: "https://optimistic.etherscan.io",
    nativeUsdField: "ethPriceUSD",
    // optimism.blockscout.com NO permite CORS desde el navegador → tokens idle no
    // soportados aquí hasta que enrutemos Blockscout a través del Cloudflare Worker.
    // blockscoutApi: "https://optimism.blockscout.com/api",
    llamaChain: "optimism",
    dexscreenerChain: "optimism",
    uniNftManager: "0xC36442b4a4522E871399CD717aBDD847Ab11FE88",
    nativeSymbol: "ETH", nativeName: "Ethereum", nativeCoingecko: "ethereum",
  },
  polygon: {
    name: "Polygon",
    short: "POL",
    color: "#8247E5",
    subgraphId: "3hCPRGf4z88VC5rsBKU5AA9FBBq5nF3jbKJG7VZCbhjm",
    explorer: "https://polygonscan.com",
    nativeUsdField: "ethPriceUSD",
    blockscoutApi: "https://polygon.blockscout.com/api",
    // Sin RPC, el explorador era la ÚNICA fuente de saldos — y el de Polygon devuelve
    // HTTP 200 con `items: 0` y `coin_balance: 0` teniendo la wallet 74,7 POL y 464,30
    // USDC (visto el 2026-10-07). Con RPC entran las tres redes de seguridad: nativo por
    // `eth_getBalance`, rescate de IDLE_RPC_FALLBACK y relectura de `balanceOf` (v364).
    // Probados desde el navegador; `polygon-rpc.com` está muerto (401 "tenant disable").
    rpcUrls: ["https://polygon-bor-rpc.publicnode.com", "https://1rpc.io/matic"],
    llamaChain: "polygon",
    dexscreenerChain: "polygon",
    uniNftManager: "0xC36442b4a4522E871399CD717aBDD847Ab11FE88",
    // `matic-network` quedó obsoleto con el cambio de MATIC a POL: DefiLlama ya no
    // devuelve nada para ese id y el saldo nativo salía a $0,00 con la cantidad bien.
    nativeSymbol: "POL", nativeName: "Polygon", nativeCoingecko: "polygon-ecosystem-token",
  },
  base: {
    name: "Base",
    short: "BASE",
    color: "#0052FF",
    subgraphId: "HMuAwufqZ1YCRmzL2SfHTVkzZovC9VL2UAKhjvRqKiR1",
    explorer: "https://basescan.org",
    schemaVariant: "native", // usa derivedNative / nativePriceUSD
    tickField: "scalar", // tickLower/Upper son Int directo
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://1rpc.io/base"],
    blockscoutApi: "https://base.blockscout.com/api",
    llamaChain: "base",
    dexscreenerChain: "base",
    uniNftManager: "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1",
    nativeSymbol: "ETH", nativeName: "Ethereum", nativeCoingecko: "ethereum",
  },
  bnb: {
    name: "BNB Chain",
    short: "BNB",
    color: "#F3BA2F",
    subgraphId: "F85MNzUGYqgSHSHRGgeVMNsdnW1KtZSVgFULumXRZTw2",
    explorer: "https://bscscan.com",
    nativeUsdField: "ethPriceUSD",
    // BNB no tiene Blockscout oficial → tokens idle no soportados aún
    llamaChain: "bsc",
    dexscreenerChain: "bsc",
    uniNftManager: "0x7b8A01B39D58278b5DE7e48c8449c9f4F5170613",
    nativeSymbol: "BNB", nativeName: "BNB", nativeCoingecko: "binancecoin",
  },
  hyperevm: {
    name: "HyperEVM",
    short: "HYPER",
    color: "#97FCE4",
    subgraphId: "", // no hay subgraph público — usamos modo RPC-directo
    explorer: "https://hyperevmscan.io",
    rpcUrl: "https://rpc.hyperliquid.xyz/evm",
    rpcUrls: ["https://rpc.hyperliquid.xyz/evm", "https://hyperliquid.drpc.org", "https://rpc.hypurrscan.io"],
    tickField: "scalar",
    // Contratos HyperSwap V3 en HyperEVM mainnet
    nftManagerAddress: "0x6eda206207c09e5428f281761ddc0d300851fbc8",
    factoryAddress:    "0xb1c0fa0b789320044a6f623cfe5ebda9562602e3",
    stableAddress:     "0x24ac48bf01fd6cb1c3836d08b3edc70a9c4380ca", // USDC en HyperEVM
    // API Blockscout (gratis, sin key, sin límite de 1000 bloques) para histórico
    explorerApi:       "https://www.hyperscan.com/api",
    blockscoutApi:     "https://www.hyperscan.com/api",
    llamaChain:        "hyperliquid",
    dexscreenerChain: "hyperevm",
    nativeSymbol: "HYPE", nativeName: "Hyperliquid", nativeCoingecko: "hyperliquid",
  },
};

const GATEWAY = "https://gateway.thegraph.com/api";
// ── Entorno sin DOM (Node/Worker) ────────────────────────────────────────────
// El pipeline de análisis no toca el DOM; los únicos acoplamientos del módulo
// eran localStorage al cargar, setStatus/setLoading y la capa embed. Con este
// shim el fichero CARGA y ANALIZA headless (analyzeAddressHeadless) sin cambiar
// NADA en navegador (store === localStorage). Para sembrar config/token antes de
// cargar: globalThis.__LP_HEADLESS = { proxyToken, store: { "lp:...": "..." } }.
const HAS_DOM = typeof document !== "undefined";
const _memStore = new Map();
const store = (typeof localStorage !== "undefined") ? localStorage : {
  getItem: (k) => (_memStore.has(k) ? _memStore.get(k) : null),
  setItem: (k, v) => { _memStore.set(k, String(v)); },
  removeItem: (k) => { _memStore.delete(k); },
};
const _headlessEnv = (typeof globalThis !== "undefined" && globalThis.__LP_HEADLESS) || null;
if (_headlessEnv && _headlessEnv.store) { try { for (const [k, v] of Object.entries(_headlessEnv.store)) store.setItem(k, v); } catch (e) {} }
// Proxy de Cloudflare (las API keys viven dentro del Worker, no aquí). Si está
// puesto, los usuarios no necesitan su propia key. Override por localStorage.
const PROXY_BASE = (store.getItem("lp:proxyBase") || "https://lp-proxy.jrodzar.workers.dev").replace(/\/$/, "");
let proxyToken = (_headlessEnv && _headlessEnv.proxyToken) || ""; // ID token de Firebase, lo envía el shell (lp-set-token); requerido por el proxy
function proxyAuth(url) {
  return (PROXY_BASE && url.startsWith(PROXY_BASE) && proxyToken) ? { Authorization: `Bearer ${proxyToken}` } : {};
}
// Cache del histórico (eventos on-chain): apenas cambia → no se re-pide en cada auto-refresco
const _histCache = new Map(); // clave -> { data, ts }
const HIST_CACHE_TTL = 10 * 60 * 1000; // 10 min

// ── F-inmutables: memo PERSISTENTE (store) de datos on-chain que no cambian nunca ──
// símbolo/decimales de token, dirección de pool por par+fee (CREATE2), pool de
// precio por token, gauge por pool (auto-validado), extracción del Mint por txHash
// y cerradas reconstruidas enteras (un burn es definitivo). Además de ahorrar
// latencia, cada lectura evitada es un boleto menos en la lotería del 429 cuando
// las fuentes gratis van estranguladas. REGLAS: nunca memoizar fallbacks, "?" ni
// direcciones cero (un par sin pool hoy puede tenerlo mañana).
// IMM_VER: súbelo si cambia el shape o la lógica de lo memoizado (invalida todo).
const IMM_VER = 1;
function immGet(kind, key) {
  try { const v = store.getItem(`lp:imm${IMM_VER}:${kind}:${key}`); return v == null ? null : JSON.parse(v); } catch (e) { return null; }
}
function immSet(kind, key, val) {
  try { store.setItem(`lp:imm${IMM_VER}:${kind}:${key}`, JSON.stringify(val)); } catch (e) {}
}

// Precio histórico USD de un token (DefiLlama coins) al timestamp de un depósito → COSTE
// real (base) = cantidades depositadas × precio DEL DÍA, en vez del valor HODL de hoy.
// Cacheado por (chain:addr:día). El prefijo de cadena sale de chain.llamaChain.
const _histPxCache = new Map();
async function histPriceUSD(llamaChain, addr, tsSec) {
  if (!llamaChain || !addr || !tsSec) return null;
  const key = `${llamaChain}:${String(addr).toLowerCase()}:${Math.floor(tsSec / 86400)}`;
  if (_histPxCache.has(key)) return _histPxCache.get(key);
  // F-cache 1b (plan docs/PLAN_CACHE_INCREMENTAL.md): el precio de un DÍA CERRADO (>48h)
  // es inmutable → memo persistente en store; se deja de re-pedir a DefiLlama para siempre.
  // Días recientes NO se persisten (searchWidth aún puede moverlos).
  const diaCerrado = (Date.now() / 1000 - tsSec) > 172800;
  if (diaCerrado) {
    try {
      const v = store.getItem("lp:pxv1:" + key);
      if (v != null && v !== "") { const n = Number(v); const p0 = Number.isFinite(n) ? n : null; _histPxCache.set(key, p0); return p0; }
    } catch (e) {}
  }
  let px = null;
  try {
    // CON TIMEOUT (6s, 1 intento): si DefiLlama va lento NO debe colgar el análisis.
    // Al fallar/timeout → null y el coste cae al valor HODL (fallback). fetchWithTimeout
    // está declarado más abajo pero hoistea (function declaration).
    const r = await fetchWithTimeout(`https://coins.llama.fi/prices/historical/${tsSec}/${llamaChain}:${addr}`, {}, { timeoutMs: 6000, tries: 1 });
    const j = await r.json();
    const c = j && j.coins && j.coins[`${llamaChain}:${addr}`];
    if (c && typeof c.price === "number") px = c.price;
  } catch (e) { /* timeout/red → null */ }
  _histPxCache.set(key, px);
  if (diaCerrado && px != null) { try { store.setItem("lp:pxv1:" + key, String(px)); } catch (e) {} }
  return px;
}
const DEFAULTS_VERSION = 8; // bump cuando cambien IDs por defecto para forzar refresh

// ============================================================================
// State
// ============================================================================

const state = {
  apiKey: store.getItem("lp:apiKey") || "",
  etherscanKey: "", // key propia Etherscan V2 (la inyecta el shell vía lp-apply-keys, cifrada en Firestore; failover client-side de getLogs)
  hypersyncKey: "", // token propio de HyperSync/Envío (Settings): getLogs AL HEAD para chains con exploradores atrasados (HyperEVM)
  chains: loadChainConfig(),
  selectedChains: JSON.parse(store.getItem("lp:selectedChains") || "null") || Object.keys(DEFAULT_CHAINS),
  address: "",
  positions: [],
  loading: false,
  error: null,
  sortBy: "value",
};

let charts = { fees: null, value: null };

function loadChainConfig() {
  try {
    const storedVersion = Number(store.getItem("lp:chainsVersion") || 0);
    // si los defaults se han actualizado, descartamos lo cacheado para coger los nuevos IDs
    if (storedVersion < DEFAULTS_VERSION) {
      store.removeItem("lp:chains");
      store.setItem("lp:chainsVersion", String(DEFAULTS_VERSION));
      return structuredClone(DEFAULT_CHAINS);
    }
    const stored = JSON.parse(store.getItem("lp:chains") || "null");
    if (!stored) return structuredClone(DEFAULT_CHAINS);
    const merged = structuredClone(DEFAULT_CHAINS);
    for (const k of Object.keys(stored)) {
      if (merged[k]) merged[k].subgraphId = stored[k].subgraphId || merged[k].subgraphId;
    }
    return merged;
  } catch (e) {
    return structuredClone(DEFAULT_CHAINS);
  }
}

// ============================================================================
// GraphQL helpers
// ============================================================================

// Construye la query adaptada al schema de cada subgraph.
// Algunas redes (p.ej. Base con UniV3-Base) usan derivedNative/nativePriceUSD
// en lugar de derivedETH/ethPriceUSD. Usamos aliases para que el resto del
// código siempre lea derivedETH y ethPriceUSD.
function buildPositionsQuery(variant, tickField) {
  const derived = variant === "native" ? "derivedETH: derivedNative" : "derivedETH";
  const ethUsd = variant === "native" ? "ethPriceUSD: nativePriceUSD" : "ethPriceUSD";
  // tickLower/Upper: en algunos subgraphs son escalares directos, en otros objetos con tickIdx.
  // En la variante object pedimos también feeGrowthOutside* para poder calcular fees no cobradas.
  const tickSel = tickField === "scalar"
    ? "tickLower tickUpper"
    : "tickLower { tickIdx feeGrowthOutside0X128 feeGrowthOutside1X128 } tickUpper { tickIdx feeGrowthOutside0X128 feeGrowthOutside1X128 }";
  // En scalar variants los pools no exponen Tick entity con outside, así que no podemos
  // calcular uncollected. Igualmente pedimos los growth globals e inside last por si en
  // el futuro tenemos otra vía (RPC) que los use.
  return `
    query Positions($owner: String!) {
      positions(where: { owner: $owner }, first: 1000, orderBy: id) {
        id
        owner
        liquidity
        depositedToken0
        depositedToken1
        withdrawnToken0
        withdrawnToken1
        collectedFeesToken0
        collectedFeesToken1
        feeGrowthInside0LastX128
        feeGrowthInside1LastX128
        ${tickSel}
        transaction { timestamp }
        pool {
          id
          feeTier
          tick
          sqrtPrice
          token0Price
          token1Price
          totalValueLockedUSD
          feeGrowthGlobal0X128
          feeGrowthGlobal1X128
          token0 { id symbol name decimals ${derived} }
          token1 { id symbol name decimals ${derived} }
        }
      }
      bundles(first: 1) { ${ethUsd} }
    }
  `;
}

// Como buildPositionsQuery pero por LISTA DE IDS (sin filtro de owner): así
// recuperamos posiciones QUEMADAS (owner=0x0) para reconstruir las cerradas que
// el usuario tuvo y quemó. Mismos campos que la query por owner.
function buildPositionsByIdsQuery(variant, tickField) {
  const derived = variant === "native" ? "derivedETH: derivedNative" : "derivedETH";
  const ethUsd = variant === "native" ? "ethPriceUSD: nativePriceUSD" : "ethPriceUSD";
  const tickSel = tickField === "scalar"
    ? "tickLower tickUpper"
    : "tickLower { tickIdx feeGrowthOutside0X128 feeGrowthOutside1X128 } tickUpper { tickIdx feeGrowthOutside0X128 feeGrowthOutside1X128 }";
  return `
    query PositionsByIds($ids: [String!]!) {
      positions(where: { id_in: $ids }, first: 1000, orderBy: id) {
        id
        owner
        liquidity
        depositedToken0
        depositedToken1
        withdrawnToken0
        withdrawnToken1
        collectedFeesToken0
        collectedFeesToken1
        feeGrowthInside0LastX128
        feeGrowthInside1LastX128
        ${tickSel}
        transaction { timestamp }
        pool {
          id
          feeTier
          tick
          sqrtPrice
          token0Price
          token1Price
          totalValueLockedUSD
          feeGrowthGlobal0X128
          feeGrowthGlobal1X128
          token0 { id symbol name decimals ${derived} }
          token1 { id symbol name decimals ${derived} }
        }
      }
      bundles(first: 1) { ${ethUsd} }
    }
  `;
}

const SNAPSHOTS_QUERY = `
  query Snapshots($positionId: String!) {
    positionSnapshots(
      where: { position: $positionId }
      orderBy: timestamp
      orderDirection: asc
      first: 1000
    ) {
      timestamp
      liquidity
      depositedToken0
      depositedToken1
      withdrawnToken0
      withdrawnToken1
      collectedFeesToken0
      collectedFeesToken1
      transaction { id }
    }
  }
`;

async function gql(chainKey, query, variables) {
  const chain = state.chains[chainKey];
  if (!chain) throw new Error(`Red desconocida: ${chainKey}`);
  if (!chain.subgraphId) throw new Error(`${chain.name}: sin subgraph configurado (red RPC-only).`);
  const isDirectUrl = chain.subgraphId.startsWith("http");
  let url;
  if (isDirectUrl) url = chain.subgraphId;
  else if (state.apiKey) url = `${GATEWAY}/${state.apiKey}/subgraphs/id/${chain.subgraphId}`;   // key propia
  else if (PROXY_BASE) url = `${PROXY_BASE}/graph/${chain.subgraphId}`;                          // proxy compartido
  else throw new Error("Falta API key de The Graph (Settings) o proxy configurado.");
  // Hasta 3 intentos con backoff progresivo si el upstream/proxy devuelve 429
  // (rate limit) o 5xx (servicio temporal). Evita que un análisis grande con
  // varias direcciones × varias chains haga "stampede" y reviente el límite.
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...proxyAuth(url) },
        body: JSON.stringify({ query, variables }),
      });
    } catch (e) {
      lastErr = e;
      if (attempt < 2) { await sleep(600 * (attempt + 1)); continue; } else throw e;
    }
    if (res.status === 429 || res.status >= 500) {
      lastErr = new Error(`${chain.name}: HTTP ${res.status}`);
      if (attempt < 2) { await sleep(800 * (attempt + 1)); continue; }
      throw lastErr;
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${chain.name}: HTTP ${res.status} ${text.slice(0, 120)}`);
    }
    const json = await res.json();
    if (json.errors) {
      throw new Error(`${chain.name}: ${json.errors.map((e) => e.message).join("; ")}`);
    }
    return json.data;
  }
  throw lastErr || new Error(`${chain.name}: agotados los reintentos`);
}

// ============================================================================
// V3 math (concentrated liquidity)
// Reference: Uniswap V3 whitepaper, sections 6.2-6.3
// ============================================================================

function sqrtPriceFromTick(tick) {
  return Math.pow(1.0001, tick / 2);
}

/**
 * Devuelve los amounts de token0 y token1 que contiene la posición
 * dada su liquidez L y el tick actual del pool.
 */
function getAmountsFromLiquidity(liquidity, tick, tickLower, tickUpper, dec0, dec1) {
  const L = Number(liquidity);
  if (!L || !isFinite(L)) return { amount0: 0, amount1: 0 };
  const sqrtP = sqrtPriceFromTick(tick);
  const sqrtPa = sqrtPriceFromTick(tickLower);
  const sqrtPb = sqrtPriceFromTick(tickUpper);
  let amount0Raw = 0;
  let amount1Raw = 0;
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

function inRange(tick, tickLower, tickUpper) {
  return tick >= tickLower && tick < tickUpper;
}

// Aritmética modular 256-bit (los feeGrowth se almacenan como uint256 que pueden
// "underflowear" al restar — el EVM lo trata como módulo natural)
const Q256_MOD = 1n << 256n;
const Q256_MASK = Q256_MOD - 1n;
function sub256(a, b) {
  return (a - b + Q256_MOD) & Q256_MASK;
}

function bigIntToDecimal(bn, decimals) {
  if (bn === 0n) return 0;
  const neg = bn < 0n;
  const abs = neg ? -bn : bn;
  const s = abs.toString().padStart(decimals + 1, "0");
  const intPart = s.slice(0, s.length - decimals) || "0";
  const fracPart = decimals > 0 ? "." + s.slice(s.length - decimals) : "";
  return Number((neg ? "-" : "") + intPart + fracPart);
}

/**
 * Calcula las fees no cobradas (uncollected) de una posición V3.
 * Necesita feeGrowthOutside de los ticks lower/upper, que solo está disponible
 * cuando el subgraph expone tickLower/Upper como objeto Tick. Devuelve null si
 * no se puede calcular.
 */
function computeUncollectedFees(raw, dec0, dec1) {
  const tl = raw.tickLower;
  const tu = raw.tickUpper;
  if (!tl || typeof tl !== "object" || tl.feeGrowthOutside0X128 === undefined) return null;
  if (!tu || typeof tu !== "object" || tu.feeGrowthOutside0X128 === undefined) return null;
  const pool = raw.pool;
  if (!pool || pool.feeGrowthGlobal0X128 === undefined) return null;

  const liquidity = BigInt(raw.liquidity || "0");
  if (liquidity === 0n) return { amount0: 0, amount1: 0 };

  const global0 = BigInt(pool.feeGrowthGlobal0X128);
  const global1 = BigInt(pool.feeGrowthGlobal1X128);
  const tick = Number(pool.tick);
  const tickLowerIdx = Number(tl.tickIdx);
  const tickUpperIdx = Number(tu.tickIdx);

  const lowerOut0 = BigInt(tl.feeGrowthOutside0X128);
  const lowerOut1 = BigInt(tl.feeGrowthOutside1X128);
  const upperOut0 = BigInt(tu.feeGrowthOutside0X128);
  const upperOut1 = BigInt(tu.feeGrowthOutside1X128);
  const insideLast0 = BigInt(raw.feeGrowthInside0LastX128);
  const insideLast1 = BigInt(raw.feeGrowthInside1LastX128);

  const insideFor = (global, lowerOut, upperOut) => {
    const below = tick >= tickLowerIdx ? lowerOut : sub256(global, lowerOut);
    const above = tick < tickUpperIdx ? upperOut : sub256(global, upperOut);
    return sub256(sub256(global, below), above);
  };

  const inside0 = insideFor(global0, lowerOut0, upperOut0);
  const inside1 = insideFor(global1, lowerOut1, upperOut1);

  const fee0Raw = (liquidity * sub256(inside0, insideLast0)) >> 128n;
  const fee1Raw = (liquidity * sub256(inside1, insideLast1)) >> 128n;

  return {
    amount0: bigIntToDecimal(fee0Raw, dec0),
    amount1: bigIntToDecimal(fee1Raw, dec1),
  };
}

// ============================================================================
// RPC fallback para fees no cobradas (Arbitrum / Base)
// El subgraph en esas redes no expone Tick.feeGrowthOutside, así que leemos
// directamente del contrato Pool.ticks(int24).
// ============================================================================

const TICKS_SELECTOR = "0xf30dba93"; // keccak("ticks(int24)")[0:4]

function encodeInt24Padded(n) {
  // sign-extiende int24 a 32 bytes con two's complement
  const asInt = BigInt.asIntN(24, BigInt(n));
  const unsigned = asInt < 0n ? Q256_MOD + asInt : asInt;
  return unsigned.toString(16).padStart(64, "0");
}

// Ejecuta fn(item, idx) con como mucho `limit` promesas en vuelo. Devuelve los
// resultados EN EL ORDEN DE ENTRADA (no de finalización): el orden de fichas y
// colores debe ser determinista aunque la red no lo sea. Si fn lanza, su hueco
// queda undefined y el resto de items sigue (best-effort por item).
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const idx = next++;
      try { out[idx] = await fn(items[idx], idx); } catch (e) { out[idx] = undefined; }
    }
  });
  await Promise.all(workers);
  return out;
}

// ¿La red tiene RPC para leer de la cadena? Unas lo declaran como `rpcUrl` (uno) y otras
// como `rpcUrls` (lista con failover); Polygon y Ethereum SOLO tienen la lista. Mirar solo
// `rpcUrl` las dejaba sin el respaldo por RPC cuando The Graph cae y sin la lectura de
// fees pendientes. Caso real (4-dic-2026): el índice de Uniswap V3 en Polygon de The Graph
// con `indexing_error` → "Análisis con errores" en cada wallet, teniendo RPC de sobra.
function chainTieneRpc(chainKey) {
  const c = state.chains[chainKey];
  return !!(c && (c.rpcUrl || (Array.isArray(c.rpcUrls) && c.rpcUrls.some(Boolean))));
}

// eth_call resiliente: acepta un RPC (string) o una lista (rota entre ellos) y
// reintenta con backoff ante fallos transitorios (429 / 5xx / red).
async function rpcEthCall(rpcOrList, to, data, blockTag) {
  const rpcs = Array.isArray(rpcOrList) ? rpcOrList.filter(Boolean) : [rpcOrList];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const body = JSON.stringify({ jsonrpc: "2.0", method: "eth_call", params: [{ to, data }, blockTag || "latest"], id: 1 });
  let lastErr;
  for (const rpc of rpcs) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body });
        if (res.status === 429 || res.status >= 500) {
          lastErr = new Error(`RPC HTTP ${res.status}`);
          if (attempt === 0) { await sleep(400 * (attempt + 1)); continue; } // reintento corto
          break; // agotado este endpoint → siguiente
        }
        if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
        const json = await res.json();
        if (json.error) throw new Error(`RPC ${json.error.code}: ${json.error.message}`);
        return json.result;
      } catch (e) {
        lastErr = e;
        if (attempt === 0 && /Failed to fetch|NetworkError|timeout|aborted/i.test(String(e.message))) { await sleep(400); continue; }
        break; // error no transitorio o ya reintentado → siguiente endpoint
      }
    }
  }
  throw lastErr || new Error("todos los RPC fallaron");
}

// eth_getBalance resiliente (lista de RPC, mismo backoff que rpcEthCall). Lee el
// saldo NATIVO en directo de la cadena (sin el retraso del caché del explorer).
// Devuelve el hex del balance. Lanza si todos los RPC fallan.
async function rpcGetBalance(rpcOrList, address) {
  const rpcs = Array.isArray(rpcOrList) ? rpcOrList.filter(Boolean) : [rpcOrList].filter(Boolean);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const body = JSON.stringify({ jsonrpc: "2.0", method: "eth_getBalance", params: [address, "latest"], id: 1 });
  let lastErr;
  for (const rpc of rpcs) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body });
        if (res.status === 429 || res.status >= 500) { lastErr = new Error(`RPC HTTP ${res.status}`); if (attempt === 0) { await sleep(400); continue; } break; }
        if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
        const json = await res.json();
        if (json.error) throw new Error(`RPC ${json.error.code}: ${json.error.message}`);
        return json.result;
      } catch (e) {
        lastErr = e;
        if (attempt === 0 && /Failed to fetch|NetworkError|timeout|aborted/i.test(String(e.message))) { await sleep(400); continue; }
        break;
      }
    }
  }
  throw lastErr || new Error("todos los RPC fallaron");
}

// ============================================================================
// Revert Lend — vaults ERC-4626 (lending). Lectura on-chain + histórico vía Blockscout.
// ============================================================================

const REVERT_LEND = {
  ethereum: { name: "Ethereum", vault: "0xa2754543f69dC036764bBfad16d2A74F5cD15667", rpcs: ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com", "https://1rpc.io/eth"], explorerApi: "https://eth.blockscout.com/api" },
  arbitrum: { name: "Arbitrum", vault: "0x74e6afef5705beb126c6d3bf46f8fad8f3e07825", rpcs: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com", "https://1rpc.io/arb"], explorerApi: "https://arbitrum.blockscout.com/api" },
  base:     { name: "Base",     vault: "0x36AEAe0E411a1E28372e0d66f02E57744EbE7599", rpcs: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://1rpc.io/base"], explorerApi: "https://base.blockscout.com/api" },
};
const SEL_CONVERT_TO_ASSETS = "0x07a2d13a"; // convertToAssets(uint256)
const SEL_ASSET             = "0x38d52e0f"; // asset()

// eth_call probando varios RPC hasta que uno responda (resiliencia ante rate limit)
async function rpcCallFallback(rpcs, to, data, blockTag) {
  let lastErr;
  for (const rpc of rpcs) {
    try { return await rpcEthCall(rpc, to, data, blockTag); }
    catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("todos los RPC fallaron");
}

// Tipo que el vault paga AHORA a quien presta (% anual), leído del contrato. La ficha enseña el
// APR medio de toda la vida del préstamo; esto es lo otro: lo que paga hoy. El modelo de interés
// da el tipo por segundo para la caja y la deuda de este momento (con la caja ENTERA: restarle
// las reservas da otro número, que no es el que se cobra) y se le quita la parte del protocolo.
// Comprobado contra el crecimiento real de convertToAssets en Base y Arbitrum.
const SEL_REVERT_VAULTINFO = "0x501ec738"; // vaultInfo() → deuda, prestado, caja, reservas, …
const SEL_REVERT_IRM       = "0xf3fdb15a"; // interestRateModel()
const SEL_REVERT_RESERVE   = "0x879f4130"; // reserveFactorX32()
const SEL_REVERT_RATES     = "0x3af106e5"; // getRatesPerSecondX64(caja, deuda) → pedir, prestar
async function revertTipoHoyLeer(c) {
  const largo = (h) => String(h || "").replace(/^0x/, "").length;
  const info = await rpcCallFallback(c.rpcs, c.vault, SEL_REVERT_VAULTINFO);
  if (largo(info) < 64 * 4) throw new Error("vaultInfo() sin datos");
  const deuda = decU(info, 0), caja = decU(info, 2);
  const irm = await rpcCallFallback(c.rpcs, c.vault, SEL_REVERT_IRM);
  if (largo(irm) < 64) throw new Error("interestRateModel() sin datos");
  const rfHex = await rpcCallFallback(c.rpcs, c.vault, SEL_REVERT_RESERVE);
  if (largo(rfHex) < 64) throw new Error("reserveFactorX32() sin datos");
  const rf = decU(rfHex, 0), Q32 = 1n << 32n;
  if (rf > Q32) throw new Error("reserveFactorX32 fuera de rango");
  const u256 = (v) => v.toString(16).padStart(64, "0");
  const tipos = await rpcCallFallback(c.rpcs, decAddr(irm, 0), SEL_REVERT_RATES + u256(caja) + u256(deuda));
  if (largo(tipos) < 64 * 2) throw new Error("getRatesPerSecondX64() sin datos");
  return Number(decU(tipos, 1) * (Q32 - rf) / Q32 * 31536000n * 1000000n / (1n << 64n)) / 10000;
}
// Es del vault, no de la wallet: una lectura por red cada 5 min para todas las carteras. NUNCA
// rechaza ni retiene el análisis: si falla o tarda más de 6 s devuelve null y la ficha sale sin
// la línea «hoy paga» (jamás con un «0 %» inventado). Un fallo no se guarda.
const _revertTipoHoy = {}; // chainKey → { t, p }
function revertTipoHoy(chainKey, c) {
  const g = _revertTipoHoy[chainKey];
  if (g && Date.now() - g.t < 5 * 60 * 1000) return g.p;
  const entrada = { t: Date.now(), p: null };
  entrada.p = Promise.race([
    revertTipoHoyLeer(c).then((v) => (isFinite(v) && v > 0 ? v : null)),
    new Promise((res) => setTimeout(() => res(null), 6000)),
  ]).catch(() => null).then((v) => {
    if (v == null && _revertTipoHoy[chainKey] === entrada) delete _revertTipoHoy[chainKey];
    return v;
  });
  _revertTipoHoy[chainKey] = entrada;
  return entrada.p;
}
// Llamada RPC cruda (eth_getLogs / eth_blockNumber / eth_getBlockByNumber) probando
// la lista de endpoints. Misma resiliencia que rpcEthCall, sin el molde de eth_call.
async function rpcAny(rpcs, method, params) {
  const list = Array.isArray(rpcs) ? rpcs.filter(Boolean) : [rpcs].filter(Boolean);
  const body = JSON.stringify({ jsonrpc: "2.0", method, params, id: 1 });
  let lastErr;
  for (const rpc of list) {
    try {
      const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if (!res.ok) { lastErr = new Error(`RPC HTTP ${res.status}`); continue; }
      const json = await res.json();
      if (json.error) { lastErr = new Error(`RPC ${json.error.code}: ${json.error.message}`); continue; }
      return json.result;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("todos los RPC fallaron");
}
const EV_4626_DEPOSIT  = "0xdcbc1c05240f31ff3ad067ef1ee35ce4997762752e3a095284754544f4c709d7"; // Deposit(address,address,uint256,uint256)
const EV_4626_WITHDRAW = "0xfbde797d201c681b91056529119e0b02407c7bb96a4a2c75c01fc9667232c8db"; // Withdraw(address,address,address,uint256,uint256)

// Histórico de un lender: depositado/retirado (assets) + timestamp del primer depósito
// fetch con TIMEOUT (AbortController) + 1 reintento. Drop-in de fetch() para las
// llamadas a exploradores (Blockscout/Hyperscan): algunos días responden 20-30 s
// y, sin techo, una sola llamada bloqueaba TODO el análisis (van dentro de
// Promise.all). Al agotar los intentos LANZA → los callers ya tienen try/catch
// que degradan con gracia (idle sin esa chain, posición sin histórico, etc.).
// No es failover a otra fuente (eso requiere el proxy); es el escudo anti-cuelgue.
async function fetchWithTimeout(url, opts = {}, { timeoutMs = 15000, tries = 2, retryDelayMs = 300 } = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetch(url, { ...opts, signal: ctrl.signal });
    } catch (e) {
      lastErr = e;
      // Si fue TIMEOUT (AbortError) NO reintentamos: el host está lento y reintentar
      // solo duplica la espera (justo lo que pasa los días que Blockscout va mal).
      // Reintentamos SOLO ante error de red transitorio (Failed to fetch, etc.).
      if (e && e.name === "AbortError") break;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, retryDelayMs));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error("fetchWithTimeout: agotados los intentos");
}

// Enruta una llamada a explorer (Blockscout/Hyperscan) por el PROXY /evm cuando hay
// sesión (proxyToken): el Worker hace failover Blockscout→Etherscan V2 + caché KV →
// reanálisis instantáneos y sin cuelgues los días que Blockscout va lento. Si no hay
// proxy/sesión, o el proxy responde con error/cae, usa Blockscout DIRECTO (mismo
// comportamiento de antes, con su timeout). Detecta la chain por el prefijo de la URL
// (= blockscoutApi de esa chain), así no hay que cambiar firmas de funciones.
// chainId de Etherscan V2 SOLO para chains en su tier GRATIS (Base/BNB de pago).
const EVM_ETHERSCAN_CHAINID = { ethereum: 1, arbitrum: 42161, polygon: 137, hyperevm: 999 };

// Circuit breaker: chains SIN failover cuyo Blockscout ya falló (degradado) → saltar sus
// siguientes getLogs al instante. Las wallets se analizan en SERIE (mismo iframe), así que
// sin esto se acumularían 9s × N wallets en calls que degradan igual. chainKey → ts (ms).
const EXPLORER_GETLOGS_DOWN = {};

// ── HyperSync (Envío): fuente de eventos AL HEAD para chains cuyos exploradores van
// atrasados (HyperEVM: hyperscan ~13h crónico; incidente jul-2026: hyperscan Y
// Etherscan-999 congelados ~12 días a la vez). Traduce el getLogs estilo Blockscout
// (address + topic0..3 + fromBlock/toBlock) al POST /query de HyperSync, pagina con
// su cursor `next_block` (cada llamada barre millones de bloques) y normaliza la
// respuesta al shape {status,result:[...]} que ya consume fetchPositionHistory.
// El MISMO traductor vive en el Worker (secret compartido); aquí corre con el token
// PROPIO del usuario (Settings → cifrado E2E), sin pasar por el proxy.
const HYPERSYNC_NETS = { hyperevm: "https://999.hypersync.xyz" };

async function hypersyncGetLogs(chainKey, fullUrl) {
  const hs = HYPERSYNC_NETS[chainKey];
  const p = new URLSearchParams(fullUrl.slice(fullUrl.indexOf("?") + 1));
  const address = p.get("address");
  const topics = [];
  for (let i = 0; i <= 3; i++) { const t = p.get("topic" + i); topics.push(t ? [t] : []); }
  while (topics.length && !topics[topics.length - 1].length) topics.pop();
  const fromBlock = Math.max(0, parseInt(p.get("fromBlock") || "0", 10) || 0);
  const tb = p.get("toBlock");
  const toBlock = tb && tb !== "latest" ? parseInt(tb, 10) : null;
  const sel = { topics };
  if (address) sel.address = [address];
  const hex = (v) => {
    if (v == null) return "0x0";
    if (typeof v === "string") return v.startsWith("0x") ? v : "0x" + (parseInt(v, 10) || 0).toString(16);
    return "0x" + Number(v).toString(16);
  };
  const result = [];
  let from = fromBlock;
  for (let page = 0; page < 10; page++) {
    const body = {
      from_block: from,
      ...(toBlock != null ? { to_block: toBlock + 1 } : {}), // to_block de HyperSync es EXCLUSIVO
      logs: [sel],
      field_selection: {
        log: ["address", "data", "topic0", "topic1", "topic2", "topic3", "block_number", "transaction_hash", "log_index"],
        block: ["number", "timestamp"],
      },
    };
    const r = await fetchWithTimeout(hs + "/query", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${state.hypersyncKey}` }, body: JSON.stringify(body) }, { timeoutMs: 15000, tries: 1 });
    if (!r.ok) throw new Error(`HyperSync HTTP ${r.status}`);
    const j = await r.json();
    for (const batch of (j.data || [])) {
      const ts = new Map();
      for (const b of (batch.blocks || [])) ts.set(Number(b.number), hex(b.timestamp));
      for (const l of (batch.logs || [])) {
        result.push({
          address: l.address,
          topics: [l.topic0, l.topic1, l.topic2, l.topic3].filter((t) => t != null),
          data: l.data || "0x",
          blockNumber: hex(l.block_number),
          timeStamp: ts.get(Number(l.block_number)) || "0x0",
          transactionHash: l.transaction_hash,
          logIndex: hex(l.log_index),
        });
      }
    }
    const next = Number(j.next_block || 0);
    const tope = toBlock != null ? toBlock : Number(j.archive_height || 0);
    if (!next || next > tope || next <= from) break;
    from = next;
  }
  return { status: "1", message: "OK-hypersync", result };
}

async function explorerFetch(fullUrl) {
  // 0) HyperSync con token PROPIO (Settings): la fuente más fresca para estas chains.
  //    Si falla (token malo, cuota, caída), sigue el flujo normal (proxy → directo).
  if (state.hypersyncKey && /[?&]action=getLogs(&|$)/.test(fullUrl)) {
    for (const hk in HYPERSYNC_NETS) {
      const b = state.chains[hk] && state.chains[hk].blockscoutApi;
      if (b && fullUrl.startsWith(b)) {
        try {
          const shaped = await hypersyncGetLogs(hk, fullUrl);
          return new Response(JSON.stringify(shaped), { status: 200, headers: { "Content-Type": "application/json" } });
        } catch (e) { console.warn("[hypersync] caída a proxy/directo:", e && e.message); }
        break;
      }
    }
  }
  // 1) PROXY (sesión): caché + failover server-side con la key del owner.
  if (PROXY_BASE && proxyToken) {
    for (const k in state.chains) {
      const base = state.chains[k] && state.chains[k].blockscoutApi;
      if (base && fullUrl.startsWith(base)) {
        const proxyUrl = `${PROXY_BASE}/evm/${k}${fullUrl.slice(base.length)}`;
        // Chains SIN failover (no están en Etherscan-free, p.ej. Base): si su Blockscout
        // está degradado, ni el proxy ni el directo lo arreglan (el directo es el MISMO
        // Blockscout). Degradamos rápido y NO reintentamos en directo. Las chains con
        // failover (ETH/Arb/Polygon/HyperEVM) mantienen 25s + reintento Blockscout/Etherscan.
        const isLogs = /[?&]action=getLogs(&|$)/.test(fullUrl);
        const noFailover = !EVM_ETHERSCAN_CHAINID[k];
        // El Worker SÍ recupera los getLogs de Base/BNB (thirdweb Insight) → si está
        // configurado, el proxy responde en ~1-2s y nunca se llega al fail-fast. El
        // circuit breaker es la red de seguridad por si NO lo está: SOLO lo arman/consultan
        // los getLogs (un tokens lento de Base no debe tumbar sus getLogs, que sí tienen
        // failover). Timeout 9s en getLogs (margen para thirdweb), 7s en el resto.
        const down = noFailover && isLogs && EXPLORER_GETLOGS_DOWN[k] && Date.now() < EXPLORER_GETLOGS_DOWN[k];
        if (down) throw new Error(`explorer ${k} caído (circuit breaker)`);
        const tmo = down ? 3000 : (noFailover ? (isLogs ? 9000 : 7000) : 25000);
        try {
          const r = await fetchWithTimeout(proxyUrl, { headers: { ...proxyAuth(proxyUrl) } }, { timeoutMs: tmo, tries: 1 });
          if (r.ok) {
            // El almacén del proxy sirve su copia GUARDADA cuando no puede actualizarla y lo dice
            // ("OK-histcache-stale"); el 2026-11-01 una de 6 días contó 340 USDC depositados como
            // interés. En chains con failover se pregunta directo y manda lo directo solo si trae
            // AL MENOS lo mismo: un índice directo atrasado (hyperscan) no debe sustituir a la copia.
            if (isLogs && !noFailover) {
              try {
                const j = await r.clone().json();
                if (j && j.message === "OK-histcache-stale" && Array.isArray(j.result)) {
                  const d = await explorerDirect(fullUrl).catch(() => null);
                  const jd = d && d.ok ? await d.clone().json().catch(() => null) : null;
                  if (jd && Array.isArray(jd.result) && jd.result.length >= j.result.length) return d;
                }
              } catch (e) { /* cualquier rareza → la respuesta del proxy, como siempre */ }
            }
            return r;
          }
          // 401/5xx → al directo (solo chains con failover)
        } catch (e) { /* proxy caído/timeout */ }
        // Chain sin failover client-side: NO reintentar Blockscout directo (mismo explorador
        // degradado, otros ~15s). Solo los getLogs arman el breaker (los tokens no).
        if (noFailover) {
          if (isLogs) EXPLORER_GETLOGS_DOWN[k] = Date.now() + 90000;
          throw new Error(`explorer ${k} no disponible (sin failover)`);
        }
        break;
      }
    }
  }
  // 2) DIRECTO: Blockscout, y si falla y es getLogs → Etherscan V2 con la key PROPIA
  //    del user (R4). Es la ÚNICA vía de failover para el main PÚBLICO (sin proxy).
  return explorerDirect(fullUrl);
}

// Blockscout directo; si falla/!ok y es un getLogs, failover a Etherscan V2 con la
// key propia del user (CORS:* → vale client-side; mismo shape {result:[...]}). Solo
// chains free de Etherscan. Si no aplica, devuelve la respuesta de Blockscout (aunque
// sea !ok) o relanza su error → el caller degrada como siempre.
async function explorerDirect(fullUrl) {
  let bsResp = null, bsErr = null;
  try { bsResp = await fetchWithTimeout(fullUrl); if (bsResp.ok) return bsResp; } catch (e) { bsErr = e; }
  const etherKey = (state.etherscanKey || "").trim();
  if (etherKey && /[?&]action=getLogs(&|$)/.test(fullUrl)) {
    for (const k in state.chains) {
      const base = state.chains[k] && state.chains[k].blockscoutApi;
      if (base && fullUrl.startsWith(base) && EVM_ETHERSCAN_CHAINID[k]) {
        const p = new URLSearchParams(fullUrl.slice(fullUrl.indexOf("?") + 1));
        p.set("chainid", String(EVM_ETHERSCAN_CHAINID[k]));
        p.set("apikey", etherKey);
        try { const r2 = await fetchWithTimeout("https://api.etherscan.io/v2/api?" + p.toString()); if (r2.ok) return r2; } catch (e) {}
        break;
      }
    }
  }
  if (bsResp) return bsResp;       // Blockscout respondió !ok → que el caller lo maneje
  throw bsErr || new Error("explorer no disponible");
}

// Fallback del histórico de lending: tokentx (transferencias ERC-20 del OWNER, indexadas por
// ADDRESS). Es una ruta DISTINTA a getLogs-por-topics y a Alchemy: sobrevive cuando el filtro
// por topics miente o el tier gratis de Alchemy está estrangulado (429 en picos globales).
// El par owner↔vault identifica depósitos/retiros; assetAddr (si se conoce) afina el filtro.
async function lendingTokenTx(apiBase, owner, vault, dec, assetAddr) {
  const o = owner.toLowerCase(), v = vault.toLowerCase(), a = assetAddr ? assetAddr.toLowerCase() : null;
  const dep = [], wth = [];
  for (let page = 1; page <= 5; page++) {
    // El explorador también se rate-limita — y más DURANTE un análisis completo, que ya lo
    // usa en paralelo (idle/Aerodrome). Reintento con backoff por página: sin él, el fallback
    // nacía muerto justo cuando más falta hace.
    let list = null;
    for (let intento = 0; intento < 3 && list === null; intento++) {
      if (intento) await new Promise((res) => setTimeout(res, 2200 * intento + Math.floor(Math.random() * 500)));
      try {
        const r = await explorerFetch(`${apiBase}?module=account&action=tokentx&address=${owner}&page=${page}&offset=1000&sort=asc`);
        const j = await r.json();
        list = Array.isArray(j.result) ? j.result : null;
      } catch (e) { list = null; }
    }
    if (list === null) { if (page === 1) throw new Error("tokentx no disponible"); break; }
    for (const t of list) {
      if (a && String(t.contractAddress || "").toLowerCase() !== a) continue;
      const from = String(t.from || "").toLowerCase(), to = String(t.to || "").toLowerCase();
      const decT = Number(t.tokenDecimal != null ? t.tokenDecimal : dec) || dec;
      const rec = { amt: Number(t.value || 0) / 10 ** decT, ts: Number(t.timeStamp) || 0, hash: String(t.hash || "").toLowerCase() };
      if (from === o && to === v) dep.push(rec);
      else if (from === v && to === o) wth.push(rec);
    }
    if (list.length < 1000) break;
  }
  return { dep, wth };
}

// eth_getLogs de [desde, hasta] en el MENOR número de tramos que acepte el RPC. Medido el
// 2026-11-01: arb1.arbitrum.io traga 10M bloques de una vez (~29 días de Arbitrum) en ~120 ms;
// publicnode-Base, 50.000 (~28 h); publicnode-Arbitrum ya pide token y 1rpc solo deja 50.
// Prueba el tramo más grande y, si nadie lo acepta, baja de escalón. Si harían falta más de
// `maxTramos`, ni lo intenta: null = no se pudo cubrir (fallo ≠ vacío).
async function getLogsPorTramos(rpcs, filtro, desde, hasta, maxTramos = 30) {
  for (const paso of [10000000, 50000, 9000]) {
    if (Math.ceil((hasta - desde + 1) / paso) > maxTramos) return null;
    try {
      const out = [];
      for (let a = desde; a <= hasta; a += paso) {
        const b = Math.min(a + paso - 1, hasta);
        const r = await rpcAny(rpcs, "eth_getLogs", [{ ...filtro, fromBlock: "0x" + a.toString(16), toBlock: "0x" + b.toString(16) }]);
        if (!Array.isArray(r)) throw new Error("getLogs sin array");
        out.push(...r);
      }
      return out;
    } catch (e) { /* ningún RPC aceptó este tamaño de tramo → escalón menor */ }
  }
  return null;
}

// LA CADENA MANDA. Los índices (Alchemy, Blockscout) tardan minutos en ver una tx recién
// firmada. Justo después de "➕ Añadir liquidez" el VALOR ya sube (se lee on-chain) pero el
// histórico todavía no tiene el depósito → la diferencia se contaba como INTERÉS. Visto en
// vivo: 9,71 USDC depositados salían como ganancia (APR 12,9% en vez del 4,6% real).
// Lee por RPC —tiempo real, sin índice de por medio— los eventos del PROPIO vault: Deposit
// (owner = topic2) y Withdraw (owner = topic3), los mismos que da el índice. Es un contrato con
// pocos logs, así que una ventana ancha sale barata, y cada evento trae las PARTICIPACIONES, que
// es lo que deja comprobar si el histórico está entero (participacionesDelHistorico).
// Sin `desdeBloque`, las últimas ~9.000 (lo recién firmado); con él, desde ahí hasta el head.
// null = no se pudo (fallo ≠ vacío): el histórico se queda como estaba, nunca se inventa nada.
async function lendingTailChain(rpcs, owner, vault, dec, desdeBloque = null) {
  if (!rpcs) return null;
  const pad = (a) => "0x" + String(a).toLowerCase().replace("0x", "").padStart(64, "0");
  const word = (data, n) => BigInt("0x" + (String(data || "0x").slice(2 + n * 64, 2 + n * 64 + 64) || "0"));
  try {
    const head = parseInt(await rpcAny(rpcs, "eth_blockNumber", []), 16);
    if (!head) return null;
    const desde = desdeBloque != null ? Math.max(0, desdeBloque) : Math.max(0, head - 9000); // el tope de muchos RPC es 10.000
    const [entradas, salidas] = await Promise.all([
      getLogsPorTramos(rpcs, { address: vault, topics: [EV_4626_DEPOSIT, null, pad(owner)] }, desde, head),
      getLogsPorTramos(rpcs, { address: vault, topics: [EV_4626_WITHDRAW, null, null, pad(owner)] }, desde, head),
    ]);
    if (!entradas || !salidas) return null;
    const out = [], tsPorBloque = new Map();
    for (const [tipo, logs] of [["dep", entradas], ["wth", salidas]]) {
      for (const l of logs) {
        out.push({ type: tipo, amt: Number(word(l.data, 0)) / 10 ** dec, shares: word(l.data, 1).toString(), hash: String(l.transactionHash || "").toLowerCase(), bn: l.blockNumber, ts: 0 });
        tsPorBloque.set(l.blockNumber, 0);
      }
    }
    if (!out.length) return [];
    for (const bn of tsPorBloque.keys()) {
      try { const b = await rpcAny(rpcs, "eth_getBlockByNumber", [bn, false]); tsPorBloque.set(bn, parseInt(b.timestamp, 16) || 0); } catch (e) {}
    }
    for (const e of out) e.ts = tsPorBloque.get(e.bn) || Math.floor(Date.now() / 1000);
    return out;
  } catch (e) { return null; }
}

// Une el histórico indexado con lo que la cadena ya ve y el índice aún no. Dedup por hash
// de tx; para eventos viejos sin hash (LKG de versiones anteriores), por tipo+importe+hora.
function mergeLendingTail(data, tail) {
  if (!data || !tail || !tail.length) return data;
  const yaEsta = (t) => (data.events || []).some((e) => (e.hash && t.hash)
    ? e.hash === t.hash
    : (e.type === t.type && Math.abs(e.amt - t.amt) < 1e-6 && Math.abs((e.ts || 0) - t.ts) < 600));
  const nuevos = tail.filter((t) => !yaEsta(t));
  if (!nuevos.length) return data;
  const events = (data.events || []).concat(nuevos.map((t) => ({ ts: t.ts, type: t.type, amt: t.amt, hash: t.hash, shares: t.shares })));
  let d = 0, w = 0, firstTs = null;
  for (const e of events) {
    if (e.type === "dep") { d += e.amt; if (firstTs === null || e.ts < firstTs) firstTs = e.ts; } else w += e.amt;
  }
  return { deposited: d, withdrawn: w, firstTs: firstTs != null ? firstTs : data.firstTs, events, stale: data.stale, staleTs: data.staleTs, tailMerged: nuevos.length };
}

// Participaciones que el histórico dice que tienes: Σ acuñadas (Deposit) − Σ quemadas (Withdraw).
// En un vault ERC-4626 el interés sube el PRECIO de la participación, no su número → esto tiene
// que dar EXACTAMENTE el balanceOf del owner. Si no, al histórico le falta algo (o entraron
// participaciones por transferencia) y el "interés" saldría inventado.
// null = algún evento sin participaciones (Alchemy/tokentx/LKG antiguo): esta prueba no aplica.
function participacionesDelHistorico(events) {
  let s = 0n;
  for (const e of (events || [])) {
    if (e.shares == null) return null;
    s += e.type === "dep" ? BigInt(e.shares) : -BigInt(e.shares);
  }
  return s;
}

// Historial sin participaciones (Alchemy y tokentx dan transferencias de USDC; el LKG antiguo
// tampoco las guardaba): se sacan del RECIBO de cada tx, donde va el Deposit/Withdraw del vault.
// Una llamada por movimiento, por eso solo se usa con el histórico marcado viejo. Si algún
// recibo no está, devuelve los eventos tal cual (la prueba no aplica y decide la cola ancha).
async function completarParticipaciones(rpcs, vault, owner, events) {
  const v = String(vault).toLowerCase(), o = "0x" + String(owner).toLowerCase().replace("0x", "").padStart(64, "0");
  const out = [];
  for (const e of (events || [])) {
    if (e.shares != null) { out.push(e); continue; }
    if (!e.hash) return events;
    let r = null;
    try { r = await rpcAny(rpcs, "eth_getTransactionReceipt", [e.hash]); } catch (err) {}
    const [topic, pos] = e.type === "dep" ? [EV_4626_DEPOSIT, 2] : [EV_4626_WITHDRAW, 3];
    const l = r && (r.logs || []).find((x) => String(x.address).toLowerCase() === v && x.topics && x.topics[0] === topic && String(x.topics[pos] || "").toLowerCase() === o);
    if (!l || String(l.data || "").length < 130) return events;
    out.push({ ...e, shares: BigInt("0x" + l.data.slice(66, 130)).toString() });
  }
  return out;
}

// Bloque del movimiento MÁS RECIENTE que conoce el histórico: lo que haya después es lo que el
// índice puede no haber visto. Sin hash (LKG muy antiguo) → null.
async function bloqueDelUltimoMovimiento(rpcs, events) {
  const ult = (events || []).filter((e) => e.hash).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
  if (!ult) return null;
  try {
    const r = await rpcAny(rpcs, "eth_getTransactionReceipt", [ult.hash]);
    return r && r.blockNumber ? parseInt(r.blockNumber, 16) : null;
  } catch (e) { return null; }
}

// Histórico indexado + cola on-chain. `openNow` (shares > 0) fuerza la cola aunque el índice
// no vea todavía NINGÚN depósito — el caso del primer depósito en un vault nuevo.
// `sharesNow` (balanceOf del owner, BigInt) es el oráculo de que el histórico está ENTERO.
async function fetchLendingHistory(apiBase, vault, owner, dec, force = false, assetAddr = null, rpcs = null, openNow = false, sharesNow = null) {
  const data = await fetchLendingHistoryIdx(apiBase, vault, owner, dec, force, assetAddr);
  if (!rpcs || !assetAddr || !(openNow || (data && data.deposited > 0))) return data;
  let merged = mergeLendingTail(data, await lendingTailChain(rpcs, owner, vault, dec));
  // ¿Está ENTERO? Un índice viejo no avisa. El 2026-11-01 el proxy sirvió su copia de hacía 6
  // días (la cola de arriba solo mira ~37 min en Arbitrum) y 346,83 USDC depositados el 25 y el
  // 26-oct salieron como interés: $359 y APR 132% en vez de $12 y 4,4%. Dos pruebas:
  //  · exacta: las participaciones del histórico = las de la cadena (si los eventos las traen);
  //  · si no hay con qué contarlas y el histórico viene marcado viejo: una cola ANCHA desde su
  //    último movimiento hasta el head. Si cubre el hueco, lo que no esté ahí no ha pasado.
  // Sin demostrarlo → `incompleta`: el llamador deja el interés en "—" en vez de inventarlo.
  if (merged) {
    const cuadra = () => {
      const s = participacionesDelHistorico(merged.events);
      return (s == null || sharesNow == null) ? null : s === BigInt(sharesNow);
    };
    let entero = cuadra();
    // Viejo y sin participaciones con qué contar → sacarlas de los recibos (ver arriba).
    if (entero === null && merged.stale && sharesNow != null) {
      merged = { ...merged, events: await completarParticipaciones(rpcs, vault, owner, merged.events) };
      entero = cuadra();
    }
    if (entero === false || (entero === null && merged.stale)) {
      const desde = await bloqueDelUltimoMovimiento(rpcs, merged.events);
      const ancha = desde != null ? await lendingTailChain(rpcs, owner, vault, dec, desde) : null;
      if (ancha) merged = mergeLendingTail(merged, ancha);
      entero = cuadra();
      if (entero === null) entero = !!ancha; // sin participaciones con qué contar, la cola ancha es la prueba
      if (!entero) {
        merged = { ...merged, incompleta: true };
        console.warn(`[lending] histórico INCOMPLETO de ${shortAddr(vault)}: la cadena no cuadra con el índice → interés en "—" hasta que cuadre`);
      }
    }
    if (entero && merged.stale) merged = { ...merged, stale: false, staleTs: null }; // demostrado: ya no es viejo
  }
  if (merged && merged !== data && !merged.incompleta) {
    // El merge es la verdad: que lo hereden también el caché en memoria (TTL 10 min — era
    // justo el que servía el histórico viejo tras depositar) y el LKG persistido.
    _histCache.set(`${apiBase}:lend:${vault}:${owner.toLowerCase()}`, { data: merged, ts: Date.now() });
    if (!merged.stale) {
      try { store.setItem("lp:lendhist:" + vault.toLowerCase() + ":" + owner.toLowerCase(), JSON.stringify({ deposited: merged.deposited, withdrawn: merged.withdrawn, firstTs: merged.firstTs, events: merged.events, savedAt: Date.now() })); } catch (e) {}
    }
    const nuevos = (merged.events || []).length - ((data && data.events) || []).length;
    if (nuevos > 0) console.info(`[lending] ${nuevos} movimiento(s) que la cadena ve y el índice todavía no → sumados al histórico`);
  }
  return merged;
}

async function fetchLendingHistoryIdx(apiBase, vault, owner, dec, force = false, assetAddr = null) {
  const cacheKey = `${apiBase}:lend:${vault}:${owner.toLowerCase()}`;
  const cached = _histCache.get(cacheKey);
  if (!force && cached && (Date.now() - cached.ts) < HIST_CACHE_TTL) return cached.data;
  const isBaseLend = /base\.blockscout\.com/i.test(apiBase || "");
  // null = la fuente FALLÓ (≠ [] vacío real). La confusión fallo↔vacío era la raíz del
  // "depo —" recurrente en Base: un 429 de Alchemy acababa cacheado como historia vacía.
  let depList = null, wthList = null; // {amt, ts, hash, shares?}
  // El proxy (F-cache) sirve su copia GUARDADA cuando no puede actualizarla y lo dice en
  // `message`; para el cliente era idéntica a una fresca. Se marca vieja como el LKG.
  let rancio = false;
  if (isBaseLend) {
    // Alchemy getAssetTransfers (primario en Base): el USDC que el owner mandó al vault =
    // depósitos; vault→owner = retiros. Full-chain ~500ms cuando no está estrangulado.
    const toTs = (t) => Math.floor(new Date((t.metadata && t.metadata.blockTimestamp) || 0).getTime() / 1000) || 0;
    const dep = await alchemyTransfers("base", { fromAddress: owner, toAddress: vault, category: ["erc20"] });
    const wth = (dep && dep.length) ? await alchemyTransfers("base", { fromAddress: vault, toAddress: owner, category: ["erc20"] }) : (dep ? [] : null);
    if (dep) depList = dep.map((t) => ({ amt: t.value || 0, ts: toTs(t), hash: String(t.hash || "").toLowerCase() }));
    if (wth) wthList = wth.map((t) => ({ amt: t.value || 0, ts: toTs(t), hash: String(t.hash || "").toLowerCase() }));
  } else {
    // Otras chains: getLogs por Blockscout (Deposit owner=topic2 / Withdraw owner=topic3).
    const ownerTopic = "0x" + owner.toLowerCase().replace("0x", "").padStart(64, "0");
    const word = (data, n) => BigInt("0x" + data.slice(2 + n * 64, 2 + n * 64 + 64));
    const get = async (qs) => { // null = fallo (excepción o resultado no-array), [] = vacío real
      try {
        const r = await explorerFetch(`${apiBase}?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=${vault}&${qs}`);
        const j = await r.json();
        if (j && j.message === "OK-histcache-stale") rancio = true;
        return Array.isArray(j.result) ? j.result : null;
      } catch (e) { return null; }
    };
    // 2ª palabra del evento = participaciones acuñadas/quemadas (oráculo de histórico entero)
    const shares = (data) => { try { return word(data, 1).toString(); } catch (e) { return undefined; } };
    const dep = await get(`topic0=${EV_4626_DEPOSIT}&topic2=${ownerTopic}&topic0_2_opr=and`);
    const wth = (dep && dep.length) ? await get(`topic0=${EV_4626_WITHDRAW}&topic3=${ownerTopic}&topic0_3_opr=and`) : (dep ? [] : null);
    if (dep) depList = dep.map((l) => ({ amt: Number(word(l.data, 0)) / 10 ** dec, shares: shares(l.data), ts: parseInt(l.timeStamp, 16), hash: String(l.transactionHash || "").toLowerCase() }));
    if (wth) wthList = wth.map((l) => ({ amt: Number(word(l.data, 0)) / 10 ** dec, shares: shares(l.data), ts: parseInt(l.timeStamp, 16), hash: String(l.transactionHash || "").toLowerCase() }));
  }
  // Primario caído → fallback por OTRA ruta del explorer (tokentx por address).
  if (depList === null || wthList === null) {
    try {
      const bt = await lendingTokenTx(apiBase, owner, vault, dec, assetAddr);
      depList = bt.dep; wthList = bt.wth;
    } catch (e) { /* también caído → LKG abajo */ }
  }
  const lkgKey = "lp:lendhist:" + vault.toLowerCase() + ":" + owner.toLowerCase();
  if (depList === null || wthList === null) {
    // Todo caído → último histórico BUENO persistido. Los depósitos/retiros son append-only:
    // datos de ayer valen infinitamente más que una card en "—" (el valor vivo sigue siendo
    // de ahora; solo el coste base podría llegar ligeramente viejo, y se refresca solo).
    try {
      const lkg = JSON.parse(store.getItem(lkgKey) || "null");
      if (lkg && lkg.deposited > 0) {
        const data = { deposited: lkg.deposited, withdrawn: lkg.withdrawn, firstTs: lkg.firstTs, events: lkg.events || [], stale: true, staleTs: lkg.savedAt || null };
        _histCache.set(cacheKey, { data, ts: Date.now() }); // en memoria sí: evita martillear fuentes caídas
        return data;
      }
    } catch (e) {}
    return null; // fallo real sin LKG: NO cachear (el reintento del caller puede recuperarlo)
  }
  let d = 0, w = 0, firstTs = null;
  const events = [];
  for (const e of depList) { d += e.amt; if (firstTs === null || e.ts < firstTs) firstTs = e.ts; events.push({ ts: e.ts, type: "dep", amt: e.amt, hash: e.hash, shares: e.shares }); }
  for (const e of wthList) { w += e.amt; events.push({ ts: e.ts, type: "wth", amt: e.amt, hash: e.hash, shares: e.shares }); }
  const data = { deposited: d, withdrawn: w, firstTs, events };
  // Copia vieja del proxy: ni a la caché en memoria (que el siguiente análisis vuelva a
  // preguntar) ni al LKG (su savedAt de ahora la haría pasar por fresca).
  if (rancio) return { ...data, stale: true, staleTs: null };
  _histCache.set(cacheKey, { data, ts: Date.now() });
  if (events.length) { try { store.setItem(lkgKey, JSON.stringify({ deposited: d, withdrawn: w, firstTs, events, savedAt: Date.now() })); } catch (e) {} }
  return data;
}

// Serie del lending/curve por meses. Dos reconstrucciones:
//  · buildLendingTimelineSpread — reparte el interés TOTAL actual PROPORCIONAL al tiempo en cada
//    mes activo (puntos en cada evento + fin de mes + hoy). Estimación lineal, instantánea; la usa
//    Curve y es el fallback del lending. Arregla el bug de "amontonar el interés en el último
//    evento" (que hacía que un mes saliera y el siguiente desapareciera).
//  · buildLendingTimelineExact — para vaults ERC-4626 (Revert Lend): lee el valor REAL de la
//    posición en cada frontera de mes vía archive eth_call (convertToAssets(balanceOf@block)) →
//    interés real por mes. Cae a Spread si no hay archive (solo Base es gratis; arb/eth podan).
function _lendCums(sorted, tsSec) {
  let dep = 0, wth = 0;
  for (const e of sorted) if (e.ts <= tsSec) { if (e.type === "dep") dep += e.amt; else wth += e.amt; }
  return { dep, wth };
}
function _lendMonthEnds(firstTsSec, nowSec) {
  const res = [];
  const d = new Date(firstTsSec * 1000);
  let y = d.getUTCFullYear(), mo = d.getUTCMonth();
  const now = new Date(nowSec * 1000), ny = now.getUTCFullYear(), nmo = now.getUTCMonth();
  let guard = 0;
  while ((y < ny || (y === ny && mo < nmo)) && guard++ < 72) {
    res.push(Math.floor(Date.UTC(y, mo + 1, 1) / 1000) - 1); // último segundo del mes (y, mo)
    if (++mo > 11) { mo = 0; y++; }
  }
  return res;
}
const _lendBlockCache = new Map();
async function _lendBlockAt(chain, tsSec) {
  const key = chain + ":" + tsSec;
  if (_lendBlockCache.has(key)) return _lendBlockCache.get(key);
  let hex = null;
  try {
    const r = await fetch(`https://coins.llama.fi/block/${chain}/${tsSec}`);
    if (r.ok) { const j = await r.json(); if (j && typeof j.height === "number") hex = "0x" + j.height.toString(16); }
  } catch (e) { /* sin bloque → el caller cae a Spread */ }
  _lendBlockCache.set(key, hex);
  return hex;
}
const _lendValCache = new Map(); // chain:vault:owner:block -> valor en assets (histórico INMUTABLE → ahorra CU de Alchemy)
// RPCs con archive para leer estado histórico: Base = RPC oficial (archive gratis); arb/eth = Alchemy
// (los RPCs públicos de arb/eth podan el estado). Alchemy va con la key domain-allowlisted.
function _lendArchiveRpcs(chainKey, fallbackRpcs) {
  const alch = ALCHEMY_URL[chainKey];
  if (chainKey === "base") return ["https://mainnet.base.org", alch].filter(Boolean);
  return alch ? [alch] : (fallbackRpcs || []);
}
function buildLendingTimelineSpread(events, gainsUSD, nowSec) {
  if (!events || !events.length) return [];
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  const firstTs = sorted[0].ts;
  const span = Math.max(1, nowSec - firstTs);
  const byTs = new Map();
  const add = (tsSec, tsMs) => {
    const c = _lendCums(sorted, tsSec);
    const frac = Math.min(1, Math.max(0, (tsSec - firstTs) / span));
    byTs.set(tsMs, { ts: tsMs, depositedUSD: Math.max(0, c.dep - c.wth), withdrawnUSD: 0, feesUSD: (gainsUSD || 0) * frac });
  };
  for (const e of sorted) add(e.ts, Math.floor((e.ts * 1000) / 86400000) * 86400000);
  for (const endSec of _lendMonthEnds(firstTs, nowSec)) add(endSec, endSec * 1000);
  const todayMs = Math.floor((nowSec * 1000) / 86400000) * 86400000;
  const cNow = _lendCums(sorted, nowSec);
  byTs.set(todayMs, { ts: todayMs, depositedUSD: Math.max(0, cNow.dep - cNow.wth), withdrawnUSD: 0, feesUSD: gainsUSD || 0 });
  return [...byTs.values()].sort((a, b) => a.ts - b.ts);
}
async function buildLendingTimelineExact(chain, rpcs, vault, owner, dec, events, priceUSD, gainsUSD, nowSec) {
  if (!events || !events.length) return [];
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  const firstTs = sorted[0].ts;
  try {
    const ownerArg = encodeAddr32(owner);
    const ends = _lendMonthEnds(firstTs, nowSec);
    const isEnd = new Set(ends);
    const tsSet = new Set(ends);
    for (const e of sorted) if (e.ts < nowSec) tsSet.add(e.ts);
    const tsList = [...tsSet].sort((a, b) => a - b);
    if (tsList.length > 48) throw new Error("demasiadas fronteras"); // seguridad → Spread
    const archiveRpcs = _lendArchiveRpcs(chain, rpcs);
    const parts = await Promise.all(tsList.map(async (tsSec) => {
      const blk = await _lendBlockAt(chain, tsSec);
      if (!blk) throw new Error("sin bloque");
      const vkey = chain + ":" + vault + ":" + owner + ":" + blk;
      let valueAsset = _lendValCache.get(vkey);
      if (valueAsset === undefined) {
        const shares = decU(await rpcCallFallback(archiveRpcs, vault, "0x70a08231" + ownerArg, blk), 0);
        valueAsset = 0;
        if (shares > 0n) {
          const vHex = await rpcCallFallback(archiveRpcs, vault, SEL_CONVERT_TO_ASSETS + shares.toString(16).padStart(64, "0"), blk);
          valueAsset = Number(decU(vHex, 0)) / 10 ** dec;
        }
        _lendValCache.set(vkey, valueAsset);
      }
      const valueUSD = valueAsset * priceUSD;
      const c = _lendCums(sorted, tsSec);
      const tsMs = isEnd.has(tsSec) ? tsSec * 1000 : Math.floor((tsSec * 1000) / 86400000) * 86400000;
      return { ts: tsMs, depositedUSD: Math.max(0, (c.dep - c.wth) * priceUSD), withdrawnUSD: 0, feesUSD: Math.max(0, valueUSD + (c.wth - c.dep) * priceUSD) };
    }));
    const byTs = new Map();
    for (const p of parts) byTs.set(p.ts, p);
    const todayMs = Math.floor((nowSec * 1000) / 86400000) * 86400000;
    const cNow = _lendCums(sorted, nowSec);
    byTs.set(todayMs, { ts: todayMs, depositedUSD: Math.max(0, (cNow.dep - cNow.wth) * priceUSD), withdrawnUSD: 0, feesUSD: Math.max(0, gainsUSD || 0) });
    const outArr = [...byTs.values()].sort((a, b) => a.ts - b.ts);
    if (outArr.length < 2) throw new Error("insuficiente");
    return outArr;
  } catch (e) {
    return buildLendingTimelineSpread(events, gainsUSD, nowSec);
  }
}

// Devuelve posiciones de lending (una por red con saldo) para un owner
// ============================================================================
// Tokens "idle" — los que están en la wallet pero NO están dentro de posiciones LP.
// Blockscout v2 los devuelve listos con symbol/decimals y un exchange_rate (USD).
// Cuando exchange_rate falta, hacemos fallback batch a DefiLlama (gratis, sin key).
// ============================================================================
// Set de address (lowercase) de vaults Revert Lend, para excluirlos del listado
// de tokens idle: sus shares (rlBaseUSDC, rlEthUSDC, …) ya se cuentan como
// posición de tipo "lending" en el resumen DeFi, mostrarlos también en idle
// sería doble contar + el precio de share tokens vía DexScreener no es real
// (debería ser convertToAssets, que ya hace fetchRevertLending).
const _revertVaultsLower = new Set(
  Object.values(REVERT_LEND).map((v) => (v.vault || "").toLowerCase()).filter(Boolean)
);

// Stables "clave" para el fallback RPC del idle: Blockscout a veces NO indexa el
// saldo de un token aunque esté en cadena (visto: USDC recién puenteado a Base, su
// índice de tokens se lo salta indefinidamente — no es retraso). USDC nativa (Circle)
// por red + USDT0 de Arbitrum. El precio lo resuelve DefiLlama después.
// Token de RECOMPENSA por tipo de posición: es JUSTO lo que acabas de cobrar, o sea
// lo más recién llegado a la wallet — y por tanto lo peor indexado. Sin esto, el AERO
// reclamado no salía por ningún lado.
const TOKEN_RECOMPENSA = { AERO: { chain: "base", address: "0x940181a94a35a4569e4529a3cdfb74e38fd98631", symbol: "AERO", decimals: 18 } };

// 📌 REGLA (2026-11-25): todo token que la app ENTREGA con "Convertir" (el nativo
// envuelto, el BTC y el ETH en token de cada red) tiene que estar en esta lista. Lo que
// acabas de comprar es lo peor indexado: el usuario cambió USDC → WETH en Arbitrum y el
// WETH (0,19, ~$312) no salía en "Tokens en wallet" — no estaba en el índice del
// explorador, ni aquí, ni en ninguna posición suya. Con el token en la lista se lee por
// `balanceOf` y aparece aunque el índice vaya con retraso o no responda.
const IDLE_RPC_FALLBACK = {
  ethereum: [
    { address: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", symbol: "USDC", decimals: 6 },
    { address: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", symbol: "WETH", decimals: 18 },
    { address: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", symbol: "WBTC", decimals: 8 },
  ],
  arbitrum: [
    { address: "0xaf88d065e77c8cc2239327c5edb3a432268e5831", symbol: "USDC", decimals: 6 },
    { address: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9", symbol: "USD₮0", decimals: 6 },
    { address: "0x82af49447d8a07e3bd95bd0d56f35241523fbab1", symbol: "WETH", decimals: 18 },
    { address: "0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f", symbol: "WBTC", decimals: 8 },
  ],
  optimism: [
    { address: "0x0b2c639c533813f4aa9d7837caf62653d097ff85", symbol: "USDC", decimals: 6 },
    { address: "0x4200000000000000000000000000000000000006", symbol: "WETH", decimals: 18 },
    { address: "0x68f180fcce6836688e9084f035309e29bf0a2095", symbol: "WBTC", decimals: 8 },
  ],
  polygon:  [
    { address: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359", symbol: "USDC", decimals: 6 },
    { address: "0x1bfd67037b42cf73acf2047067bd4f2c47d9bfd6", symbol: "WBTC", decimals: 8 },
    { address: "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619", symbol: "WETH", decimals: 18 },
  ],
  // Base: USDC + AERO. El AERO entra porque es lo que COBRAS de las pools stakeadas en
  // Aerodrome y el índice de Blockscout tarda en listarlo. Visto en vivo (2026-08-23):
  // 0,2621 AERO recién reclamados, ausentes del índice —que sí listaba 21 tokens de
  // airdrop— mientras el RPC los devolvía sin problema.
  base:     [
    { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", symbol: "USDC", decimals: 6 },
    { address: "0x940181a94a35a4569e4529a3cdfb74e38fd98631", symbol: "AERO", decimals: 18 },
    { address: "0xfde4c96c8593536e31f229ea8f37b2ada2699bb2", symbol: "USDT", decimals: 6 },
    { address: "0x4200000000000000000000000000000000000006", symbol: "WETH", decimals: 18 },
    { address: "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf", symbol: "cbBTC", decimals: 8 },
  ],
  // HyperEVM: hyperscan se cae con frecuencia y sin él la wallet aparecía SIN idle
  // (visto en vivo: ~$9,6 invisibles). Estos 5 son los tokens del ecosistema que el
  // usuario usa en sus pools → se leen por balanceOf y salen aunque el explorer falle.
  // Direcciones verificadas on-chain leyendo token0()/token1() de las pools.
  hyperevm: [
    { address: "0xb88339cb7199b77e23db6e890353e22632ba630f", symbol: "USDC", decimals: 6 },
    { address: "0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb", symbol: "USD₮0", decimals: 6 },
    { address: "0x5555555555555555555555555555555555555555", symbol: "WHYPE", decimals: 18 },
    { address: "0xbe6727b535545c67d5caa73dea54865b92cf7907", symbol: "UETH", decimals: 18 },
    { address: "0x9fdbda0a5e284c32744d2f17ee5c74b284993463", symbol: "UBTC", decimals: 8 },
  ],
};
// SEGUNDA PASADA del saldo idle, con las posiciones YA cargadas.
//
// Por qué hace falta: el idle y las posiciones se analizan EN PARALELO (v349), así que
// cuando `fetchIdleTokensEVM` hace su rescate por `balanceOf`, `state.positions` está
// todavía vacío — el rescate "por tus posiciones" y el memo que lo alimenta nunca
// llegaban a funcionar (verificado en vivo: 0 claves `idletok` guardadas).
//
// Y es justo el caso de después de RETIRAR de un pool: el token acaba de llegar a la
// wallet, el índice del explorer aún no lo tiene, y encima la posición puede haberse
// cerrado. Caso real (2026-08-25): 0,0548 WETH retirados de WETH/USDC en Arbitrum,
// invisibles en la app aunque el explorer sí los listaba ya.
//
// Hace dos cosas: escribe el memo `idletok` (para los análisis siguientes y para cuando
// la posición desaparezca) y rescata AHORA lo que falte, usando el precio que la propia
// posición ya trae — sin pedir precios otra vez.
async function rescatarTokensDePosicionesEVM(address) {
  const porChain = new Map();
  const anota = (chainKey, addr, symbol, decimals, priceUSD) => {
    const a = String(addr || "").toLowerCase();
    if (!chainKey || !/^0x[0-9a-f]{40}$/.test(a)) return;
    if (!porChain.has(chainKey)) porChain.set(chainKey, new Map());
    const m = porChain.get(chainKey);
    const prev = m.get(a);
    if (prev && prev.priceUSD != null) return;
    m.set(a, { address: a, symbol: symbol || "?", decimals: Number(decimals) || 18, priceUSD: priceUSD != null ? priceUSD : null });
  };
  for (const p of (state.positions || [])) {
    if (!p.chainKey) continue;
    for (const t of [p.token0, p.token1]) if (t && t.id) anota(p.chainKey, t.id, t.symbol, t.decimals, t.priceUSD);
    const rec = TOKEN_RECOMPENSA[p.rewardKind];
    if (rec) anota(rec.chain, rec.address, rec.symbol, rec.decimals, null);
  }
  if (!porChain.size) return;
  const own = String(address).toLowerCase();
  for (const [chainKey, m] of porChain) immSet("idletok", `${chainKey}:${own}`, [...m.values()]);

  const yaEsta = new Set((state.idleTokens || []).map((t) => `${t.chain}:${String(t.address || "").toLowerCase()}`));
  const nuevos = [];
  await Promise.all([...porChain].map(async ([chainKey, m]) => {
    const c = state.chains[chainKey];
    if (!c || !(c.rpcUrls || c.rpcUrl)) return;
    await mapLimit([...m.values()], 6, async (t) => {
      if (yaEsta.has(`${chainKey}:${t.address}`) || _revertVaultsLower.has(t.address) || _curveTokensLower.has(t.address)) return;
      let raw = 0n;
      try {
        const hex = await rpcEthCall(c.rpcUrls || c.rpcUrl, t.address, SEL_BALANCE_OF + encodeAddr32(address));
        if (hex && hex !== "0x") raw = BigInt(hex);
      } catch (e) { return; } // RPC caído → sin invento
      if (raw <= 0n) return;
      const balance = bigIntToDecimal(raw, t.decimals);
      // SIN precio aquí: el de la posición NO es precio de mercado. Se probó y salía
      // WETH a $1.911 con ETH a $2.469 — el mismo activo con un 22% de diferencia, que
      // es justo lo que cantó el usuario al ver "-16% vs entrada" en WETH y "+8%" en
      // ETH. El precio se pide abajo a DefiLlama, la misma fuente que el resto del idle.
      nuevos.push({
        chain: chainKey, symbol: t.symbol, name: t.symbol, address: t.address, decimals: t.decimals,
        balance, priceUSD: null, valueUSD: null, logo: null,
      });
    });
  }));
  if (nuevos.length) {
    // Precio por la MISMA vía que el resto del idle (DefiLlama por dirección). Si no
    // lo tiene, se queda sin precio: mejor "sin precio" que un número inventado.
    try {
      const claves = nuevos.map((t) => `${DEFILLAMA_CHAIN_PREFIX[t.chain] || t.chain}:${t.address}`);
      const r = await fetch(`https://coins.llama.fi/prices/current/${claves.join(",")}`);
      if (r.ok) {
        const coins = (await r.json()).coins || {};
        nuevos.forEach((t, i) => {
          const px = coins[claves[i]] && coins[claves[i]].price;
          if (px > 0) { t.priceUSD = px; t.valueUSD = t.balance * px; }
        });
      }
    } catch (e) { /* sin precio: la ficha lo dirá */ }
    state.idleTokens = (state.idleTokens || []).concat(nuevos);
    console.info(`[idle] ${nuevos.length} token(s) de tus posiciones rescatados por balanceOf: ${nuevos.map((t) => t.symbol).join(", ")}`);
  }
  // IDEMPOTENTE: la función escribe en un estado COMPARTIDO, así que no puede
  // depender de correr una sola vez. Se vieron UETH/UBTC/USD₮0 duplicados en P4 tras
  // v377 (mismo saldo dos veces, sumando doble en el total). Se deduplica siempre por
  // red+dirección+nativo, quedándose con la entrada más completa (la que trae nombre
  // o logo del explorer manda sobre la rescatada a pelo).
  if ((state.idleTokens || []).length) {
    const porClave = new Map();
    for (const t of state.idleTokens) {
      const k = `${t.chain}|${String(t.address || "").toLowerCase()}|${t.native ? "n" : "t"}`;
      const prev = porClave.get(k);
      if (!prev) { porClave.set(k, t); continue; }
      const mejor = (x) => (x.logo ? 2 : 0) + (x.name && x.name !== x.symbol ? 1 : 0) + (x.priceUSD != null ? 1 : 0);
      if (mejor(t) > mejor(prev)) porClave.set(k, t);
    }
    if (porClave.size !== state.idleTokens.length) {
      console.info(`[idle] ${state.idleTokens.length - porClave.size} duplicado(s) fuera`);
      state.idleTokens = [...porClave.values()];
    }
    quitarValorEstafas(state.idleTokens); // también los rescatados en esta pasada
    state.idleTokens.sort((a, b) => (b.valueUSD || 0) - (a.valueUSD || 0));
  }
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

async function fetchIdleTokensEVM(chainKey, address) {
  const c = state.chains[chainKey];
  if (!c || !c.blockscoutApi) return []; // chain sin soporte (p. ej. BNB / Optimism)
  if (c._noIdleSupport) return [];        // ya falló antes (CORS / red) → no reintentamos

  // 1) Balance nativo (ETH, HYPE, MATIC…). Preferimos el RPC en VIVO (eth_getBalance):
  // el `coin_balance` del explorer va con retraso. Lo sacamos PRIMERO para evitar pedir
  // /v2/addresses/{addr} al explorer salvo que el RPC falle — esa call es lenta si el
  // explorer está degradado (Base) y era redundante con el RPC. Read-only.
  let nativeRaw = null;
  if (c.nativeSymbol) {
    try { const hex = await rpcGetBalance(c.rpcUrls || c.rpcUrl, address); if (hex) nativeRaw = BigInt(hex); }
    catch (e) { /* RPC caído → pediremos el coin_balance del explorer como fallback */ }
  }

  // 2) Tokens ERC-20 (requerido). El addr-info del explorer SOLO se pide si el RPC
  // nativo falló (fallback del coin_balance) → en el caso normal ahorramos esa llamada.
  const urlTokens = `${c.blockscoutApi}/v2/addresses/${address}/tokens?type=ERC-20`;
  const needAddr  = !!(c.nativeSymbol && nativeRaw == null);
  let items = [];
  try {
    const reqs = [explorerFetch(urlTokens)];
    if (needAddr) reqs.push(explorerFetch(`${c.blockscoutApi}/v2/addresses/${address}`));
    const res = await Promise.all(reqs);
    if (res[0].ok) items = (await res[0].json()).items || [];
    if (needAddr && res[1] && res[1].ok) {
      try { const ai = await res[1].json(); if (ai && ai.coin_balance) nativeRaw = BigInt(ai.coin_balance); } catch (e) {}
    }
  } catch (e) {
    // FALLO ≠ VACÍO. Antes esto devolvía [] y marcaba la chain como "sin idle" para
    // TODA la sesión → con hyperscan caído, la wallet de HyperEVM aparecía sin un solo
    // token idle aunque el RPC respondía perfectamente (visto en vivo: WHYPE 0,0518
    // desaparecido). Ahora seguimos SIN los items del explorer: el nativo ya está leído
    // por RPC y abajo se rescatan por `balanceOf` los tokens conocidos de la chain
    // (IDLE_RPC_FALLBACK) y los de tus propias posiciones. Nada de marcas permanentes.
    console.warn(`[idle] explorer de ${chainKey} no responde → solo RPC (nativo + tokens conocidos)`);
    items = [];
  }

  // Procesar y filtrar tokens sin balance
  const tokens = [];
  const missingPrice = [];
  // Balance nativo (de RPC, o del coin_balance del explorer como fallback).
  if (c.nativeSymbol && nativeRaw != null) {
    try {
      if (nativeRaw > 0n) {
        const balance = bigIntToDecimal(nativeRaw, 18); // todos los nativos EVM usan 18 decimales
        const obj = {
          chain: chainKey,
          symbol: c.nativeSymbol,
          name: c.nativeName || c.nativeSymbol,
          address: "0x0000000000000000000000000000000000000000", // placeholder convencional
          decimals: 18,
          balance, priceUSD: null, valueUSD: null,
          logo: null, native: true,
          // marca interna para resolver precio via DefiLlama coingecko slug:
          _coingeckoSlug: c.nativeCoingecko || null,
        };
        tokens.push(obj);
        if (obj._coingeckoSlug) missingPrice.push(obj);
      }
    } catch (e) { /* parseInt falló → ignorar nativo */ }
  }
  // 2) Tokens ERC-20
  // Nota: Blockscout v2 devuelve la dirección del contrato en `token.address` en
  // unas instancias (eth.blockscout.com, base.blockscout.com…) y en `address_hash`
  // en otras (Hyperscan / hyperevm). Probamos los dos.
  for (const it of items) {
    const t = it.token || {};
    const raw = it.value != null ? BigInt(it.value) : 0n;
    const dec = Number(t.decimals || 0);
    if (raw === 0n) continue;
    const tokenAddr = (t.address || t.address_hash || "").toLowerCase();
    // Saltar shares de Revert Lend (rlBaseUSDC, rlEthUSDC…) — ya se contabilizan
    // como posición lending. Mostrarlos aquí duplica el valor y con precio
    // incorrecto (DexScreener da el precio de share, no el USDC subyacente).
    if (tokenAddr && (_revertVaultsLower.has(tokenAddr) || _curveTokensLower.has(tokenAddr))) continue;
    const balance = bigIntToDecimal(raw, dec);
    let priceUSD = null;
    if (t.exchange_rate != null && t.exchange_rate !== "") {
      const p = Number(t.exchange_rate);
      if (isFinite(p) && p > 0) priceUSD = p;
    }
    const valueUSD = priceUSD != null ? balance * priceUSD : null;
    const obj = {
      chain: chainKey, symbol: t.symbol || "?", name: t.name || "",
      address: tokenAddr, decimals: dec,
      balance, priceUSD, valueUSD, logo: t.icon_url || null,
    };
    tokens.push(obj);
    // TODOS los ERC-20 pasan por DefiLlama, no solo los que llegan sin precio. El
    // `exchange_rate` del explorer NO es fiable: Blockscout-Arbitrum daba WETH a
    // $1.911,21 con ETH a $2.470 — el MISMO activo con un 22% de diferencia (lo cazó
    // el usuario al ver "−16% vs entrada" en WETH y "+8%" en ETH, 2026-08-25). Su
    // precio queda solo como respaldo si DefiLlama no conoce el token.
    if (obj.address) missingPrice.push(obj);
  }

  // Fallback RPC para stables clave: Blockscout a veces NO indexa el saldo de un token
  // aunque esté en cadena (USDC recién puenteado a Base → su índice se lo salta, no es
  // retraso). Leemos balanceOf por RPC de la lista corta y añadimos lo que falte.
  // Se suman los tokens de TUS PROPIAS POSICIONES en esa chain: son los que de verdad
  // te importan (los de tus pools) y así siguen apareciendo aunque el explorer esté
  // caído — el caso de HyperEVM con hyperscan fuera de servicio.
  try {
    const dePosiciones = [];
    const vistos = new Set();
    const anota = (a, symbol, decimals) => {
      const k = String(a || "").toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(k) || vistos.has(k)) return;
      vistos.add(k);
      dePosiciones.push({ address: k, symbol: symbol || "?", decimals: Number(decimals) || 18 });
    };
    for (const p of (state.positions || [])) {
      if (p.chainKey !== chainKey) continue;
      for (const t of [p.token0, p.token1]) if (t && t.id) anota(t.id, t.symbol, t.decimals);
      const rec = TOKEN_RECOMPENSA[p.rewardKind];
      if (rec && rec.chain === chainKey) anota(rec.address, rec.symbol, rec.decimals);
    }
    // MEMORIA de los tokens que han pasado por las posiciones de ESTA wallet. Hace
    // falta por dos motivos, y los dos se dieron a la vez al retirar del pool de
    // Aerodrome (2026-08-24): (a) al retirar, la posición se CIERRA y sus tokens
    // dejan de estar en state.positions justo cuando acaban de llegar a la wallet;
    // (b) el idle y las posiciones se analizan EN PARALELO desde v349, así que
    // state.positions puede estar vacío todavía. Con la memoria, el rescate por
    // balanceOf sigue mirando esos tokens para siempre. Se guarda solo la identidad
    // (dirección/símbolo/decimales), nunca saldos.
    const memoKey = `${chainKey}:${String(address).toLowerCase()}`;
    const recordados = immGet("idletok", memoKey) || [];
    for (const t of recordados) anota(t.address, t.symbol, t.decimals);
    if (dePosiciones.length && dePosiciones.length !== recordados.length) immSet("idletok", memoKey, dePosiciones);
    const keyToks = (IDLE_RPC_FALLBACK[chainKey] || []).concat(dePosiciones);
    if (keyToks.length) {
      const have = new Set(tokens.map((t) => t.address));
      await Promise.all(keyToks.map(async (kt) => {
        const a = kt.address.toLowerCase();
        if (have.has(a) || _revertVaultsLower.has(a) || _curveTokensLower.has(a)) return;
        let raw = 0n;
        try { const hex = await rpcEthCall(c.rpcUrls || c.rpcUrl, a, SEL_BALANCE_OF + encodeAddr32(address)); if (hex && hex !== "0x") raw = BigInt(hex); } catch (e) { return; }
        if (raw <= 0n) return;
        const obj = { chain: chainKey, symbol: kt.symbol, name: kt.symbol, address: a, decimals: kt.decimals, balance: bigIntToDecimal(raw, kt.decimals), priceUSD: null, valueUSD: null, logo: null };
        tokens.push(obj); missingPrice.push(obj);
      }));
    }
  } catch (e) { /* best-effort */ }

  // ── El índice de tokens del explorer MIENTE (en TODAS las chains, no solo una):
  //   · HyperEVM/Hyperscan: USDC 120.92 indexado vs 88.31 on-chain; USD₮0 0.32 vs 0.73
  //     — falla en AMBOS sentidos y sin transferencias de por medio (no es retraso).
  //   · Arbitrum/Blockscout (2026-07-31, cazado en vivo): tras convertir UNI/AAVE/LINK
  //     a USDC, su índice seguía sirviendo los saldos VIEJOS (UNI 0.2858…) mientras
  //     balanceOf devolvía 0 → el usuario veía tokens que ya no tenía.
  // El `balanceOf` por RPC es la verdad → re-leemos y CORREGIMOS el saldo de cada
  // ERC-20 (el fallback de arriba solo AÑADE los que faltan; esto arregla los que
  // vienen con un valor equivocado). Read-only; concurrencia acotada para no
  // castigar los RPC públicos cuando la wallet tiene muchos tokens.
  if (tokens.length && (c.rpcUrls || c.rpcUrl)) {
    await mapLimit(tokens, 6, async (t) => {
      if (t.native || !t.address || t.address === "0x0000000000000000000000000000000000000000") return;
      let hex;
      try { hex = await rpcEthCall(c.rpcUrls || c.rpcUrl, t.address, SEL_BALANCE_OF + encodeAddr32(address)); }
      catch (e) { return; } // RPC falló → conservamos el valor del índice (mejor algo que nada)
      if (hex == null || hex === "0x") return;
      let raw; try { raw = BigInt(hex); } catch (e) { return; }
      t.balance = bigIntToDecimal(raw, t.decimals);
      if (t.priceUSD != null) t.valueUSD = t.balance * t.priceUSD; // sin precio aún → lo fija el fallback de precios con el balance YA corregido
      t._rpcZero = raw === 0n;
    });
    // balanceOf == 0 (y la llamada tuvo éxito) → el índice lo mostraba obsoleto: fuera.
    for (let i = tokens.length - 1; i >= 0; i--) if (tokens[i]._rpcZero) tokens.splice(i, 1);
    for (const t of tokens) delete t._rpcZero;
  }

  // Fallback de precios via DefiLlama (1 petición batch para todos los faltantes).
  // Acepta tanto `chain:address` (ERC-20) como `coingecko:slug` (nativo).
  if (missingPrice.length) {
    try {
      const coinKeys = missingPrice.map((t) =>
        t._coingeckoSlug ? `coingecko:${t._coingeckoSlug}` : `${c.llamaChain}:${t.address}`
      ).filter(Boolean);
      if (coinKeys.length) {
        const r = await fetch(`https://coins.llama.fi/prices/current/${coinKeys.join(",")}`);
        if (r.ok) {
          const data = await r.json();
          const prices = data.coins || {};
          for (const t of missingPrice) {
            const key = t._coingeckoSlug ? `coingecko:${t._coingeckoSlug}` : `${c.llamaChain}:${t.address}`;
            const p = prices[key]?.price;
            if (typeof p === "number" && p > 0) {
              t.priceUSD = p;
              t.valueUSD = t.balance * p;
            }
          }
        }
      }
    } catch (e) { console.warn("DefiLlama prices:", e); }
  }

  // 2º fallback: DexScreener para los ERC-20 que DefiLlama no indexa todavía
  // (típico de tokens nuevos de HyperEVM como UBTC, UETH, USDT0…). DexScreener
  // tiene precios de cualquier token con pool DEX listado, gratis y sin key.
  // Endpoint batch: /tokens/v1/{chain}/{addr1,addr2,...}
  const stillMissing = tokens.filter((t) =>
    t.priceUSD == null && !t.native && t.address && t.address !== "0x0000000000000000000000000000000000000000"
  );
  if (stillMissing.length && c.dexscreenerChain) {
    try {
      const addrs = stillMissing.map((t) => t.address).join(",");
      const r = await fetch(`https://api.dexscreener.com/tokens/v1/${c.dexscreenerChain}/${addrs}`);
      if (r.ok) {
        const pairs = await r.json();
        // Cada par tiene baseToken.address y priceUsd. Si un token aparece en varios pares,
        // nos quedamos con el de más liquidez USD.
        const bestByAddr = new Map();
        for (const pair of (Array.isArray(pairs) ? pairs : [])) {
          const addr = pair?.baseToken?.address?.toLowerCase();
          const p = Number(pair?.priceUsd);
          const liq = Number(pair?.liquidity?.usd || 0);
          if (!addr || !isFinite(p) || p <= 0) continue;
          const cur = bestByAddr.get(addr);
          if (!cur || liq > cur.liq) bestByAddr.set(addr, { price: p, liq });
        }
        for (const t of stillMissing) {
          const v = bestByAddr.get(t.address.toLowerCase());
          if (v) { t.priceUSD = v.price; t.valueUSD = t.balance * v.price; }
        }
      }
    } catch (e) { console.warn("DexScreener prices:", e); }
  }

  // Limpiar marcas internas antes de devolver
  for (const t of tokens) delete t._coingeckoSlug;
  return tokens.sort((a, b) => (b.valueUSD || 0) - (a.valueUSD || 0));
}

async function fetchRevertLending(owner) {
  const now = Math.floor(Date.now() / 1000);
  const results = await Promise.all(Object.entries(REVERT_LEND).map(async ([chainKey, c]) => {
    try {
      const sharesHex = await rpcCallFallback(c.rpcs, c.vault, "0x70a08231" + encodeAddr32(owner));
      const shares = decU(sharesHex, 0);
      const open = shares > 0n;
      const assetAddr = decAddr(await rpcCallFallback(c.rpcs, c.vault, SEL_ASSET), 0);
      const dec = Number(decU(await rpcCallFallback(c.rpcs, assetAddr, "0x313ce567"), 0));
      const symbol = decABIString(await rpcCallFallback(c.rpcs, assetAddr, "0x95d89b41")) || "?";
      const priceUSD = /usd/i.test(symbol) ? 1 : 1; // USDC/stable ≈ $1 (mejor esfuerzo)
      const currentValueUSD = open
        ? (Number(decU(await rpcCallFallback(c.rpcs, c.vault, SEL_CONVERT_TO_ASSETS + shares.toString(16).padStart(64, "0")), 0)) / 10 ** dec) * priceUSD
        : 0;

      // Histórico SIEMPRE (depósitos/retiros del owner): detecta también posiciones
      // CERRADAS (shares=0 pero depositó+retiró en el pasado) para reconstruir el interés
      // realizado y NO perderlo del total. fetchLendingHistory salta el getLogs de Withdraw
      // si nunca depositó → barato en vaults nunca tocados.
      let h = null;
      if (c.explorerApi) {
        try { h = await fetchLendingHistory(c.explorerApi, c.vault, owner, dec, false, assetAddr, c.rpcs, open, shares); } catch (e) {}
        // Una posición ABIERTA (shares>0) SIEMPRE tiene un Deposit en su histórico. Si vino
        // null/vacío es que TODAS las fuentes fallaron a la vez (Alchemy 429 + tokentx caído
        // y sin LKG persistido — raro tras el fix por capas). ANTES: 3 reintentos BLOQUEANTES
        // de 2,5s + cascada completa cada uno → hasta 41s de pared medidos en tormenta de 429.
        // AHORA: UN reintento inline acotado; el resto pasa a SEGUNDO PLANO (solo navegador):
        // si un reintento tardío gana, parchea la posición en state.positions y repinta.
        // En Portfolio la card sale ya con interés "—" y se completa en el siguiente
        // análisis/auto-refresh (el LKG persistido cubre la mayoría de tormentas); el
        // Vigía headless la ve "—" un ciclo como mucho. La corrección no se pierde:
        // solo deja de RETENER el análisis entero.
        // Lo mismo si el histórico vino INCOMPLETO (las participaciones no cuadran con la cadena).
        if ((open && !(h && h.deposited > 0)) || (h && h.incompleta)) {
          await new Promise((res) => setTimeout(res, 1500));
          try { h = await fetchLendingHistory(c.explorerApi, c.vault, owner, dec, true, assetAddr, c.rpcs, open, shares); } catch (e) {}
        }
        if (HAS_DOM && open && (!(h && h.deposited > 0) || h.incompleta)) {
          const vaultLc = c.vault.toLowerCase();
          (async () => {
            for (let r = 0; r < 2; r++) {
              await new Promise((res) => setTimeout(res, 5000 * (r + 1)));
              let h2 = null;
              try { h2 = await fetchLendingHistory(c.explorerApi, c.vault, owner, dec, true, assetAddr, c.rpcs, open, shares); } catch (e) {}
              if (!(h2 && h2.deposited > 0) || h2.incompleta) continue;
              const p = (state.positions || []).find((x) => x._lending && x.vault && x.vault.toLowerCase() === vaultLc && String(x.owner).toLowerCase() === owner.toLowerCase());
              if (!p || p.depositedUSD != null) break; // ya no está en pantalla o ya se completó
              const nowBg = Math.floor(Date.now() / 1000);
              p.depositedUSD = (h2.deposited - h2.withdrawn) * priceUSD;
              p.gainsUSD = p.currentValueUSD - p.depositedUSD;
              p.openedAt = h2.firstTs || p.openedAt;
              p.ageDays = h2.firstTs ? Math.max((nowBg - h2.firstTs) / 86400, 1 / 24) : p.ageDays;
              const _ap = aprLending(p.gainsUSD, p.depositedUSD, p.ageDays, h2.events, nowBg, priceUSD);
              p.apr = _ap.apr; p.aprBaseUSD = _ap.base;
              p.feesUSD = p.gainsUSD || 0;
              p.pnlUSD = p.gainsUSD == null ? 0 : p.gainsUSD;
              p.hodlUSD = p.depositedUSD || p.currentValueUSD;
              p._lendEvents = h2.events || null;
              p._histIncompleta = false;
              try { p.timelineSeries = await buildLendingTimelineExact(chainKey, c.rpcs, c.vault, owner, dec, h2.events, priceUSD, p.gainsUSD, nowBg); } catch (e) {}
              try { renderAll(); } catch (e) {}
              break;
            }
          })();
        }
      }
      const everDeposited = !!(h && h.deposited > 0);
      // Histórico que no cuadra con la cadena: el interés saldría inventado (un depósito que el
      // índice aún no ve cuenta como ganancia). Se deja en "—" y fuera de los totales.
      const incompleta = !!(h && h.incompleta);

      // Cerrada solo si depositó Y retiró (shares=0 sin retiro = shares transferidas a otra
      // wallet, no un cierre → no se puede computar interés realizado → omitir).
      if (!open && !(everDeposited && h.withdrawn > 0)) return null;

      let depositedUSD = null, gainsUSD = null, openedAt = null, ageDays = null, apr = null, timelineSeries = null, aprBaseUSD = null;
      const closed = !open;
      // Lo que paga el vault hoy: solo para pintar la ficha (en el Vigía sin pantalla no se lee),
      // en paralelo con el resto y sin poder tumbar ni retener la posición.
      const tipoHoyP = HAS_DOM ? revertTipoHoy(chainKey, c) : Promise.resolve(null);
      // Si el histórico vino VACÍO en una ABIERTA (Blockscout degradado), dejamos interés
      // null → card "—" y el total no se infla (guard de inflación). En CERRADA siempre hay
      // histórico (lo exige el guard de arriba). INCOMPLETO cuenta igual que vacío.
      if (everDeposited && !incompleta) {
        if (open) {
          depositedUSD = (h.deposited - h.withdrawn) * priceUSD;   // depositado neto
          gainsUSD = currentValueUSD - depositedUSD;               // interés NO realizado
        } else {
          depositedUSD = h.deposited * priceUSD;                   // total depositado
          gainsUSD = (h.withdrawn - h.deposited) * priceUSD;       // interés REALIZADO (retirado − depositado)
        }
        openedAt = h.firstTs;
        ageDays = openedAt ? Math.max((now - openedAt) / 86400, 1 / 24) : null;
        // Sobre el capital MEDIO, no el de hoy: un depósito reciente no debe hundir el APR.
        ({ apr, base: aprBaseUSD } = aprLending(gainsUSD, depositedUSD, ageDays, h.events, now, priceUSD));
        timelineSeries = await buildLendingTimelineExact(chainKey, c.rpcs, c.vault, owner, dec, h.events, priceUSD, gainsUSD, now);
      }
      let tipoHoy = null;
      try { tipoHoy = await tipoHoyP; } catch (e) {}
      return {
        _lending: true, chainKey, chainName: c.name, vault: c.vault, asset: symbol, assetAddr, decimals: dec, owner,
        currentValueUSD, depositedUSD, gainsUSD, apr, aprBaseUSD, tipoHoy,
        ageDays: ageDays || 0, openedAt: openedAt || now,
        // campos compatibles con aggregate()/orden/portfolio
        feesUSD: gainsUSD || 0, uncollectedUSD: 0, ilUSD: 0,
        pnlUSD: gainsUSD == null ? 0 : gainsUSD,
        hodlUSD: depositedUSD || currentValueUSD,
        closed, reconstructed: closed, inRange: !closed,
        timelineSeries,
        _lendEvents: (h && h.events) || null, // visor 📜 de la ficha (depósitos/retiros)
        _histIncompleta: incompleta,
      };
    } catch (e) { return null; }
  }));
  return results.filter(Boolean);
}

// ============================================================================
// Curve Finance — pools (LP ERC-20 + gauge). Autodetección por CRUCE: la API
// /getPools/all/{red} da TODOS los pools (lpToken+gauge+usdTotal+totalSupply) en
// 1 llamada; se cruzan sus direcciones con los tokens del wallet (Blockscout v2,
// el mismo escáner que idle). Los gauges de Curve son ERC-20 → el LP stakeado
// aparece como token. Capta stakeado (gauge) y sin stakear (LP). Read-only.
//   valor = (tuLP / totalSupply) × usdTotal del pool.
// ============================================================================
const CURVE_NETWORKS = { ethereum: "ethereum", arbitrum: "arbitrum", optimism: "optimism", polygon: "polygon", base: "base" };
const CURVE_API_TTL = 30 * 60 * 1000; // 30 min
const _curvePoolsCache = {}; // red → { ts, pools }
const _curveApyCache = {};   // red → { ts, map }
// Direcciones (lowercase) LP/gauge de Curve que el wallet posee → para excluirlas
// del listado idle (ya se cuentan como posición Curve, no como token suelto).
const _curveTokensLower = new Set();

async function getCurvePools(network) {
  const c = _curvePoolsCache[network];
  if (c && Date.now() - c.ts < CURVE_API_TTL) return c.pools;
  try {
    const r = await fetchWithTimeout(`https://api.curve.finance/v1/getPools/all/${network}`, {}, { timeoutMs: 9000, tries: 2 });
    const j = await r.json();
    const pools = (j && j.success && j.data && j.data.poolData) || [];
    _curvePoolsCache[network] = { ts: Date.now(), pools };
    return pools;
  } catch (e) { return c ? c.pools : []; }
}

// APY base (fees de swap) por pool, de getSubgraphData. Best-effort: si falla, la
// card muestra solo CRV. Devuelve Map(addressLower → apy% number | null).
async function getCurveBaseApy(network) {
  const c = _curveApyCache[network];
  if (c && Date.now() - c.ts < CURVE_API_TTL) return c.map;
  const map = new Map();
  try {
    const r = await fetchWithTimeout(`https://api.curve.finance/v1/getSubgraphData/${network}`, {}, { timeoutMs: 9000, tries: 1 });
    const j = await r.json();
    const list = (j && j.data && j.data.poolList) || [];
    for (const p of list) {
      const a = (p.address || "").toLowerCase();
      if (a) map.set(a, p.latestWeeklyApy != null ? Number(p.latestWeeklyApy) : (p.latestDailyApy != null ? Number(p.latestDailyApy) : null));
    }
  } catch (e) {}
  _curveApyCache[network] = { ts: Date.now(), map };
  return map;
}

// Tokens ERC-20 del wallet en una red (Blockscout v2). Mismo endpoint/shape que
// fetchIdleTokensEVM. Devuelve [{address, raw}] (raw = balance crudo string).
async function fetchWalletTokensEVM(chainKey, owner) {
  const c = state.chains[chainKey];
  if (!c || !c.blockscoutApi) return [];
  try {
    const r = await explorerFetch(`${c.blockscoutApi}/v2/addresses/${owner}/tokens?type=ERC-20`);
    if (!r.ok) return [];
    const items = (await r.json()).items || [];
    return items.map((it) => {
      const t = it.token || {};
      return { address: (t.address || t.address_hash || "").toLowerCase(), raw: it.value != null ? String(it.value) : "0" };
    }).filter((t) => t.address && t.raw !== "0");
  } catch (e) { return []; }
}

// Devuelve posiciones de Curve (una por pool con saldo) para un owner, en las
// redes seleccionadas que tengan Blockscout. Marca _curve:true.
async function fetchCurvePositions(owner) {
  _curveTokensLower.clear();
  const now = Math.floor(Date.now() / 1000);
  const ZERO = "0x0000000000000000000000000000000000000000";
  const chains = (state.selectedChains || []).filter((k) => CURVE_NETWORKS[k] && state.chains[k] && state.chains[k].blockscoutApi);
  const perChain = await Promise.all(chains.map(async (chainKey) => {
    const network = CURVE_NETWORKS[chainKey];
    let pools = [], held = [], baseApy = new Map();
    try { [pools, held, baseApy] = await Promise.all([getCurvePools(network), fetchWalletTokensEVM(chainKey, owner), getCurveBaseApy(network)]); }
    catch (e) { return []; }
    if (!pools.length || !held.length) return [];
    // Mapa direccion(LP o gauge) → {pool, kind}
    const map = new Map();
    for (const p of pools) {
      if (p.isBroken) continue;
      const lp = (p.lpTokenAddress || p.address || "").toLowerCase();
      const g = (p.gaugeAddress || "").toLowerCase();
      if (lp) map.set(lp, { pool: p, kind: "lp" });
      if (g && g !== ZERO && /^0x[0-9a-f]{40}$/.test(g)) map.set(g, { pool: p, kind: "gauge" });
    }
    const byPool = new Map();
    for (const t of held) {
      const hit = map.get(t.address);
      if (!hit) continue;
      _curveTokensLower.add(t.address);
      const key = hit.pool.id || hit.pool.address;
      const prev = byPool.get(key) || { pool: hit.pool, lpRaw: 0n, staked: false, unstaked: false };
      try { prev.lpRaw += BigInt(t.raw); } catch (e) {}
      if (hit.kind === "gauge") prev.staked = true; else prev.unstaked = true;
      byPool.set(key, prev);
    }
    const out = [];
    for (const { pool: p, lpRaw, staked, unstaked } of byPool.values()) {
      let totalSupply = 0n; try { totalSupply = BigInt(p.totalSupply || "0"); } catch (e) {}
      if (totalSupply === 0n || lpRaw === 0n) continue;
      const share = Number(lpRaw) / Number(totalSupply);
      const valueUSD = share * (Number(p.usdTotal) || 0);
      const coins = (p.coins || []).map((c) => {
        const bal = Number(c.poolBalance || 0) / 10 ** Number(c.decimals || 18);
        return { symbol: c.symbol, usd: bal * Number(c.usdPrice || 0) };
      });
      const poolUSD = coins.reduce((s, c) => s + c.usd, 0) || (Number(p.usdTotal) || 0);
      const composition = coins.map((c) => ({ symbol: c.symbol, pct: poolUSD > 0 ? (c.usd / poolUSD) * 100 : 0, valueUSD: c.usd * share }));
      const crvApy = (Array.isArray(p.gaugeCrvApy) && p.gaugeCrvApy.length) ? p.gaugeCrvApy.map((x) => (x == null ? 0 : Number(x))) : null;
      const extraRewards = (p.gaugeRewards || []).map((r) => ({ symbol: r.symbol || "?", apy: Number(r.apy != null ? r.apy : (r.apr || 0)) })).filter((r) => isFinite(r.apy));
      const baseApyPct = baseApy.get((p.address || "").toLowerCase());
      const poolUrl = (p.poolUrls && p.poolUrls.deposit && p.poolUrls.deposit[0]) || `https://curve.finance/dex/${network}/pools/${p.id || p.address}/deposit/`;
      out.push({
        _curve: true, chainKey, chainName: state.chains[chainKey].name,
        poolId: p.id, poolAddr: p.address, gaugeAddr: (p.gaugeAddress && p.gaugeAddress !== ZERO) ? p.gaugeAddress : null,
        name: p.name, symbol: p.symbol, assetType: p.assetTypeName || "", owner,
        coinsRaw: (p.coins || []).map((c) => ({ address: c.address, decimals: c.decimals, symbol: c.symbol })),
        staked, unstaked, share, composition, poolUrl,
        baseApyPct: (baseApyPct != null && isFinite(baseApyPct)) ? baseApyPct : null,
        crvApy, extraRewards,
        currentValueUSD: valueUSD,
        // compat con aggregate()/orden/portfolio (sin histórico/PnL en v1)
        depositedUSD: null, gainsUSD: null, feesUSD: 0, uncollectedUSD: 0, ilUSD: 0,
        pnlUSD: null, hodlUSD: valueUSD, apr: null,
        ageDays: 0, openedAt: now, closed: false, reconstructed: false, inRange: true,
      });
    }
    // Histórico (coste/ganancias/APR) por posición — best-effort, en paralelo.
    await Promise.all(out.map(async (position) => {
      try {
        const h = await fetchCurveHistory(state.chains[chainKey], position);
        if (h && h.deposited > 0) {
          const net = h.deposited - h.withdrawn;
          position.depositedUSD = net;
          position.gainsUSD = position.currentValueUSD - net;
          position.openedAt = h.firstTs || position.openedAt;
          position.ageDays = position.openedAt ? Math.max((now - position.openedAt) / 86400, 1 / 24) : position.ageDays;
          position.apr = (net > 0 && position.ageDays) ? (position.gainsUSD / net) * (365 / position.ageDays) * 100 : null;
          position.feesUSD = position.gainsUSD;
          position.pnlUSD = position.gainsUSD;
          position.hodlUSD = net;
          position.timelineSeries = buildLendingTimelineSpread(h.events, position.gainsUSD, now);
        }
      } catch (e) {}
      // CRV reclamable (solo stakeado) — gauge.claimable_tokens(owner)
      if (position.staked && position.gaugeAddr) {
        try {
          const rpc2 = state.chains[chainKey].rpcUrls || [state.chains[chainKey].rpcUrl];
          const hex = await rpcEthCall(rpc2, position.gaugeAddr, SEL_CLAIMABLE_TOKENS + encodeAddr32(owner));
          if (hex && hex !== "0x") {
            const crv = Number(decU(hex, 0)) / 1e18;
            if (crv > 0) { const px = await getCrvPriceUSD(); position.crvClaimable = crv; position.crvClaimableUSD = px ? crv * px : null; }
          }
        } catch (e) {}
      }
    }));
    return out;
  }));
  return perChain.flat();
}

// topic0 (keccak256) de eventos de Curve — pool + gauge. Verificados on-chain.
const CURVE_EV = {
  add:    "0x189c623b666b1b45b83d7178f39b8c087cb09774317ca2f53c2d3c3726f222a2", // AddLiquidity(address,uint256[],uint256[],uint256,uint256)
  rem:    "0x347ad828e58cbe534d8f6b67985d791360756b18f0d95fd9f197a66cc46480ea", // RemoveLiquidity(address,uint256[],uint256[],uint256)
  remImb: "0x3631c28b1f9dd213e0319fb167b554d76b6c283a41143eb400a0d1adb1af1755", // RemoveLiquidityImbalance(address,uint256[],uint256[],uint256,uint256)
  gDep:   "0xe1fffcc4923d04b559f4d29a8bfc6cda04eb5b0d3c460751c2402c5c5cc9109c", // gauge Deposit(address,uint256)
  gWdr:   "0x884edad9ce6fa2440d8a54cc123490eb96d2768479d49ff9c7366125a9424364", // gauge Withdraw(address,uint256)
};
const _curveHistCache = {};
const CURVE_HIST_TTL = 10 * 60 * 1000;
const CURVE_HIST_TX_CAP = 40; // anti-agregador: más txs que esto → no reconstruir
const SEL_CLAIMABLE_TOKENS = "0x33134583"; // gauge.claimable_tokens(address) → CRV reclamable (wei)
let _crvPriceCache = { ts: 0, px: null };
async function getCrvPriceUSD() {
  if (_crvPriceCache.px != null && Date.now() - _crvPriceCache.ts < 5 * 60 * 1000) return _crvPriceCache.px;
  try {
    const r = await fetchWithTimeout("https://coins.llama.fi/prices/current/coingecko:curve-dao-token", {}, { timeoutMs: 6000, tries: 1 });
    const j = await r.json();
    const px = j && j.coins && j.coins["coingecko:curve-dao-token"] && j.coins["coingecko:curve-dao-token"].price;
    if (px > 0) { _crvPriceCache = { ts: Date.now(), px }; return px; }
  } catch (e) {}
  return _crvPriceCache.px;
}

// Precio de AERO (Aerodrome) en USD vía DefiLlama, cacheado 5 min. Para valorar las recompensas
// del gauge (lo que rinde una posición de Aerodrome STAKEADA, en vez de trading fees).
let _aeroPriceCache = { ts: 0, px: null };
async function getAeroPriceUSD() {
  if (_aeroPriceCache.px != null && Date.now() - _aeroPriceCache.ts < 5 * 60 * 1000) return _aeroPriceCache.px;
  const key = "base:0x940181a94a35a4569e4529a3cdfb74e38fd98631"; // AERO en Base
  try {
    const r = await fetchWithTimeout("https://coins.llama.fi/prices/current/" + key, {}, { timeoutMs: 6000, tries: 1 });
    const j = await r.json();
    const px = j && j.coins && j.coins[key] && j.coins[key].price;
    if (px > 0) { _aeroPriceCache = { ts: Date.now(), px }; return px; }
  } catch (e) {}
  return _aeroPriceCache.px;
}

// Reconstruye coste/retiros de una posición Curve por el flujo NETO de las monedas
// del pool en las TXs donde el owner tocó el pool o el gauge. Robusto ante
// "Deposit & Stake" (zap): el gauge Deposit acredita al owner aunque el AddLiquidity
// lo emita el zap. net<0 = depósito ; net>0 = retiro. Valora a precio histórico.
async function fetchCurveHistory(chain, pos) {
  const apiBase = chain.blockscoutApi, llamaChain = chain.llamaChain;
  if (!apiBase) return null;
  const owner = String(pos.owner).toLowerCase();
  const cacheKey = `${apiBase}:curve:${String(pos.poolAddr).toLowerCase()}:${owner}`;
  const cached = _curveHistCache[cacheKey];
  if (cached && Date.now() - cached.ts < CURVE_HIST_TTL) return cached.data;
  const ownerTopic = "0x" + owner.replace("0x", "").padStart(64, "0");
  const getTxs = async (addr, topic0) => {
    if (!addr) return [];
    try {
      const r = await explorerFetch(`${apiBase}?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=${addr}&topic0=${topic0}&topic1=${ownerTopic}&topic0_1_opr=and`);
      const j = await r.json();
      return Array.isArray(j.result) ? j.result : [];
    } catch (e) { return []; }
  };
  const lists = await Promise.all([
    getTxs(pos.poolAddr, CURVE_EV.add),
    getTxs(pos.poolAddr, CURVE_EV.rem),
    getTxs(pos.poolAddr, CURVE_EV.remImb),
    getTxs(pos.gaugeAddr, CURVE_EV.gDep),
    getTxs(pos.gaugeAddr, CURVE_EV.gWdr),
  ]);
  if (lists.some((l) => l.length >= 100)) return null; // contrato/agregador → abortar
  const txTs = new Map();
  for (const l of lists.flat()) {
    const h = String(l.transactionHash || l.transaction_hash || "").toLowerCase();
    const ts = parseInt(l.timeStamp, 16);
    if (h && (!txTs.has(h) || ts < txTs.get(h))) txTs.set(h, ts);
  }
  if (!txTs.size || txTs.size > CURVE_HIST_TX_CAP) return null;
  const coinDec = new Map((pos.coinsRaw || []).map((c) => [String(c.address).toLowerCase(), Number(c.decimals)]));
  if (!coinDec.size) return null;
  let deposited = 0, withdrawn = 0, firstTs = null;
  const events = [];
  await Promise.all([...txTs.entries()].map(async ([hash, ts]) => {
    let net = 0; // + recibió (retiro) ; − envió (depósito)
    try {
      const r = await explorerFetch(`${apiBase}/v2/transactions/${hash}/token-transfers?type=ERC-20`);
      if (!r.ok) return;
      const items = (await r.json()).items || [];
      for (const it of items) {
        const t = it.token || {};
        const addr = String(t.address || t.address_hash || "").toLowerCase();
        if (!coinDec.has(addr)) continue;
        const from = String((it.from && (it.from.hash || it.from)) || "").toLowerCase();
        const to = String((it.to && (it.to.hash || it.to)) || "").toLowerCase();
        if (from !== owner && to !== owner) continue;
        const rawV = (it.total && it.total.value != null) ? it.total.value : it.value;
        let amt = 0; try { amt = Number(BigInt(rawV)) / 10 ** coinDec.get(addr); } catch (e) {}
        if (!amt) continue;
        let px = await histPriceUSD(llamaChain, addr, ts); if (px == null) px = 1;
        const usd = amt * px;
        if (to === owner) net += usd; else if (from === owner) net -= usd;
      }
    } catch (e) { return; }
    if (net < -0.01) { deposited += -net; events.push({ ts, type: "dep", amt: -net }); if (firstTs === null || ts < firstTs) firstTs = ts; }
    else if (net > 0.01) { withdrawn += net; events.push({ ts, type: "wth", amt: net }); }
  }));
  const data = { deposited, withdrawn, firstTs, events };
  _curveHistCache[cacheKey] = { ts: Date.now(), data };
  return data;
}

/**
 * Lee Pool.ticks(int24) y devuelve feeGrowthOutside0/1 X128 como strings.
 * Layout de retorno (8 campos × 32 bytes):
 *   [0] liquidityGross uint128
 *   [1] liquidityNet int128
 *   [2] feeGrowthOutside0X128 uint256  ← lo que queremos
 *   [3] feeGrowthOutside1X128 uint256  ← lo que queremos
 *   [4] tickCumulativeOutside int56
 *   [5] secondsPerLiquidityOutsideX128 uint160
 *   [6] secondsOutside uint32
 *   [7] initialized bool
 */
async function fetchTickOutsideRPC(rpcUrl, poolAddress, tickIdx) {
  const calldata = TICKS_SELECTOR + encodeInt24Padded(tickIdx);
  const hex = await rpcEthCall(rpcUrl, poolAddress, calldata);
  const body = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (body.length < 64 * 4) throw new Error(`respuesta corta de ticks(): ${body.length} chars`);
  const f0 = "0x" + body.slice(64 * 2, 64 * 3);
  const f1 = "0x" + body.slice(64 * 3, 64 * 4);
  return {
    feeGrowthOutside0X128: BigInt(f0).toString(),
    feeGrowthOutside1X128: BigInt(f1).toString(),
  };
}

// Lee feeGrowthGlobal0/1X128 del Pool on-chain. Necesario porque el subgraph va
// retrasado y mezclar global atrasado + ticks outside frescos produce fees
// subestimadas (síntoma: la app marcaba ~30% de lo que reportan Uniswap UI / Revert).
const FEE_GROWTH_GLOBAL0_SELECTOR = "0xf3058399"; // feeGrowthGlobal0X128()
const FEE_GROWTH_GLOBAL1_SELECTOR = "0x46141319"; // feeGrowthGlobal1X128()
async function fetchPoolFeeGrowthGlobalsRPC(rpcUrl, poolAddress) {
  const [hex0, hex1] = await Promise.all([
    rpcEthCall(rpcUrl, poolAddress, FEE_GROWTH_GLOBAL0_SELECTOR),
    rpcEthCall(rpcUrl, poolAddress, FEE_GROWTH_GLOBAL1_SELECTOR),
  ]);
  return {
    feeGrowthGlobal0X128: BigInt(hex0).toString(),
    feeGrowthGlobal1X128: BigInt(hex1).toString(),
  };
}

// Lee positions(tokenId) del NFT manager y devuelve los campos relevantes para
// fees pendientes. Crítico: tokensOwed0/1 acumulan las fees liquidadas pero NO
// cobradas (suceden tras cualquier increase/decrease liquidity). Si no se suman,
// el cálculo de feeGrowthInside_delta * liquidity solo refleja las fees acumuladas
// DESDE la última operación → subestimación. Era la causa de "WBTC sale a 1/3
// de Uniswap UI / Revert" en posiciones que el usuario había modificado.
const NFT_POSITIONS_SELECTOR = "0x99fbab88"; // positions(uint256)
async function fetchNftPositionDataRPC(rpcUrl, nftManager, tokenId) {
  const calldata = NFT_POSITIONS_SELECTOR + BigInt(tokenId).toString(16).padStart(64, "0");
  const hex = await rpcEthCall(rpcUrl, nftManager, calldata);
  // Layout positions(): nonce, operator, token0, token1, fee, tickLower, tickUpper,
  //   liquidity, feeGrowthInside0Last, feeGrowthInside1Last, tokensOwed0, tokensOwed1.
  return {
    liquidity: decU(hex, 7).toString(),
    feeGrowthInside0LastX128: decU(hex, 8).toString(),
    feeGrowthInside1LastX128: decU(hex, 9).toString(),
    tokensOwed0: decU(hex, 10),
    tokensOwed1: decU(hex, 11),
  };
}

/**
 * Para cada posición sin uncollected calculado (chains con tickField scalar),
 * obtenemos los feeGrowthOutside por RPC y recomputamos.
 */
async function backfillUncollectedFromRPC(positions, onProgress) {
  // agrupamos por pool para cachear ticks + feeGrowthGlobal repetidos
  const tickCache = new Map();          // key: chain|pool|tickIdx → outside data
  const poolGlobalsCache = new Map();   // key: chain|pool → { feeGrowthGlobal0X128, feeGrowthGlobal1X128 }
  let done = 0;
  const tasks = positions
    // También las CERRADAS (no reconstruidas): su NFT sigue vivo y puede arrastrar
    // tokensOwed sin cobrar — antes se saltaban y la ficha mostraba "n/d" en vez del
    // 0.00 real (o del importe recuperable si se retiró liquidez sin cobrar fees).
    // Las quemadas/reconstruidas quedan fuera: sin NFT no hay nada que leer (y su
    // pendiente es 0 por definición — burn exige tokensOwed=0).
    .filter((p) => p.uncollected === null && !p.reconstructed && chainTieneRpc(p.chainKey))
    .map(async (p) => {
      const chain = state.chains[p.chainKey];
      // Lista con FAILOVER (rpcEthCall rota endpoints ante 429/5xx): el RPC público de
      // Base rate-limitaba en plena ráfaga del análisis y el backfill de esa posición
      // caía entera (pendientes "n/d" en la cerrada de Aerodrome; flaky en la abierta).
      const rpc = chain.rpcUrls || chain.rpcUrl;
      const getTick = async (tickIdx) => {
        const key = `${p.chainKey}|${p.poolId}|${tickIdx}`;
        if (tickCache.has(key)) return tickCache.get(key);
        const data = await fetchTickOutsideRPC(rpc, p.poolId, tickIdx);
        tickCache.set(key, data);
        return data;
      };
      const getPoolGlobals = async () => {
        const key = `${p.chainKey}|${p.poolId}`;
        if (poolGlobalsCache.has(key)) return poolGlobalsCache.get(key);
        const data = await fetchPoolFeeGrowthGlobalsRPC(rpc, p.poolId);
        poolGlobalsCache.set(key, data);
        return data;
      };
      // Lectura ON-CHAIN completa: ticks outside + pool globals + datos del NFT
      // (incluye tokensOwed que el subgraph NO refleja en collectedFeesToken).
      // HyperEVM (RPC-only) usa nftManagerAddress, NO uniNftManager → sin este fallback
      // nftData=null y NO se sumaban los tokensOwed (fees consolidadas tras un increase/
      // decrease previo). Bug: tras un "Añadir liquidez", el increaseLiquidity mueve las
      // fees acumuladas a tokensOwed y resetea el checkpoint; "pendientes" mostraba solo el
      // delta NUEVO (p.ej. $0.0563) ocultando lo consolidado (~$0.78) que sigue reclamable.
      // Aerodrome usa SU PROPIO position manager: con el de Uniswap, un tokenId
      // coincidente devolvería los datos de una posición AJENA (tokensOwed de otro).
      const nftMgr = p._aerodrome
        ? (typeof AERODROME !== "undefined" && AERODROME[p.chainKey] && AERODROME[p.chainKey].nftMgr) || null
        : (chain.uniNftManager || chain.nftManagerAddress);
      try {
        const [lo, up, globals, nftData] = await Promise.all([
          getTick(p.tickLower),
          getTick(p.tickUpper),
          getPoolGlobals(),
          // Cerradas: si el NFT se QUEMÓ (el close de Revert hace burn), positions(id)
          // revierte — lo toleramos (null): burn exige tokensOwed=0 → pendiente 0 real.
          nftMgr ? (p.closed ? fetchNftPositionDataRPC(rpc, nftMgr, p.id).catch(() => null) : fetchNftPositionDataRPC(rpc, nftMgr, p.id)) : Promise.resolve(null),
        ]);
        // Parcheamos raw con TODOS los valores frescos del RPC. Crítico: refrescar
        // también feeGrowthGlobal del pool y feeGrowthInside_Last del NFT (no solo
        // los ticks). Si dejamos cualquiera del subgraph (atrasado), el cálculo
        // subestima las fees — bug detectado comparando con Uniswap UI y Revert.
        p.raw.tickLower = { tickIdx: String(p.tickLower), ...lo };
        p.raw.tickUpper = { tickIdx: String(p.tickUpper), ...up };
        p.raw.pool = { ...p.raw.pool, ...globals };
        if (nftData) {
          p.raw.liquidity = nftData.liquidity;
          p.raw.feeGrowthInside0LastX128 = nftData.feeGrowthInside0LastX128;
          p.raw.feeGrowthInside1LastX128 = nftData.feeGrowthInside1LastX128;
        }
        const dec0 = Number(p.token0.decimals);
        const dec1 = Number(p.token1.decimals);
        // Cerrada con NFT quemado (nftData null): pendiente = 0 POR DEFINICIÓN (el
        // burn del NPM exige liquidity=0 y tokensOwed=0) — no calculamos con datos
        // stale del subgraph, fijamos el 0 real y la ficha deja de decir "n/d".
        const uc = (p.closed && !nftData)
          ? { amount0: 0, amount1: 0 }
          : computeUncollectedFees(p.raw, dec0, dec1);
        if (uc) {
          // Sumar tokensOwed (fees liquidadas tras un increase/decrease previo que
          // aún no se han cobrado). Sin esto se subestiman fees en posiciones que
          // han sido modificadas: el feeGrowthInside_delta solo cuenta lo nuevo.
          if (nftData) {
            uc.amount0 += bigIntToDecimal(nftData.tokensOwed0, dec0);
            uc.amount1 += bigIntToDecimal(nftData.tokensOwed1, dec1);
          }
          p.uncollected = uc;
          p.uncollectedUSD = uc.amount0 * p.token0.priceUSD + uc.amount1 * p.token1.priceUSD;
          p.feesTotalUSD = p.feesUSD + p.uncollectedUSD;
          // Historial que no cuadra con la cadena (fetchPositionsFromRPCDirect): las pendientes
          // sí son de ahora, pero PnL y APR saldrían de un coste que no se conoce → se quedan "—".
          if (!p._histIncompleta) {
            p.pnlUSD = p.currentValueUSD + p.withdrawnUSD + p.feesUSD + p.uncollectedUSD - p.depositedUSD;
            const aprBase = p.currentValueUSD > 0 ? p.currentValueUSD : p.depositedUSD;
            p.apr = aprBase > 0 ? (p.feesTotalUSD / aprBase) * (365 / p.ageDays) * 100 : 0;
            p.aprBaseUSD = aprBase || null; // lo reescala recomputeAprLP() al capital medio
          }
        }
      } catch (e) {
        console.warn(`[${p.chainKey}] RPC backfill ticks falló para ${p.id}:`, e.message || e);
      } finally {
        done++;
        if (onProgress) onProgress(done);
      }
    });
  await Promise.all(tasks);
  return tasks.length;
}

// ============================================================================
// RPC-only mode — chains without a public subgraph (e.g. HyperEVM)
// ============================================================================

const SEL_BALANCE_OF     = "0x70a08231"; // balanceOf(address)
const SEL_TOKEN_BY_INDEX = "0x2f745c59"; // tokenOfOwnerByIndex(address,uint256)
const SEL_POSITIONS_NFT  = "0x99fbab88"; // positions(uint256)
const SEL_SLOT0          = "0x3850c7bd"; // slot0()
const SEL_FEE_GROWTH_0   = "0xf3058399"; // feeGrowthGlobal0X128()
const SEL_FEE_GROWTH_1   = "0x46141319"; // feeGrowthGlobal1X128()
const SEL_TOKEN0_POOL    = "0x0dfe1681"; // token0() en pool
const SEL_LIQUIDITY_POOL = "0x1a686502"; // liquidity() en pool
const SEL_TOKEN1_POOL    = "0xd21220a7"; // token1() en pool
const SEL_SYMBOL         = "0x95d89b41"; // symbol()
const SEL_DECIMALS       = "0x313ce567"; // decimals()
const SEL_GET_POOL       = "0x1698ee82"; // getPool(address,address,uint24)

function encodeAddr32(addr) { return addr.toLowerCase().replace("0x", "").padStart(64, "0"); }
function encodeU32(n)       { return BigInt(n).toString(16).padStart(64, "0"); }
function decU(hex, slot)    { const s = hex.startsWith("0x") ? hex.slice(2) : hex; return BigInt("0x" + s.slice(slot*64, slot*64+64)); }
function decI(hex, slot)    { const v = decU(hex, slot); return v >= (1n<<255n) ? Number(v-(1n<<256n)) : Number(v); }
function decAddr(hex, slot) { const s = hex.startsWith("0x") ? hex.slice(2) : hex; return ("0x"+s.slice(slot*64+24, slot*64+64)).toLowerCase(); }

function hexBytesToUtf8(hexStr) {
  const bytes = (hexStr.match(/.{2}/g) || []).map((b) => parseInt(b, 16));
  return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
}

function decABIString(hex) {
  try {
    const s = hex.startsWith("0x") ? hex.slice(2) : hex;
    if (s.length === 64) { // bytes32 encoding (old tokens)
      return hexBytesToUtf8(s.replace(/(00)+$/, "")).replace(/\0/g, "");
    }
    const off = Number(decU(hex, 0)) * 2;
    const len = Number(BigInt("0x" + s.slice(off, off+64)));
    if (!len || len > 100) return "?";
    return hexBytesToUtf8(s.slice(off + 64, off + 64 + len * 2)); // UTF-8 (símbolos como USD₮0)
  } catch { return "?"; }
}

function decodeRawPos(hex, tokenId) {
  // positions() → 12 slots: nonce, operator, token0, token1, fee, tickLower, tickUpper,
  //                           liquidity, feeGrowthInside0Last, feeGrowthInside1Last, tokensOwed0, tokensOwed1
  return {
    tokenId,
    token0:  decAddr(hex, 2),
    token1:  decAddr(hex, 3),
    fee:     Number(decU(hex, 4)),
    tickLower: decI(hex, 5),
    tickUpper: decI(hex, 6),
    liquidity: decU(hex, 7).toString(),
    feeGrowthInside0LastX128: decU(hex, 8).toString(),
    feeGrowthInside1LastX128: decU(hex, 9).toString(),
    tokensOwed0: decU(hex, 10),
    tokensOwed1: decU(hex, 11),
  };
}

/**
 * Precio USD de cada token. Detecta stables por símbolo (cualquier símbolo con "USD"
 * → $1) y precia el resto buscando un pool token/stable contra CUALQUIER stable.
 * `tokenInfos`: { [addr]: { symbol, decimals } }
 */
async function priceTokensViaPool(rpc, factoryAddr, tokenInfos, chainScope) {
  const prices = {};
  const isStable = (sym) => /usd/i.test(sym || "");
  const addrs = Object.keys(tokenInfos);
  const stables = addrs.filter((a) => isStable(tokenInfos[a].symbol));
  for (const s of stables) prices[s] = 1.0;
  // Antes: `if (!stables.length) return prices;` — sin un estable ENTRE LOS TOKENS DE
  // TUS POSICIONES no se preciaba nada. Una wallet de pares volatil/volatil (WETH/AAVE,
  // WETH/UNI, WETH/LINK) salía entera a $0. En el navegador no se veía porque los
  // precios los ponía el subgraph; el vigía, que corre sin token del proxy, SIEMPRE cae
  // a este camino → ~$729 invisibles para él desde siempre (y descartados como polvo
  // por `valorMinPosicionUSD`). Ahora se siembra el estable canónico de la red aunque no
  // esté en la cartera: la referencia de precio la pone la red, no lo que tengas tú.
  const semilla = (IDLE_RPC_FALLBACK[chainScope] || []).filter((t) => isStable(t.symbol));
  for (const t of semilla) {
    const a = t.address.toLowerCase();
    if (prices[a] != null) continue;
    stables.push(a);
    prices[a] = 1.0;
    if (!tokenInfos[a]) tokenInfos[a] = { symbol: t.symbol, decimals: t.decimals };
  }
  if (!stables.length) return prices;
  // ámbito del memo: el MISMO factory address existe en varias chains (Uniswap V3
  // despliega con la misma dirección) → la clave necesita la chain. Fallback: host del RPC.
  const scope = chainScope || (Array.isArray(rpc) ? rpc[0] : rpc) || "";

  await Promise.all(addrs.map(async (addr) => {
    if (prices[addr] != null) return; // ya es stable
    // El POOL de precio (dirección + orientación + decimales del estable) es inmutable
    // → memo persistente; lo único vivo es slot0 (el precio). Si el memo falla en vivo
    // (pool sin liquidez, RPC raro) se cae al descubrimiento completo de siempre.
    const mk = `${scope}:${factoryAddr}:${addr}`;
    const memo = immGet("pxpool", mk);
    if (memo && memo.pool && memo.pt0) {
      try {
        const s0h = await rpcEthCall(rpc, memo.pool, SEL_SLOT0);
        const sqrtP = decU(s0h, 0);
        if (sqrtP) {
          const decTok = tokenInfos[addr]?.decimals ?? 18;
          const decStb = memo.decStb ?? 6;
          const sq = Number(sqrtP) / 2 ** 96;
          const px = (memo.pt0 === addr)
            ? sq * sq * 10 ** (decTok - decStb)
            : 1 / (sq * sq * 10 ** (decStb - decTok));
          // Guarda de cordura: si la pool memoizada se vació desde la última vez, su
          // slot0 se va al extremo y devuelve precios imposibles (se vieron 3,4e40).
          // Un precio así no se cachea ni se usa: se vuelve a descubrir.
          if (px > 0 && isFinite(px) && px < 1e9) { prices[addr] = px; return; }
        }
      } catch (e) { /* memo inválido en vivo → descubrimiento completo */ }
    }
    // Se miran TODAS las combinaciones (estable × fee) y gana la de MÁS LIQUIDEZ.
    // Antes valía la primera que respondiera, y eso rompía de dos maneras:
    //   · Una pool VACÍA no es una fuente de precio. Existe (alguien la creó) pero su
    //     slot0 está clavado en el extremo → precios imposibles. Caso real (23-ago-2026):
    //     UBTC/USDC 0,3% en HyperEVM, liquidity 0, devolvía 3,4e40 $/UBTC y la posición
    //     UBTC/USD₮0 pasaba a valer 3,5e37 → el Vigía avisaba de "−100% vs baseline".
    //   · Y era INTERMITENTE (1 de cada 8 análisis): el orden de `stables` depende de
    //     cómo se hayan descubierto los tokens, que va en paralelo. Con la pool buena
    //     primero salía bien; con la vacía primero, no. Elegir por liquidez lo hace
    //     determinista.
    //   · Ojo: una pool vacía puede dar un precio PLAUSIBLE pero falso (la de fee 500
    //     daba $118k por UBTC cuando vale $77k) — por eso el filtro es la liquidez, no
    //     un umbral de "parece razonable".
    let mejor = null;
    for (const stable of stables) {
      for (const fee of [3000, 500, 10000, 100]) {
        try {
          const [tA, tB] = addr < stable ? [addr, stable] : [stable, addr];
          const ph = await rpcEthCall(rpc, factoryAddr, SEL_GET_POOL + encodeAddr32(tA) + encodeAddr32(tB) + encodeU32(fee));
          const pool = "0x" + ph.slice(-40);
          if (/^0x0+$/.test(pool)) continue;
          const [s0h, pt0h, lh] = await Promise.all([
            rpcEthCall(rpc, pool, SEL_SLOT0),
            rpcEthCall(rpc, pool, SEL_TOKEN0_POOL),
            rpcEthCall(rpc, pool, SEL_LIQUIDITY_POOL),
          ]);
          const L = decU(lh, 0);
          if (!L) continue;                 // pool vacía → no precia
          const sqrtP = decU(s0h, 0);
          if (!sqrtP) continue;
          const pt0 = decAddr(pt0h, 0);
          const decTok = tokenInfos[addr]?.decimals ?? 18;
          const decStb = tokenInfos[stable]?.decimals ?? 6;
          const sq = Number(sqrtP) / 2 ** 96;
          const px = (pt0 === addr)
            ? sq * sq * 10 ** (decTok - decStb)        // token = token0, stable = token1
            : 1 / (sq * sq * 10 ** (decStb - decTok)); // stable = token0, token = token1
          if (!(px > 0) || !isFinite(px)) continue;
          if (!mejor || L > mejor.L) mejor = { L, px, pool, pt0, stable, decStb };
        } catch {}
      }
    }
    if (mejor) {
      prices[addr] = mejor.px;
      immSet("pxpool", mk, { pool: mejor.pool, pt0: mejor.pt0, stable: mejor.stable, decStb: mejor.decStb });
    }
  }));

  // Red de seguridad: lo que no tenga pool contra un estable (token nuevo, liquidez
  // repartida en otra red, pool de otro DEX…) se pregunta a DefiLlama, la misma fuente
  // con la que se precian los saldos sueltos. Primero la cadena, luego el índice: si la
  // pool on-chain dio precio, ese manda y esto ni se llama. Una sola petición para todos.
  const sinPrecio = addrs.filter((a) => !(prices[a] > 0));
  if (sinPrecio.length) {
    try {
      const pref = DEFILLAMA_CHAIN_PREFIX[chainScope] || chainScope;
      const claves = sinPrecio.map((a) => `${pref}:${a}`);
      const r = await fetchWithTimeout(`https://coins.llama.fi/prices/current/${claves.join(",")}`, {}, { timeoutMs: 8000, tries: 2 });
      if (r && r.ok) {
        const coins = (await r.json()).coins || {};
        let n = 0;
        sinPrecio.forEach((a, i) => {
          const px = coins[claves[i]] && coins[claves[i]].price;
          if (px > 0 && isFinite(px)) { prices[a] = px; n++; }
        });
        if (n) console.info(`[precio] ${n}/${sinPrecio.length} token(s) sin pool contra estable, preciados por DefiLlama`);
      }
    } catch (e) { /* sin precio: mejor "no sé" que un número inventado */ }
  }
  return prices;
}

// Eventos del NonfungiblePositionManager para un tokenId (Uniswap V3)
const EV_INCREASE = "0x3067048beee31b25b2f1681f88dac838c8bba36af25bfb2b7cf7473a5847e35f";
const EV_DECREASE = "0x26f6a048ee9138f2c0ce266f322cb99228e8d619ae2bff30c67f8dcf9d2377b4";
const EV_COLLECT  = "0x40d0efd1a53d60ecbf40971b9daf7dc90178c3aadc7aab1765632738fa8b8f01";
const EV_POOL_MINT = "0x7a53080ba414158be7ec69b987b5fb7d07dee101fe85488f0853ae16239d0bde"; // Mint(...) de la pool V3 → el emisor del log ES la pool

/**
 * Reconstruye el histórico de una posición leyendo eventos vía API Blockscout
 * (sin límite de bloques). Devuelve amounts decimales y el timestamp de minteo.
 *   deposited = Σ IncreaseLiquidity; withdrawn(principal) = Σ DecreaseLiquidity
 *   collectedFees = Σ Collect − Σ DecreaseLiquidity  (Collect incluye principal + fees)
 */
// thirdweb Insight: getLogs FIABLE para Base (el Blockscout de Base devuelve vacío/timeout en días
// malos → la reconstrucción fallaba). Client ID PÚBLICO (se embebe en apps cliente, se protege por
// allowlist de dominio en thirdweb.com). CORS abierto → vale client-side. Filtra por topic indexado:
// topic_1=tokenId va fino (el topic_2 full-chain peta 500 en thirdweb, así que solo lo usamos para
// histórico por tokenId). Normaliza a shape Blockscout. Verificado en vivo 2026-06-27.
const THIRDWEB_CLIENT_ID = "08b4d4d754fe9642fe57cf2be6f3b138";
// Limitador de concurrencia para thirdweb: su free tier penaliza ráfagas. El histórico en frío
// dispara posiciones×3 (inc/dec/col) a la vez → MEDIDO en prod: a 6 concurrentes 3/6 hacían TIMEOUT
// (AbortError a 9s) → histórico INCOMPLETO. El techo sostenible es ~3, así que cap 2 (gate FIFO) es
// seguro y rápido (~2-4s en frío, sin timeouts) en vez de los ~24s/incompletos de antes.
const TW_MAX_CONCURRENT = 2;
let _twActive = 0;
const _twWaiters = [];
async function _twAcquire() {
  if (_twActive >= TW_MAX_CONCURRENT) await new Promise((res) => _twWaiters.push(res));
  _twActive++;
}
function _twRelease() {
  _twActive--;
  const next = _twWaiters.shift();
  if (next) next();
}
async function thirdwebGetLogsByTopic1(chainId, contract, topic0, topic1) {
  await _twAcquire();
  try {
    const url = `https://${chainId}.insight.thirdweb.com/v1/events/${contract}?filter_topic_0=${topic0}&filter_topic_1=${topic1}&limit=500`;
    const r = await fetchWithTimeout(url, { headers: { "x-client-id": THIRDWEB_CLIENT_ID } }, { timeoutMs: 9000, tries: 1 });
    if (!r.ok) throw new Error("thirdweb HTTP " + r.status);
    const j = await r.json();
    return (j.data || []).map((e) => ({
      topics: e.topics || [],
      data: e.data || "0x",
      timeStamp: "0x" + Number(e.block_timestamp || 0).toString(16),
      transactionHash: e.transaction_hash,
      blockNumber: "0x" + Number(e.block_number || 0).toString(16),
    }));
  } finally {
    _twRelease();
  }
}

// thirdweb: tokenIds que el owner RECIBIÓ (Transfer to=owner) desde gteBlock. El topic_2 full-chain
// peta 500 en thirdweb, pero ACOTADO por bloques va fino → capta posiciones recientes aunque el
// Blockscout de Base esté mintiendo vacío. Devuelve los topics[3] (tokenId) hallados.
async function thirdwebTransfersTo(chainId, contract, topic0, ownerTopic0x, gteBlock) {
  const url = `https://${chainId}.insight.thirdweb.com/v1/events/${contract}?filter_topic_0=${topic0}&filter_topic_2=${ownerTopic0x}&filter_block_number_gte=${gteBlock}&limit=500`;
  const r = await fetchWithTimeout(url, { headers: { "x-client-id": THIRDWEB_CLIENT_ID } }, { timeoutMs: 9000, tries: 1 });
  if (!r.ok) throw new Error("thirdweb HTTP " + r.status);
  const j = await r.json();
  return (j.data || []).map((e) => (e.topics && e.topics[3]) || null).filter(Boolean);
}
// Último bloque de la chain vía RPC (para acotar la ventana de getLogs de thirdweb).
async function rpcBlockNumber(rpcOrList) {
  const rpcs = Array.isArray(rpcOrList) ? rpcOrList.filter(Boolean) : [rpcOrList];
  const body = JSON.stringify({ jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 });
  for (const rpc of rpcs) {
    try { const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body }); if (res.ok) { const j = await res.json(); if (j.result) return parseInt(j.result, 16); } } catch (e) {}
  }
  return null;
}

// Alchemy getAssetTransfers: la vía FIABLE para queries por OWNER en Base (full-chain, ~400-500ms,
// indexado). Blockscout miente/timeout y el topic_2/3 de thirdweb full-chain peta → Alchemy es la
// herramienta para "todo lo de una address" (NFTs recibidos = detección; USDC owner↔vault = lending).
// Key PÚBLICA (allowlist de dominio en alchemy.com). Pagina por pageKey. Verificado en vivo 2026-06-28.
const ALCHEMY_KEY = "BdP2kXDexCf9CnXs5UL2f";
const ALCHEMY_URL = {
  base:     "https://base-mainnet.g.alchemy.com/v2/" + ALCHEMY_KEY,
  arbitrum: "https://arb-mainnet.g.alchemy.com/v2/" + ALCHEMY_KEY,
  ethereum: "https://eth-mainnet.g.alchemy.com/v2/" + ALCHEMY_KEY,
};
async function alchemyTransfers(chainKey, params) {
  const url = ALCHEMY_URL[chainKey];
  if (!url) return null;
  const out = [];
  let pageKey = null;
  for (let i = 0; i < 8; i++) {
    const p = Object.assign({ fromBlock: "0x0", toBlock: "latest", withMetadata: true, maxCount: "0x3e8" }, params);
    if (pageKey) p.pageKey = pageKey;
    // El tier gratis devuelve HTTP 429 en PICOS DE TRÁFICO GLOBALES de Alchemy (no depende de
    // nuestro volumen) y la racha dura minutos → backoff con jitter antes de dar la página por
    // perdida. Devolver null = FALLO (≠ [] vacío real): el caller decide fallback, nunca cachea.
    let j = null;
    for (let a = 0; a < 3; a++) {
      let r = null;
      try { r = await fetchWithTimeout(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "alchemy_getAssetTransfers", params: [p] }) }, { timeoutMs: 12000, tries: 1 }); } catch (e) { r = null; }
      if (r && r.ok) {
        let cand = null;
        try { cand = await r.json(); } catch (e) { cand = null; }
        if (cand && cand.result) { j = cand; break; }
        const code = cand && cand.error && Number(cand.error.code);
        if (code !== 429 && code !== -32005 && code !== -32000) break; // error real (no throttle): no insistir
      } else if (r && r.status !== 429 && r.status < 500) break;       // 4xx real: no insistir
      if (a < 2) await new Promise((res) => setTimeout(res, 1500 * (a + 1) + Math.floor(Math.random() * 700)));
    }
    if (!j) return out.length ? out : null;
    out.push(...(j.result.transfers || []));
    pageKey = j.result.pageKey;
    if (!pageKey) break;
  }
  return out;
}

// `force` salta la caché en memoria: el reintento cuando la liquidez de la cadena no cuadra con
// la del historial (`liqNeta`, ver fetchPositionsFromRPCDirect).
async function fetchPositionHistory(apiBase, nftMgr, tokenId, dec0, dec1, force = false) {
  const cacheKey = `${apiBase}:${tokenId}:${dec0}:${dec1}`; // incluir decimales: reconstructBurnedHyperEVM llama 1º con (18,18) provisional y luego con los reales; sin esto la 2ª colisiona y escala mal el token1 (p.ej. USDC/1e18 → ~0)
  const cached = _histCache.get(cacheKey);
  if (!force && cached && (Date.now() - cached.ts) < HIST_CACHE_TTL) return cached.data;
  const topic1 = "0x" + BigInt(tokenId).toString(16).padStart(64, "0");
  const word = (data, n) => BigInt("0x" + data.slice(2 + n * 64, 2 + n * 64 + 64));
  const isBaseMgr = /base\.blockscout\.com/i.test(apiBase || "");
  let rancio = false; // el proxy sirvió su copia guardada sin poder actualizarla
  const getLogs = async (topic0) => {
    // PROXY primero (también en Base): con el almacén incremental del Worker (thirdweb →
    // HyperSync → Blockscout de cascada) responde en ms tras la primera siembra y no
    // depende de la lotería del thirdweb del CLIENTE (cap-2 global + timeout de 9s que,
    // en pleno análisis, perdían el race de Aerodrome — el visor se quedaba sin eventos).
    // El thirdweb del cliente queda de FALLBACK para Base si el proxy falla del todo.
    const url = `${apiBase}?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=${nftMgr}&topic0=${topic0}&topic1=${topic1}&topic0_1_opr=and`;
    try {
      const r = await explorerFetch(url);
      const j = await r.json();
      if (j && j.message === "OK-histcache-stale") rancio = true;
      if (Array.isArray(j.result)) return j.result;
    } catch (e) { /* proxy caído/breaker → thirdweb directo si es Base */ }
    if (isBaseMgr) {
      try { return await thirdwebGetLogsByTopic1(8453, nftMgr, topic0, topic1); }
      catch (e) { /* thirdweb también caído */ }
    }
    return [];
  };
  // Como mucho 2 topics en vuelo: el thirdweb del cliente (vía Base) tiene cap-2 en
  // el tier free — con los 3 a la vez, el tercero acababa 429 → fallback del proxy
  // (que en Base puede servir vacío-mentiroso por la ruta diferida del worker).
  const [incLogs, decLogs, colLogs] = await mapLimit([EV_INCREASE, EV_DECREASE, EV_COLLECT], 2, getLogs);

  let inc0 = 0n, inc1 = 0n, dec0r = 0n, dec1r = 0n, col0 = 0n, col1 = 0n;
  // Liquidez que el historial dice que tiene la posición (palabra 0 de Increase/Decrease). Tiene
  // que ser EXACTAMENTE la de la cadena; si no, falta algún evento.
  let liqNeta = 0n;
  let mintTs = null;
  const events = []; // {ts, type, a0, a1} para reconstruir la serie temporal
  for (const l of incLogs) {
    inc0 += word(l.data, 1); inc1 += word(l.data, 2); liqNeta += word(l.data, 0);
    const ts = parseInt(l.timeStamp, 16);
    if (mintTs === null || ts < mintTs) mintTs = ts;
    events.push({ ts, type: "inc", a0: word(l.data, 1), a1: word(l.data, 2), tx: l.transactionHash });
  }
  for (const l of decLogs) { dec0r += word(l.data, 1); dec1r += word(l.data, 2); liqNeta -= word(l.data, 0); events.push({ ts: parseInt(l.timeStamp, 16), type: "dec", a0: word(l.data, 1), a1: word(l.data, 2), tx: l.transactionHash }); }
  for (const l of colLogs) { col0 += word(l.data, 1); col1 += word(l.data, 2); events.push({ ts: parseInt(l.timeStamp, 16), type: "col", a0: word(l.data, 1), a1: word(l.data, 2), tx: l.transactionHash }); }

  const max0 = (a, b) => (a > b ? a - b : 0n);
  const data = {
    deposited0: bigIntToDecimal(inc0, dec0),
    deposited1: bigIntToDecimal(inc1, dec1),
    withdrawn0: bigIntToDecimal(dec0r, dec0),
    withdrawn1: bigIntToDecimal(dec1r, dec1),
    collectedFees0: bigIntToDecimal(max0(col0, dec0r), dec0),
    collectedFees1: bigIntToDecimal(max0(col1, dec1r), dec1),
    mintTs, events, dec0, dec1,
    liqNeta: liqNeta.toString(),
  };
  if (rancio) data.rancio = true;
  // NO cachear un histórico SIN Increase: todo tokenId real tiene al menos el mint.
  // Vacío aquí = alguna fuente mintió (fallo≠vacío: thirdweb 429, Base flaky, proxy
  // sirviendo un vacío cacheado) → mejor reintentar fresco en el siguiente análisis
  // que grabar la mentira 10 minutos. Tampoco la copia vieja del proxy.
  if (incLogs.length && !rancio) _histCache.set(cacheKey, { data, ts: Date.now() });
  return data;
}

// Subgraph de Aerodrome (Base Full, The Graph) — histórico FIABLE de las posiciones CL/Slipstream,
// reemplaza el getLogs de Base (Blockscout intermitente / thirdweb free con cap-2) como fuente
// PRIMARIA del histórico; getLogs queda de fallback. Esquema = Uni V3, importes en DECIMAL
// (verificado vivo: lag ~4s, trae #72521047 con deposited/withdrawn/collectedFees/mintTs). Es de
// terceros y sin mantener → SIEMPRE con fallback, nunca dependencia dura. Ver memoria base-getlogs.
const AERO_SUBGRAPH_ID = "GENunSHWLBXm59mBSgPzQ8metBEp9YDfdqwFr91Av1UM";

// Devuelve {tokenId: <misma forma que fetchPositionHistory>} consultando el subgraph por id_in
// (SIN filtro de owner: las stakeadas tienen de owner el gauge). Usa la misma ruta que gql():
// key propia del usuario o el proxy compartido. mintTs = transaction.timestamp del mint. events:[]
// (Aerodrome no usa la serie: las cobradas/PnL las reescribe applyAerodromeAeroAsFees con el AERO).
// Lanza si falla → el llamador cae a getLogs por posición.
async function fetchAeroHistoryFromSubgraph(tokenIds) {
  if (!AERO_SUBGRAPH_ID || !tokenIds || !tokenIds.length) return {};
  const ids = [...new Set(tokenIds.map(String))];
  let url;
  if (state.apiKey) url = `${GATEWAY}/${state.apiKey}/subgraphs/id/${AERO_SUBGRAPH_ID}`;
  else if (PROXY_BASE) url = `${PROXY_BASE}/graph/${AERO_SUBGRAPH_ID}`;
  else return {};
  const query = `{ positions(first:1000, where:{ id_in:${JSON.stringify(ids)} }){ id depositedToken0 depositedToken1 withdrawnToken0 withdrawnToken1 collectedFeesToken0 collectedFeesToken1 transaction{ timestamp } token0{ decimals } token1{ decimals } } }`;
  const res = await fetchWithTimeout(url, { method: "POST", headers: { "Content-Type": "application/json", ...proxyAuth(url) }, body: JSON.stringify({ query }) }, { timeoutMs: 8000, tries: 1 });
  if (!res.ok) throw new Error(`aero-subgraph HTTP ${res.status}`);
  const j = await res.json();
  if (j.errors) throw new Error("aero-subgraph: " + j.errors.map((e) => e.message).join("; "));
  const out = {};
  for (const p of (j.data && j.data.positions) || []) {
    out[String(p.id)] = {
      deposited0: Number(p.depositedToken0) || 0,
      deposited1: Number(p.depositedToken1) || 0,
      withdrawn0: Number(p.withdrawnToken0) || 0,
      withdrawn1: Number(p.withdrawnToken1) || 0,
      collectedFees0: Number(p.collectedFeesToken0) || 0,
      collectedFees1: Number(p.collectedFeesToken1) || 0,
      mintTs: p.transaction && p.transaction.timestamp != null ? Number(p.transaction.timestamp) : null,
      events: [],
      dec0: p.token0 && p.token0.decimals != null ? Number(p.token0.decimals) : 18,
      dec1: p.token1 && p.token1.decimals != null ? Number(p.token1.decimals) : 18,
    };
  }
  return out;
}

// Construye serie diaria [{ts(ms), depositedUSD, withdrawnUSD, feesUSD}] desde eventos del PositionManager
function buildTimelineFromEvents(events, dec0, dec1, p0, p1) {
  if (!events || !events.length) return [];
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  let dep0 = 0, dep1 = 0, wd0 = 0, wd1 = 0, col0 = 0, col1 = 0;
  const byDay = new Map();
  for (const e of sorted) {
    const a0 = Number(e.a0) / 10 ** dec0, a1 = Number(e.a1) / 10 ** dec1;
    if (e.type === "inc") { dep0 += a0; dep1 += a1; }
    else if (e.type === "dec") { wd0 += a0; wd1 += a1; }
    else if (e.type === "col") { col0 += a0; col1 += a1; }
    const depositedUSD = dep0 * p0 + dep1 * p1;
    const withdrawnUSD = wd0 * p0 + wd1 * p1;
    const feesUSD = Math.max(0, (col0 - wd0)) * p0 + Math.max(0, (col1 - wd1)) * p1; // Collect − principal retirado
    const day = Math.floor((e.ts * 1000) / 86400000) * 86400000;
    byDay.set(day, { depositedUSD, withdrawnUSD, feesUSD });
  }
  return [...byDay.entries()].map(([ts, v]) => ({ ts, ...v })).sort((a, b) => a.ts - b.ts);
}

// Factory de Uniswap V3 por chain (para el fallback RPC-directo cuando el subgraph
// cae). Igual en eth/arb/op/poly; Base usa el suyo. HyperEVM trae su factoryAddress.
const UNIV3_FACTORY = {
  ethereum: "0x1F98431c8aD98523631AE4a59f267346ea31F984",
  arbitrum: "0x1F98431c8aD98523631AE4a59f267346ea31F984",
  optimism: "0x1F98431c8aD98523631AE4a59f267346ea31F984",
  polygon:  "0x1F98431c8aD98523631AE4a59f267346ea31F984",
  base:     "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
};

// Aerodrome Slipstream (CL, fork de Uniswap V3) en Base: NFT manager + CLFactory +
// Voter (para hallar el gauge de cada pool) + token AERO. Selectores propios verificados
// on-chain (getPool usa int24 tickSpacing, no uint24 fee → selector distinto al de Uni V3).
const AERODROME = {
  base: { nftMgr: "0x827922686190790b37229fd06084350e74485b72", factory: "0x5e7bb104d84c7cb9b682aac2f3d509f5f406809a", voter: "0x16613524e02ad97eDfeF371bC883F2F5d6C480A5", aero: "0x940181a94a35a4569e4529a3cdfb74e38fd98631", blockscout: "https://base.blockscout.com/api", revertVault: "0x1ef7c181188687e20a9750714f1b9de6f70f17c0" },
};
const SEL_GET_POOL_CL     = "0x28af8d0b"; // getPool(address,address,int24) (Slipstream)
const SEL_GAUGES          = "0xb9a09fd5"; // Voter.gauges(address)
const SEL_STAKED_CONTAINS = "0xc69deec5"; // CLGauge.stakedContains(address,uint256)
const SEL_EARNED          = "0x3e491d47"; // CLGauge.earned(address,uint256)
const SEL_OWNER_OF        = "0x6352211e"; // ownerOf(uint256)

// opts: para reusar este detector con forks de Uni V3 (Aerodrome). tokenIds = lista
// explícita (salta balanceOf; imprescindible para stakeadas, cuyo NFT lo tiene el gauge);
// nftMgr/factory/getPoolSel = overrides del DEX; tag = marca por posición ("_aerodrome");
// stakedSet = ids stakeados.
async function fetchPositionsFromRPCDirect(ownerAddress, chainKey, opts = {}) {
  const chain  = state.chains[chainKey];
  const rpc    = chain.rpcUrls || [chain.rpcUrl]; // lista para rotar entre endpoints
  const nftMgr = opts.nftMgr || chain.nftManagerAddress || chain.uniNftManager;
  const factory = opts.factory || chain.factoryAddress || UNIV3_FACTORY[chainKey];
  const getPoolSel = opts.getPoolSel || SEL_GET_POOL;

  // 1. IDs de cada posición NFT. Normal: balanceOf + tokenOfOwnerByIndex. Si opts.tokenIds
  // viene dado (Aerodrome: las stakeadas NO salen por balanceOf), se usan esos.
  if (!nftMgr) return [];
  let tokenIds;
  if (opts.tokenIds) {
    tokenIds = opts.tokenIds.map((x) => BigInt(x));
  } else {
    const balHex = await rpcEthCall(rpc, nftMgr, SEL_BALANCE_OF + encodeAddr32(ownerAddress));
    if (!balHex || balHex === "0x") return []; // contrato no responde / dirección errónea → sin posiciones
    const balance = Number(decU(balHex, 0));
    if (!balance) return [];
    tokenIds = (await Promise.all(
      Array.from({length: balance}, (_, i) =>
        rpcEthCall(rpc, nftMgr, SEL_TOKEN_BY_INDEX + encodeAddr32(ownerAddress) + encodeU32(i))
          .then(h => decU(h, 0)).catch(() => null)
      )
    )).filter(Boolean);
  }

  // 3. Datos de cada posición
  const rawPositions = (await Promise.all(
    tokenIds.map(id =>
      rpcEthCall(rpc, nftMgr, SEL_POSITIONS_NFT + encodeU32(id))
        .then(hex => decodeRawPos(hex, id)).catch(() => null)
    )
  )).filter(Boolean);

  if (!rawPositions.length) return [];

  // 4. Dirección del pool para cada combinación token0/token1/fee — inmutable
  // (CREATE2) → memo persistente; solo se memoizan direcciones NO-cero.
  const poolKeyMap = {};
  await Promise.all([...new Set(rawPositions.map(p => `${p.token0}-${p.token1}-${p.fee}`))].map(async key => {
    const mk = `${chainKey}:${factory}:${key}`;
    const memo = immGet("pool", mk);
    if (memo) { poolKeyMap[key] = memo; return; }
    const [t0, t1, fee] = key.split("-");
    const h = await rpcEthCall(rpc, factory, getPoolSel + encodeAddr32(t0) + encodeAddr32(t1) + encodeU32(fee)).catch(() => null);
    if (h) {
      poolKeyMap[key] = ("0x" + h.slice(-40)).toLowerCase();
      if (!/^0x0+$/.test(poolKeyMap[key])) immSet("pool", mk, poolKeyMap[key]);
    }
  }));

  // 5. Estado de cada pool (tick actual + feeGrowthGlobal para backfill)
  const poolStates = {};
  await Promise.all([...new Set(Object.values(poolKeyMap))].map(async pool => {
    if (/^0x0+$/.test(pool)) return;
    try {
      const [s0, fg0, fg1] = await Promise.all([
        rpcEthCall(rpc, pool, SEL_SLOT0),
        rpcEthCall(rpc, pool, SEL_FEE_GROWTH_0),
        rpcEthCall(rpc, pool, SEL_FEE_GROWTH_1),
      ]);
      poolStates[pool] = {
        tick: decI(s0, 1),
        sqrtPriceX96: decU(s0, 0).toString(),
        feeGrowthGlobal0X128: decU(fg0, 0).toString(),
        feeGrowthGlobal1X128: decU(fg1, 0).toString(),
      };
    } catch {}
  }));

  // 6. Info de tokens (símbolo + decimales) — inmutables → memo persistente.
  // El fallback (addr recortado / "?") NO se memoiza: solo lecturas reales.
  const uniqueTokens = [...new Set(rawPositions.flatMap(p => [p.token0, p.token1]))];
  const tokenInfos = {};
  await Promise.all(uniqueTokens.map(async addr => {
    const memo = immGet("tok", `${chainKey}:${addr}`);
    if (memo && memo.symbol && memo.decimals != null) { tokenInfos[addr] = { id: addr, symbol: memo.symbol, decimals: memo.decimals }; return; }
    try {
      const [sh, dh] = await Promise.all([rpcEthCall(rpc, addr, SEL_SYMBOL), rpcEthCall(rpc, addr, SEL_DECIMALS)]);
      tokenInfos[addr] = { id: addr, symbol: decABIString(sh), decimals: Number(decU(dh, 0)) };
      if (tokenInfos[addr].symbol && tokenInfos[addr].symbol !== "?" && Number.isFinite(tokenInfos[addr].decimals)) {
        immSet("tok", `${chainKey}:${addr}`, { symbol: tokenInfos[addr].symbol, decimals: tokenInfos[addr].decimals });
      }
    } catch { tokenInfos[addr] = { id: addr, symbol: addr.slice(0,6), decimals: 18 }; }
  }));

  // 7. Precios USD vía pools contra stables (detectados por símbolo)
  const prices = await priceTokensViaPool(rpc, factory, tokenInfos, chainKey).catch(() => ({}));

  // 7.5 Histórico (depósitos/retiros/fees cobradas + fecha de minteo) vía Blockscout
  const histories = {};
  const histApi = chain.explorerApi || chain.blockscoutApi;
  if (histApi && !opts.skipHistory) {
    // Aerodrome (Base): el SUBGRAPH es la fuente PRIMARIA del histórico (fiable/instantáneo,
    // reemplaza el getLogs de Base flaky que hacía que la card no saliera en frío). getLogs queda
    // de fallback PER-POSICIÓN: si el subgraph cae o le falta alguna, esa posición usa getLogs.
    let aeroSub = {};
    if (opts.tag === "_aerodrome") {
      aeroSub = await fetchAeroHistoryFromSubgraph(rawPositions.map((r) => r.tokenId)).catch((e) => { console.warn("[aero-subgraph]", e?.message || e); return {}; });
    }
    await Promise.all(rawPositions.map(async (raw) => {
      const d0 = tokenInfos[raw.token0]?.decimals ?? 18;
      const d1 = tokenInfos[raw.token1]?.decimals ?? 18;
      if (aeroSub[String(raw.tokenId)]) {
        // Subgraph = fuente PRIMARIA de los TOTALES (dinero), pero trae events:[] y la
        // ficha se quedaba sin visor de depósitos/retiros. Con el almacén incremental
        // del Worker los getLogs por tokenId ya son baratos (delta tras la 1ª vez) →
        // se piden SOLO para los EVENTOS del visor, best-effort: si fallan, la card
        // sale igual (el race de 15s del llamador sigue protegiendo el conjunto).
        histories[raw.tokenId] = aeroSub[String(raw.tokenId)];
        try {
          const h = await fetchPositionHistory(histApi, nftMgr, raw.tokenId, d0, d1);
          if (h && h.events && h.events.length) histories[raw.tokenId] = { ...aeroSub[String(raw.tokenId)], events: h.events };
        } catch (e) { /* sin eventos para el visor; los totales del subgraph mandan */ }
        return;
      }
      try {
        let h = await fetchPositionHistory(histApi, nftMgr, raw.tokenId, d0, d1);
        // ¿Está ENTERO? La liquidez de la cadena tiene que ser Σ añadida − Σ retirada de sus
        // eventos. Si no, falta un Increase/Decrease (copia vieja del proxy, índice atrasado) y con
        // él se fabricaría PnL o, peor, principal contado como fees. Un reintento fresco; si sigue
        // sin cuadrar, `incompleta` (paso 8). Sin historial (mintTs) no hay nada que comprobar.
        if (h && h.mintTs && h.liqNeta != null && h.liqNeta !== String(raw.liquidity)) {
          const h2 = await fetchPositionHistory(histApi, nftMgr, raw.tokenId, d0, d1, true).catch(() => null);
          h = (h2 && h2.liqNeta === String(raw.liquidity)) ? h2 : { ...h, incompleta: true };
          if (h.incompleta) console.warn(`[evm-hist] #${raw.tokenId} (${chainKey}): historial INCOMPLETO — liquidez ${raw.liquidity} en la cadena, ${(h2 || h).liqNeta} según sus eventos → coste/PnL/IL/fees en pausa`);
        }
        histories[raw.tokenId] = h;
      }
      catch (e) { /* sin histórico para esta posición */ }
    }));
  }

  // 7.6 Coste real (base): cantidades depositadas valoradas al PRECIO DEL DÍA del depósito
  // (DefiLlama histórico). Así "coste" = lo que invertiste de verdad (no el valor HODL de hoy)
  // y el PnL queda ABSOLUTO, consistente con el motor de Solana. Si no hay precio histórico,
  // cae con gracia al valor HODL (comportamiento anterior, sin Δ-precio en el desglose).
  const costBases = {};
  const closePrices = {}; // tokenId -> {p0,p1} al DÍA DEL CIERRE (solo cerradas): congela HODL/retirado/IL
  const llamaChain = chain.llamaChain;
  if (llamaChain && !opts.skipHistory) {
    await Promise.all(rawPositions.map(async (raw) => {
      const h = histories[raw.tokenId];
      if (!h || !h.mintTs || !(h.deposited0 > 0 || h.deposited1 > 0)) return;
      const t0 = tokenInfos[raw.token0], t1 = tokenInfos[raw.token1];
      if (!t0 || !t1) return;
      const [px0, px1] = await Promise.all([
        h.deposited0 > 0 ? histPriceUSD(llamaChain, t0.id, h.mintTs) : Promise.resolve(0),
        h.deposited1 > 0 ? histPriceUSD(llamaChain, t1.id, h.mintTs) : Promise.resolve(0),
      ]);
      if (px0 != null && px1 != null) costBases[raw.tokenId] = h.deposited0 * px0 + h.deposited1 * px1;
      // Cerrada → precio del DÍA DEL CIERRE (último DecreaseLiquidity) para congelar HODL/retirado/IL:
      // el principal de una cerrada es realizado, no debe moverse con el mercado (igual que en HyperEVM).
      if (raw.liquidity === "0") {
        const decTs = (h.events || []).filter((e) => e.type === "dec").map((e) => e.ts).filter(Boolean);
        const closeTs = decTs.length ? Math.max(...decTs) : 0;
        if (closeTs) {
          const [c0, c1] = await Promise.all([histPriceUSD(llamaChain, t0.id, closeTs), histPriceUSD(llamaChain, t1.id, closeTs)]);
          if (c0 != null && c1 != null) closePrices[raw.tokenId] = { p0: c0, p1: c1 };
        }
      }
    })).catch(() => {});
  }

  // 8. Construir posiciones enriquecidas
  const now = Math.floor(Date.now() / 1000);
  const result = [];
  for (const raw of rawPositions) {
    const key = `${raw.token0}-${raw.token1}-${raw.fee}`;
    const poolAddr = poolKeyMap[key];
    if (!poolAddr || /^0x0+$/.test(poolAddr)) continue;
    const pool = poolStates[poolAddr];
    if (!pool) continue;

    const t0 = tokenInfos[raw.token0] || { id: raw.token0, symbol: "?", decimals: 18 };
    const t1 = tokenInfos[raw.token1] || { id: raw.token1, symbol: "?", decimals: 18 };
    const p0 = prices[raw.token0] || 0;
    const p1 = prices[raw.token1] || 0;
    const closed = raw.liquidity === "0";

    const cur = getAmountsFromLiquidity(raw.liquidity, pool.tick, raw.tickLower, raw.tickUpper, t0.decimals, t1.decimals);
    const currentValueUSD = cur.amount0 * p0 + cur.amount1 * p1;

    // tokensOwed = fees settled pero no cobradas (el backfill RPC añadirá las no settled)
    const owed0 = bigIntToDecimal(raw.tokensOwed0, t0.decimals);
    const owed1 = bigIntToDecimal(raw.tokensOwed1, t1.decimals);

    // Histórico (si lo hay): depósitos, retiros, fees cobradas y fecha real de minteo
    const hist = histories[raw.tokenId];
    // Historial que no cuadra con la liquidez de la cadena (ver 7.5): solo se usa su fecha de
    // apertura (el mint es su evento más viejo); nada de lo que dependa de él se enseña ni se suma.
    const incompleta = !!(hist && hist.incompleta);
    const hOk = incompleta ? null : hist;
    let depositedUSD, withdrawnUSD, feesCollectedUSD, openedAt, ageDays, hodlUSD, ilUSD, ilPct, pnlUSD, apr;
    if (incompleta) {
      depositedUSD = currentValueUSD; withdrawnUSD = 0; feesCollectedUSD = 0;
      openedAt = hist.mintTs; ageDays = Math.max((now - openedAt) / 86400, 1 / 24); hodlUSD = currentValueUSD;
      ilUSD = null; ilPct = null; pnlUSD = null; apr = null;
    } else if (hist && hist.mintTs) {
      // Cerrada → congelar HODL/retirado al precio del CIERRE (cp); abierta → precio actual (p0/p1).
      const cp = closed ? closePrices[raw.tokenId] : null;
      const hp0 = cp ? cp.p0 : p0, hp1 = cp ? cp.p1 : p1;
      hodlUSD = hist.deposited0 * hp0 + hist.deposited1 * hp1;   // HODL: depositado a precio de hoy (abierta) o del cierre (cerrada)
      withdrawnUSD = hist.withdrawn0 * hp0 + hist.withdrawn1 * hp1;
      feesCollectedUSD = hist.collectedFees0 * hp0 + hist.collectedFees1 * hp1; // (lo sobreescribe el valor realizable en enrichRealizableFeesEVM)
      const cb = costBases[raw.tokenId];
      depositedUSD = (cb != null && cb > 0) ? cb : hodlUSD;    // COSTE real (precio del día del depósito); fallback a HODL si no hay histórico
      openedAt = hist.mintTs;
      ageDays = Math.max((now - openedAt) / 86400, 1 / 24);
      ilUSD = (currentValueUSD + withdrawnUSD) - hodlUSD;      // LP vs holdear (cerrada: todo congelado al cierre)
      ilPct = hodlUSD > 0 ? (ilUSD / hodlUSD) * 100 : 0;
      pnlUSD = currentValueUSD + withdrawnUSD + feesCollectedUSD - depositedUSD; // vs COSTE (absoluto), igual que Solana
      apr = depositedUSD > 0 ? (feesCollectedUSD / depositedUSD) * (365 / ageDays) * 100 : 0;
    } else {
      depositedUSD = currentValueUSD; withdrawnUSD = 0; feesCollectedUSD = 0;
      openedAt = now - 86400; ageDays = 1; hodlUSD = currentValueUSD;
      ilUSD = null; ilPct = 0; pnlUSD = null; apr = 0;
    }

    // raw compatible con backfillUncollectedFromRPC + computeUncollectedFees
    const fakeRaw = {
      id: raw.tokenId.toString(),
      liquidity: raw.liquidity,
      tickLower: raw.tickLower,
      tickUpper: raw.tickUpper,
      feeGrowthInside0LastX128: raw.feeGrowthInside0LastX128,
      feeGrowthInside1LastX128: raw.feeGrowthInside1LastX128,
      depositedToken0: hOk ? String(hOk.deposited0) : "0", depositedToken1: hOk ? String(hOk.deposited1) : "0",
      withdrawnToken0: hOk ? String(hOk.withdrawn0) : "0", withdrawnToken1: hOk ? String(hOk.withdrawn1) : "0",
      collectedFeesToken0: hOk ? String(hOk.collectedFees0) : "0", collectedFeesToken1: hOk ? String(hOk.collectedFees1) : "0",
      transaction: { timestamp: String(openedAt) },
      pool: {
        id: poolAddr, feeTier: String(raw.fee),
        tick: String(pool.tick), sqrtPrice: pool.sqrtPriceX96,
        token0Price: "0", token1Price: "0", totalValueLockedUSD: "0",
        feeGrowthGlobal0X128: pool.feeGrowthGlobal0X128,
        feeGrowthGlobal1X128: pool.feeGrowthGlobal1X128,
        token0: { id: t0.id, symbol: t0.symbol, name: t0.symbol, decimals: String(t0.decimals), derivedETH: "0" },
        token1: { id: t1.id, symbol: t1.symbol, name: t1.symbol, decimals: String(t1.decimals), derivedETH: "0" },
      },
    };

    result.push({
      id: raw.tokenId.toString(),
      chainKey,
      nftId: raw.tokenId.toString(),
      poolId: poolAddr,
      feeTier: raw.fee,
      token0: { ...t0, priceUSD: p0 },
      token1: { ...t1, priceUSD: p1 },
      tick: pool.tick, tickLower: raw.tickLower, tickUpper: raw.tickUpper,
      inRange: inRange(pool.tick, raw.tickLower, raw.tickUpper),
      closed,
      liquidity: raw.liquidity,
      amounts: cur,
      currentValueUSD,
      depositedUSD,
      withdrawnUSD,
      feesUSD: feesCollectedUSD,      // fees cobradas reconstruidas del histórico
      uncollected: null,             // backfillUncollectedFromRPC lo calculará
      uncollectedUSD: null,
      feesTotalUSD: feesCollectedUSD + owed0 * p0 + owed1 * p1,
      hodlUSD,
      pnlUSD,
      ilUSD,
      ilPct,
      apr,
      ageDays,
      openedAt,
      deposited0: hOk ? hOk.deposited0 : 0,
      deposited1: hOk ? hOk.deposited1 : 0,
      // cantidades de fees cobradas por token (NETAS de principal). Para el valor
      // realizable se agrupan como un cobro único en openedAt (los eventos col
      // crudos incluyen principal, así que no sirven por evento).
      collectedFees0: hOk ? hOk.collectedFees0 : 0,
      collectedFees1: hOk ? hOk.collectedFees1 : 0,
      raw: fakeRaw,
      _rpcOnly: true, // marca para el UI
      _histIncompleta: incompleta,
      // serie temporal (depósitos + fees) reconstruida de eventos para el histórico
      timelineSeries: hOk && hOk.events ? buildTimelineFromEvents(hOk.events, t0.decimals, t1.decimals, p0, p1) : null,
      // eventos crudos inc/dec/col para el acordeón de logs (HyperEVM no tiene
      // subgraph → eventLogHTML los clasifica vía classifyRpcEvents en vez de
      // classifyEvents(snapshots)).
      _rpcEvents: hist && hist.events ? hist.events : null,
    });
  }
  if (opts.tag) for (const r of result) { r[opts.tag] = true; if (opts.stakedSet) r.staked = opts.stakedSet.has(r.id); }
  return result;
}

// Detecta posiciones Aerodrome Slipstream (CL) en Base, INCLUIDAS las stakeadas en el
// gauge (el NFT lo tiene el gauge → no salen por balanceOf). Descubre los tokenIds que el
// owner recibió (logs Transfer to=owner, igual que las quemadas) y se queda con: las que
// siguen en su wallet (ownerOf==owner) o las stakeadas por él (ownerOf==gauge del pool &&
// stakedContains). Reutiliza el enriquecimiento V3 vía fetchPositionsFromRPCDirect.
async function fetchAerodromePositions(owner) {
  const chainKey = "base";
  const A = AERODROME[chainKey];
  const chain = state.chains[chainKey];
  if (!A || !chain || !(state.selectedChains || []).includes(chainKey)) return [];
  const rpc = chain.rpcUrls || [chain.rpcUrl];
  const apiBase = chain.explorerApi || chain.blockscoutApi;
  const ownerLc = owner.toLowerCase();
  const ownerTopic = encodeAddr32(owner);
  // 1) Descubrir tokenIds. (a) getLogs Transfer(to=owner) → capta STAKEADAS (el NFT lo
  // tiene el gauge). Robusto: explorerFetch (proxy/thirdweb) y si falla/vacío → Blockscout
  // DIRECTO (CORS abierto; verificado que sí indexa el mint, aunque getLogs de Base por el
  // proxy no tenga failover). (b) balanceOf+enum → las que siguen en wallet (RPC fiable).
  const ids = new Set();
  const qs = `module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=${A.nftMgr}&topic0=${EV_ERC721_TRANSFER}&topic2=0x${ownerTopic}&topic0_2_opr=and`;
  const parseLogs = (j) => { if (j && Array.isArray(j.result)) for (const l of j.result) { const t3 = (l.topics && l.topics[3]) || ""; if (/^0x[0-9a-fA-F]+$/.test(t3)) { try { ids.add(BigInt(t3).toString()); } catch (e) {} } } };
  // getLogs Transfer(to=owner) → capta STAKEADAS. DIRECTO a Blockscout (CORS abierto, rápido;
  // el getLogs de Base por el proxy no tiene failover y reventaba el análisis). Probamos el
  // blockscoutApi de la config Y la URL canónica de Base de respaldo (por si difieren).
  // Blockscout de Base falla de forma intermitente ("Something went wrong", status 0).
  // Reintentamos hasta 3 veces, pero SOLO mientras no haya respuesta VÁLIDA: una respuesta
  // ok (status 1 con logs, o "no records" = sin posiciones) NO se reintenta → no ralentiza
  // las wallets sin Aerodrome. El fallo real (status 0 + "went wrong" / HTTP error) sí.
  // Probamos AMBAS instancias cada intento (canónica base.blockscout.com primero — verificada
  // que sí indexa; chain.blockscoutApi a veces devuelve válido-vacío y NO debe cortar la otra).
  // Reintentamos hasta 3x SOLO si alguna FALLA (status 0 "went wrong" / HTTP error); si TODAS
  // responden válido (con o sin logs) cortamos → no ralentiza wallets sin Aerodrome.
  // Alchemy getAssetTransfers PRIMERO (FIABLE, full-chain, ~400ms): los ERC721 del NPM que RECIBIÓ
  // el owner → tokenIds (capta TODAS, incl. stakeadas, que el NFT lo tiene el gauge). Es la
  // herramienta correcta para queries por owner; sin la limitación de ventana del parche anterior y
  // sin esperar al Blockscout lento. Si llena ids, el bucle Blockscout de abajo se salta (!ids.size).
  let discoveryOk = false;
  try {
    const tr = await alchemyTransfers("base", { toAddress: owner, contractAddresses: [A.nftMgr], category: ["erc721"] });
    if (tr) { discoveryOk = true; for (const t of tr) { const id = t.erc721TokenId; if (id) { try { ids.add(BigInt(id).toString()); } catch (e) {} } } }
  } catch (e) {}
  // fallo ≠ vacío (lección v344): si Alchemy FALLÓ (null) el bucle Blockscout corre
  // igualmente — sin los Transfer(to=owner) las STAKEADAS (su NFT lo tiene el gauge,
  // el enum de wallet no las ve) desaparecerían de la card en plena tormenta de 429.
  for (let attempt = 0; attempt < 3 && !discoveryOk && !ids.size; attempt++) {
    let allValid = true;
    for (const apiUrl of [A.blockscout, chain.blockscoutApi]) {
      if (!apiUrl || ids.size) continue;
      try {
        const r = await fetchWithTimeout(`${apiUrl}?${qs}`, {}, { timeoutMs: 6000, tries: 1 });
        const j = await r.json();
        const noRecords = j && j.status === "0" && /no (records|logs)/i.test(j.message || "");
        if (r.ok && j && (j.status === "1" || noRecords)) parseLogs(j);
        else allValid = false;
      } catch (e) { allValid = false; }
    }
    if (allValid) break;
  }
  try {
    const balHex = await rpcEthCall(rpc, A.nftMgr, SEL_BALANCE_OF + ownerTopic);
    const bal = (balHex && balHex !== "0x") ? Number(decU(balHex, 0)) : 0;
    if (bal) (await Promise.all(Array.from({ length: bal }, (_, i) => rpcEthCall(rpc, A.nftMgr, SEL_TOKEN_BY_INDEX + ownerTopic + encodeU32(i)).then((h) => decU(h, 0).toString()).catch(() => null)))).filter(Boolean).forEach((x) => ids.add(x));
  } catch (e) {}
  if (!ids.size) return [];
  const keep = [], stakedSet = new Set(), earnedById = {}, gaugeById = {};
  await Promise.all([...ids].map(async (id) => {
    try {
      // ownerOf y positions(id) solo dependen del id → juntas (una ida menos en la
      // cadena por id; en Base el RPC va justo de rate limit durante el análisis).
      const [oh, ph] = await Promise.all([
        rpcEthCall(rpc, A.nftMgr, SEL_OWNER_OF + encodeU32(id)),
        rpcEthCall(rpc, A.nftMgr, SEL_POSITIONS_NFT + encodeU32(id)).catch(() => null),
      ]);
      const curOwner = ("0x" + (oh || "").slice(-40)).toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(curOwner) || /^0x0+$/.test(curOwner)) return;
      if (curOwner === ownerLc) { keep.push(id); return; } // en wallet (sin stakear)
      // Posible stakeada: pool del NFT → gauge del pool → ¿lo stakeó este owner?
      if (!ph) return;
      const raw = decodeRawPos(ph, BigInt(id));
      if (!raw || raw.liquidity === "0") return;
      const poolH = await rpcEthCall(rpc, A.factory, SEL_GET_POOL_CL + encodeAddr32(raw.token0) + encodeAddr32(raw.token1) + encodeU32(raw.fee));
      const pool = "0x" + (poolH || "").slice(-40);
      if (/^0x0+$/.test(pool)) return;
      // gauge por pool: casi-inmutable → memo AUTO-VALIDADO: solo vale si coincide con
      // el poseedor vivo del NFT (curOwner); si no coincide, se relee y se actualiza.
      let gauge = immGet("gauge", `${chainKey}:${pool}`);
      if (gauge !== curOwner) {
        const gh = await rpcEthCall(rpc, A.voter, SEL_GAUGES + encodeAddr32(pool));
        gauge = ("0x" + (gh || "").slice(-40)).toLowerCase();
        if (!/^0x0+$/.test(gauge)) immSet("gauge", `${chainKey}:${pool}`, gauge);
      }
      if (/^0x0+$/.test(gauge) || gauge !== curOwner) return; // el NFT no está en el gauge de su pool
      // stakedContains, la bóveda de Revert y earned dependen solo del gauge → una tanda.
      // earned se pide especulativamente (barato) y solo se GUARDA si la posición es nuestra.
      const [sc, vh, eh] = await Promise.all([
        rpcEthCall(rpc, gauge, SEL_STAKED_CONTAINS + ownerTopic + encodeU32(id)),
        A.revertVault ? rpcEthCall(rpc, A.revertVault, SEL_OWNER_OF + encodeU32(id)).catch(() => null) : Promise.resolve(null),
        rpcEthCall(rpc, gauge, SEL_EARNED + ownerTopic + encodeU32(id)).catch(() => null),
      ]);
      let mine = sc && sc !== "0x" && decU(sc, 0) === 1n; // lo stakeó el owner directamente
      if (!mine && A.revertVault) {
        // Stakeada vía la bóveda de Revert: el gauge registra como staker al proxy de Revert
        // (no al owner) → stakedContains(owner)=0. Confirmamos propiedad con V3Vault.ownerOf(id)==owner.
        mine = vh && vh !== "0x" && ("0x" + vh.slice(-40)).toLowerCase() === ownerLc;
      }
      if (!mine) return; // ni lo stakeó el owner ni es suyo vía la bóveda de Revert
      keep.push(id); stakedSet.add(String(id)); gaugeById[String(id)] = gauge;
      try { earnedById[String(id)] = (eh && eh !== "0x") ? Number(decU(eh, 0)) / 1e18 : 0; } catch (e) {}
    } catch (e) {}
  }));
  if (!keep.length) return [];
  // El enriquecimiento histórico (getLogs de Base, reconstruye coste/IL/PnL/fees/logs del NPM)
  // EN FRÍO tarda ~20-30s. Antes esto iba en una sola llamada con histórico ON y, si el race de
  // 30s del llamador la cortaba, se perdía la CARD ENTERA — síntoma: "Aerodrome no sale en el 1er
  // análisis, solo en el 2º" (cuando el histórico ya está en _histCache). Para que la card
  // APAREZCA SIEMPRE en frío: intentamos con histórico (timeout 15s); si no llega, reintentamos
  // SIN histórico (rápido, solo RPC: valor/rango/AERO). La card sale sin coste/IL/PnL esa vez, y
  // el histórico —que sigue corriendo y cacheándose en background— sale completo en el siguiente
  // análisis / auto-refresh. En caliente la 1ª gana el race y la card sale completa de una.
  const rpcOpts = { tokenIds: keep, nftMgr: A.nftMgr, factory: A.factory, getPoolSel: SEL_GET_POOL_CL, tag: "_aerodrome", stakedSet };
  // El precio del AERO no depende de las posiciones → se lanza YA y se espera al final
  // (antes se pedía tras el race y sumaba su latencia a la cola).
  const aeroPxPromise = getAeroPriceUSD().catch(() => null);
  let positions = await Promise.race([
    fetchPositionsFromRPCDirect(owner, chainKey, rpcOpts).catch(() => null),
    new Promise((res) => setTimeout(() => res(null), 15000)),
  ]);
  if (!positions || !positions.length) {
    positions = await fetchPositionsFromRPCDirect(owner, chainKey, { ...rpcOpts, skipHistory: true }).catch(() => []);
  }
  if (!positions.length) return [];
  // AERO: reclamable (gauge.earned) + ya reclamado (transfers AERO del gauge → owner, Alchemy) + precio.
  // Stakeada, el AERO es el rendimiento real (las trading fees van a los votantes), así que lo metemos
  // en fees/APR/PnL en applyAerodromeAeroAsFees() tras el cálculo estándar (que si no lo pisaría).
  const aeroPx = await aeroPxPromise;
  // Los transfers de AERO cobrado (uno por posición stakeada) son independientes
  // entre posiciones → en paralelo. Y fallo ≠ vacío (lección v344, cazado EN VIVO:
  // un cobro de 0,1775 AERO de la mañana salía como "$0 cobradas" porque Alchemy
  // devolvía null en tormenta de 429 y `(tr || [])` lo convertía en "nunca cobró").
  // Capas: (1) Alchemy → (2) tokentx del explorer filtrado gauge→owner (ruta
  // distinta; validada en vivo durante la tormenta) → (3) último-bueno persistido.
  // El historial de cobros es append-only: el LKG nunca inventa, solo envejece.
  await Promise.all(positions.map(async (p) => {
    p.aeroClaimable = earnedById[p.id] || 0;
    p.gaugeAddr = gaugeById[p.id] || null;
    p._aeroPx = aeroPx;
    p.aeroClaimableUSD = aeroPx != null ? p.aeroClaimable * aeroPx : null;
    p._aeroClaimedRaw = [];
    if (p.staked && p.gaugeAddr && A.aero) {
      let claims = null;
      try {
        const tr = await alchemyTransfers("base", { fromAddress: p.gaugeAddr, toAddress: owner, contractAddresses: [A.aero], category: ["erc20"] });
        if (tr) claims = tr.map((t) => ({ v: t.value || 0, ts: Math.floor(new Date((t.metadata && t.metadata.blockTimestamp) || 0).getTime() / 1000) || 0, tx: t.hash || "" }));
      } catch (e) {}
      if (claims == null && apiBase) {
        try {
          const url = `${apiBase}?module=account&action=tokentx&address=${owner}&contractaddress=${A.aero}&startblock=0&endblock=latest&sort=asc`;
          const j = await explorerFetch(url).then((x) => x.json());
          if (Array.isArray(j.result)) {
            const gl = p.gaugeAddr.toLowerCase(), ol = owner.toLowerCase();
            claims = j.result
              .filter((t) => (t.from || "").toLowerCase() === gl && (t.to || "").toLowerCase() === ol)
              .map((t) => ({ v: Number(t.value) / 10 ** (parseInt(t.tokenDecimal) || 18), ts: parseInt(t.timeStamp) || 0, tx: t.hash || "" }));
          }
        } catch (e) {}
      }
      const lkgKey = `lp:aeroclaim:${chainKey}:${p.id}`;
      if (claims == null) {
        try { const lkg = JSON.parse(store.getItem(lkgKey) || "null"); if (Array.isArray(lkg)) { claims = lkg; p._aeroClaimedStale = true; } } catch (e) {}
      } else if (claims.length) {
        try { store.setItem(lkgKey, JSON.stringify(claims)); } catch (e) {}
      }
      p._aeroClaimedRaw = claims || [];
    }
  }));
  return positions;
}

// ============================================================================
// Position enrichment (computes metrics from raw subgraph data)
// ============================================================================

function enrichPosition(raw, ethPriceUSD, chainKey) {
  const pool = raw.pool;
  const t0 = pool.token0;
  const t1 = pool.token1;
  const dec0 = Number(t0.decimals);
  const dec1 = Number(t1.decimals);

  const tick = Number(pool.tick);
  // tickLower/tickUpper pueden venir como objeto { tickIdx } o como escalar
  const tickLower = Number(typeof raw.tickLower === "object" ? raw.tickLower.tickIdx : raw.tickLower);
  const tickUpper = Number(typeof raw.tickUpper === "object" ? raw.tickUpper.tickIdx : raw.tickUpper);

  const liquidity = raw.liquidity;
  const liqIsClosed = liquidity === "0" || liquidity === 0;

  // USD prices for each token (subgraph uses derivedETH + bundle.ethPriceUSD)
  const price0USD = Number(t0.derivedETH) * ethPriceUSD;
  const price1USD = Number(t1.derivedETH) * ethPriceUSD;

  // Current position composition
  const cur = getAmountsFromLiquidity(liquidity, tick, tickLower, tickUpper, dec0, dec1);
  const currentValueUSD = cur.amount0 * price0USD + cur.amount1 * price1USD;

  // Deposits / withdrawals / fees from subgraph (already decimal-adjusted)
  const deposited0 = Number(raw.depositedToken0);
  const deposited1 = Number(raw.depositedToken1);
  const withdrawn0 = Number(raw.withdrawnToken0);
  const withdrawn1 = Number(raw.withdrawnToken1);
  const fees0 = Number(raw.collectedFeesToken0);
  const fees1 = Number(raw.collectedFeesToken1);

  const depositedUSD = deposited0 * price0USD + deposited1 * price1USD;
  const withdrawnUSD = withdrawn0 * price0USD + withdrawn1 * price1USD;
  const feesUSD = fees0 * price0USD + fees1 * price1USD;

  // Fees no cobradas (claimable). Solo computable si el subgraph expone Tick.feeGrowthOutside*
  const uncollected = computeUncollectedFees(raw, dec0, dec1);
  const uncollectedUSD = uncollected ? uncollected.amount0 * price0USD + uncollected.amount1 * price1USD : null;
  const feesTotalUSD = feesUSD + (uncollectedUSD || 0);

  // HODL: si hubiéramos mantenido los tokens depositados al precio actual
  const hodlUSD = depositedUSD;

  // PnL neto (sin gas): valor actual + lo retirado + fees cobradas + fees pendientes − depositado
  const pnlUSD = currentValueUSD + withdrawnUSD + feesUSD + (uncollectedUSD || 0) - depositedUSD;

  // IL: comparación con HODL (no incluye fees, mide solo la pérdida del mecanismo LP)
  // Valor LP "puro" hoy = currentValue + withdrawn (sin fees)
  const lpValueNoFees = currentValueUSD + withdrawnUSD;
  const ilUSD = lpValueNoFees - hodlUSD;
  const ilPct = hodlUSD > 0 ? (ilUSD / hodlUSD) * 100 : 0;

  // APR estimado: (fees totales incluyendo pendientes) anualizadas / valor promedio
  const ageSec = Date.now() / 1000 - Number(raw.transaction.timestamp);
  const ageDays = Math.max(ageSec / 86400, 1 / 24);
  const aprBase = currentValueUSD > 0 ? currentValueUSD : depositedUSD;
  const apr = aprBase > 0 ? (feesTotalUSD / aprBase) * (365 / ageDays) * 100 : 0;
  const aprBaseUSD = aprBase || null; // recomputeAprLP() lo reescala al capital medio

  return {
    id: raw.id,
    chainKey,
    nftId: raw.id, // el id del subgraph V3 == tokenId del NFT
    poolId: pool.id,
    feeTier: Number(pool.feeTier),
    token0: { ...t0, priceUSD: price0USD },
    token1: { ...t1, priceUSD: price1USD },
    tick, tickLower, tickUpper,
    inRange: inRange(tick, tickLower, tickUpper),
    closed: liqIsClosed,
    liquidity,
    amounts: cur,
    currentValueUSD,
    depositedUSD,
    withdrawnUSD,
    feesUSD,
    uncollected,           // { amount0, amount1 } | null
    uncollectedUSD,        // number | null
    feesTotalUSD,          // cobradas + pendientes
    hodlUSD,
    pnlUSD,
    ilUSD,
    ilPct,
    apr,
    aprBaseUSD,
    ageDays,
    openedAt: Number(raw.transaction.timestamp),
    deposited0,
    deposited1,
    // cantidades de fees cobradas por token (para el valor realizable; buildPortfolioTimeline
    // afina con cobros reales por snapshot cuando los hay).
    collectedFees0: fees0,
    collectedFees1: fees1,
    raw,
  };
}

// ============================================================================
// Fetch orchestration
// ============================================================================

// ────────────────────────────────────────────────────────────────────────────
// Reconstrucción de posiciones QUEMADAS (NFT burned) — recupera sus fees cobradas.
// El descubrimiento normal (positions where owner) no las ve porque al quemar el
// owner pasa a 0x0. Enumeramos los tokenIds que el owner recibió (logs Transfer
// del explorer) y consultamos el subgraph por id_in SIN filtro de owner.
// ERC-721 Transfer(from,to,tokenId): misma firma que ERC-20 pero los 3 indexados → tokenId en topics[3].
const EV_ERC721_TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

async function fetchReceivedTokenIds(apiBase, nftMgr, owner) {
  const ownerTopic = "0x" + owner.toLowerCase().replace("0x", "").padStart(64, "0");
  const url = `${apiBase}?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=${nftMgr}&topic0=${EV_ERC721_TRANSFER}&topic2=${ownerTopic}&topic0_2_opr=and`;
  const r = await explorerFetch(url); const j = await r.json();
  const ids = new Set();
  if (Array.isArray(j.result)) for (const l of j.result) { const t3 = (l.topics && l.topics[3]) || ""; if (/^0x[0-9a-fA-F]+$/.test(t3)) { try { ids.add(BigInt(t3).toString()); } catch (e) {} } }
  return ids;
}

// Recalcula una cerrada reconstruida de subgraph a PRECIOS HISTÓRICOS (igual que HyperEVM):
// enrichPosition la dejó a precio de HOY. Trae el histórico on-chain (getLogs) para sacar la
// fecha de cierre (último decrease) y la de depósito (mint), y congela el PRINCIPAL:
//   coste = depósitos al precio del depósito · HODL/retirado = al precio del cierre · IL = retirado − HODL.
// Las fees las sigue afinando enrichRealizableFeesEVM (valor realizable). Best-effort: si falla, deja lo de enrichPosition.
async function freezeClosedSubgraphHistorical(p, chain) {
  const llamaChain = chain.llamaChain;
  if (!llamaChain || !chain.blockscoutApi || !chain.uniNftManager) return;
  const t0 = p.token0, t1 = p.token1;
  let hist;
  try { hist = await fetchPositionHistory(chain.blockscoutApi, chain.uniNftManager, p.nftId, Number(t0.decimals), Number(t1.decimals)); }
  catch (e) { return; }
  if (!hist || !hist.mintTs) return;
  const decTs = (hist.events || []).filter((e) => e.type === "dec").map((e) => e.ts).filter(Boolean);
  const closeTs = decTs.length ? Math.max(...decTs) : 0;
  // Precio al CIERRE (fallback: precio actual de la ficha si no hay histórico).
  let c0 = t0.priceUSD || 0, c1 = t1.priceUSD || 0;
  if (closeTs) {
    try { const [x0, x1] = await Promise.all([histPriceUSD(llamaChain, t0.id, closeTs), histPriceUSD(llamaChain, t1.id, closeTs)]); if (x0 != null) c0 = x0; if (x1 != null) c1 = x1; } catch (e) {}
  }
  // COSTE al precio del DEPÓSITO (mintTs).
  let coste = null;
  if (hist.deposited0 > 0 || hist.deposited1 > 0) {
    try {
      const [m0, m1] = await Promise.all([
        hist.deposited0 > 0 ? histPriceUSD(llamaChain, t0.id, hist.mintTs) : Promise.resolve(0),
        hist.deposited1 > 0 ? histPriceUSD(llamaChain, t1.id, hist.mintTs) : Promise.resolve(0),
      ]);
      if (m0 != null && m1 != null) coste = hist.deposited0 * m0 + hist.deposited1 * m1;
    } catch (e) {}
  }
  const cv = p.currentValueUSD || 0; // cerrada → 0
  p.hodlUSD = hist.deposited0 * c0 + hist.deposited1 * c1;
  p.withdrawnUSD = hist.withdrawn0 * c0 + hist.withdrawn1 * c1;
  p.feesUSD = hist.collectedFees0 * c0 + hist.collectedFees1 * c1; // baseline "al cobrar"; enrichRealizableFeesEVM lo afina al valor realizable
  p.depositedUSD = (coste != null && coste > 0) ? coste : p.hodlUSD;
  p.ilUSD = (cv + p.withdrawnUSD) - p.hodlUSD;
  p.ilPct = p.hodlUSD > 0 ? (p.ilUSD / p.hodlUSD) * 100 : 0;
  p.pnlUSD = cv + p.withdrawnUSD + p.feesUSD - p.depositedUSD;
  p.feesTotalUSD = p.feesUSD + (p.uncollectedUSD || 0);
  p.openedAt = hist.mintTs;
  p.closedAt = closeTs || null;
  // Cerrada → edad CONGELADA a su vida real (apertura→cierre) y APR de fees realizado
  // sobre esa vida: paridad con las abiertas (la ficha muestra fechas y APR/MPR).
  p.ageDays = Math.max((((closeTs || Date.now() / 1000)) - hist.mintTs) / 86400, 1 / 24);
  if (p.depositedUSD > 0 && p.ageDays) p.apr = (p.feesUSD / p.depositedUSD) * (365 / p.ageDays) * 100;
  // Amounts del histórico on-chain (getLogs) → coherente con HyperEVM y con el valor realizable de fees.
  p.deposited0 = hist.deposited0; p.deposited1 = hist.deposited1;
  p.collectedFees0 = hist.collectedFees0; p.collectedFees1 = hist.collectedFees1;
}

// Chains con subgraph + explorer (blockscoutApi): Ethereum/Arbitrum/Polygon/Base.
async function reconstructBurnedSubgraph(chainKey, owner, openIds) {
  const chain = state.chains[chainKey];
  if (!chain.blockscoutApi || !chain.uniNftManager || !chain.subgraphId) return [];
  let received;
  try { received = await fetchReceivedTokenIds(chain.blockscoutApi, chain.uniNftManager, owner); }
  catch (e) { console.warn(`[${chainKey}] recon getLogs:`, e.message); return []; }
  const candidates = [...received].filter((id) => !openIds.has(id));
  if (!candidates.length) return [];
  const variant = chain.schemaVariant || "eth";
  const tickField = chain.tickField || "object";
  const out = [];
  for (let i = 0; i < candidates.length; i += 200) {
    let data;
    try { data = await gql(chainKey, buildPositionsByIdsQuery(variant, tickField), { ids: candidates.slice(i, i + 200) }); }
    catch (e) { console.warn(`[${chainKey}] recon gql:`, e.message); continue; }
    const ethPriceUSD = Number(data.bundles?.[0]?.ethPriceUSD || 0);
    for (const raw of (data.positions || [])) {
      if (!/^0x0+$/.test(String(raw.owner || "").toLowerCase())) continue; // SOLO quemadas (owner 0x0); las vendidas/transferidas tienen otro owner
      try {
        const p = enrichPosition(raw, ethPriceUSD, chainKey); p.reconstructed = true; p.closed = true;
        await freezeClosedSubgraphHistorical(p, chain);
        // Quemada ⇒ pendientes 0 POR DEFINICIÓN (el burn del NPM exige tokensOwed=0).
        // Sin esto quedaban null (el backfill excluye reconstruidas) → la ficha decía "n/d".
        p.uncollected = { amount0: 0, amount1: 0 }; p.uncollectedUSD = 0; p.feesTotalUSD = p.feesUSD;
        out.push(p);
      } catch (e) {}
    }
  }
  if (out.length) console.log(`[evm-recon] ${chainKey}: ${out.length} posición(es) quemada(s) reconstruida(s)`);
  return out;
}

// HyperEVM (RPC-only, sin subgraph): best-effort. Los logs Increase/Decrease/Collect
// NO llevan las direcciones de los tokens → resolvemos el par parseando los Transfer
// ERC-20 (from=owner) de la 1ª tx de depósito. Si no se resuelve, se omite la posición.
async function reconstructBurnedHyperEVM(chainKey, owner, openIds) {
  const chain = state.chains[chainKey];
  if (!chain.blockscoutApi || !chain.nftManagerAddress || !chain.rpcUrl) return [];
  const nftMgr = chain.nftManagerAddress;
  const rpc = chain.rpcUrls || chain.rpcUrl;
  const rpcOne = typeof rpc === "string" ? rpc : (rpc[0] || chain.rpcUrl);
  let received;
  try { received = await fetchReceivedTokenIds(chain.blockscoutApi, nftMgr, owner); }
  catch (e) { console.warn(`[${chainKey}] recon getLogs:`, e.message); return []; }
  const candidates = [...received].filter((id) => !openIds.has(id)).slice(0, 40); // tope de seguridad
  if (!candidates.length) return [];
  const ownerTopic = "0x" + owner.toLowerCase().replace("0x", "").padStart(64, "0");
  // Candidatas en paralelo acotado (3 en vuelo): cada una encadena ~8 idas a
  // RPC/explorer y en serie el bucle dominaba el análisis de la chain. mapLimit
  // conserva el ORDEN de entrada → fichas/colores deterministas. Los `continue`
  // del bucle original son ahora `return null` (misma semántica best-effort).
  const results = await mapLimit(candidates, 3, async (tokenId) => {
    try {
      // 0) Cerrada ya reconstruida en un análisis anterior → servir del memo (un burn
      // es DEFINITIVO: fechas/rango/fees/APR congelados para siempre) refrescando solo
      // lo vivo: precios de los tokens (valor realizable) y tick actual de la pool.
      // Ahorra por cerrada: ~6 getLogs + recibo + ~10 idas RPC → 2 idas.
      const memoPos = immGet("recon", `${chainKey}:${tokenId}`);
      // Guarda de sanidad al LEER: una posición cerrada SIEMPRE retiró algo. Un memo con
      // withdrawnUSD 0 se grabó con el histórico INCOMPLETO (típico: se reconstruyó en el
      // mismo análisis en que se cerró, antes de que el explorer indexara el Decrease) y
      // pintaba IL −100% / PnL catastrófico. Se ignora y se rehace; si sale bien, se regraba.
      if (memoPos && memoPos.poolId && memoPos.token0 && memoPos.token1 && memoPos.withdrawnUSD > 0) {
        try {
          const [prices, s0H] = await Promise.all([
            priceTokensViaPool(rpc, chain.factoryAddress, {
              [memoPos.token0.id]: { symbol: memoPos.token0.symbol, decimals: memoPos.token0.decimals },
              [memoPos.token1.id]: { symbol: memoPos.token1.symbol, decimals: memoPos.token1.decimals },
            }, chainKey).catch(() => ({})),
            rpcEthCall(rpc, memoPos.poolId, "0x3850c7bd").catch(() => null),
          ]);
          if (prices[memoPos.token0.id] != null) memoPos.token0.priceUSD = prices[memoPos.token0.id];
          if (prices[memoPos.token1.id] != null) memoPos.token1.priceUSD = prices[memoPos.token1.id];
          if (s0H && s0H.length >= 2 + 128) memoPos.tick = Number(BigInt.asIntN(256, BigInt("0x" + s0H.slice(2 + 64, 2 + 128))));
        } catch (e) { /* precios/tick rancios mejor que re-reconstruir */ }
        return memoPos;
      }
      // ¿quemada? ownerOf revierte; si devuelve otra dirección → transferida/vendida → omitir.
      try {
        const oh = await rpcEthCall(rpc, nftMgr, "0x6352211e" + BigInt(tokenId).toString(16).padStart(64, "0"));
        if (!/^0x0+$/.test("0x" + (oh || "").slice(-40))) return null; // alguien la posee → no es burn nuestro
      } catch (e) { /* revert → quemada */ }
      // 1ª tx Increase → de su recibo sacamos la POOL (evento Mint de la pool V3, cuyo
      // emisor ES la propia pool) y leemos token0()/token1() directos. Robusto: la
      // resolución previa por "Transfer from owner" fallaba si un token llegaba vía
      // router/wrap (no directo del owner) → dejaba toks<2 y descartaba la posición.
      const h0 = await fetchPositionHistory(chain.blockscoutApi, nftMgr, tokenId, 18, 18);
      const incs = (h0.events || []).filter((e) => e.type === "inc").sort((a, b) => a.ts - b.ts);
      if (!incs.length || !incs[0].tx) return null;
      // La extracción del Mint (pool + rango) sale de un RECIBO — historia inmutable →
      // memo persistente por txHash; el fetch del recibo solo se paga una vez.
      let pool = null, tickLo = null, tickHi = null;
      const mintMemo = immGet("mint", `${chainKey}:${incs[0].tx}`);
      if (mintMemo && mintMemo.pool) {
        pool = mintMemo.pool; tickLo = mintMemo.tickLo; tickHi = mintMemo.tickHi;
      } else {
        const rcpt = await fetch(rpcOne, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [incs[0].tx] }) }).then((x) => x.json());
        for (const l of (rcpt?.result?.logs || [])) {
          if (((l.topics || [])[0] || "").toLowerCase() === EV_POOL_MINT) {
            pool = (l.address || "").toLowerCase();
            // El Mint de la pool V3 lleva el RANGO en los topics (int24 indexados, sign-extended
            // a 32 bytes): topics[2]=tickLower, topics[3]=tickUpper → la cerrada puede usar la
            // FICHA COMPLETA (rango incluido) como las abiertas, sin coste extra.
            try {
              if ((l.topics || []).length >= 4) {
                tickLo = Number(BigInt.asIntN(256, BigInt(l.topics[2])));
                tickHi = Number(BigInt.asIntN(256, BigInt(l.topics[3])));
              }
            } catch (e) {}
            break;
          }
        }
        if (pool) immSet("mint", `${chainKey}:${incs[0].tx}`, { pool, tickLo, tickHi });
      }
      if (!pool) return null; // no se localizó la pool en la tx → omitir
      // fee de la pool + tick ACTUAL (slot0) + token0/token1: independientes entre sí
      // → una sola tanda. fee/slot0 siguen siendo best-effort (null); sin token0/token1
      // no hay par → omitir (mismos descartes que en serie).
      const [ftH, s0H, t0H, t1H] = await Promise.all([
        rpcEthCall(rpc, pool, "0xddca3f43").catch(() => null),
        rpcEthCall(rpc, pool, "0x3850c7bd").catch(() => null),
        rpcEthCall(rpc, pool, SEL_TOKEN0_POOL).catch(() => null),
        rpcEthCall(rpc, pool, SEL_TOKEN1_POOL).catch(() => null),
      ]);
      let feeTier = null, tickNow = null;
      try { if (ftH) feeTier = String(decU(ftH, 0)); } catch (e) {}
      try { if (s0H && s0H.length >= 2 + 128) tickNow = Number(BigInt.asIntN(256, BigInt("0x" + s0H.slice(2 + 64, 2 + 128)))); } catch (e) {}
      if (!t0H || !t1H) return null;
      const a0 = ("0x" + t0H.slice(-40)).toLowerCase();
      const a1 = ("0x" + t1H.slice(-40)).toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(a0) || !/^0x[0-9a-f]{40}$/.test(a1)) return null; // par no resuelto → omitir
      const meta = async (a) => {
        const [sh, dh] = await Promise.all([rpcEthCall(rpc, a, SEL_SYMBOL).catch(() => null), rpcEthCall(rpc, a, SEL_DECIMALS).catch(() => null)]);
        let sym = a.slice(0, 6), dec = 18;
        try { if (sh) sym = decABIString(sh) || sym; } catch (e) {}
        try { if (dh) dec = Number(decU(dh, 0)); } catch (e) {}
        return { symbol: sym, decimals: dec };
      };
      const [t0, t1] = await Promise.all([meta(a0), meta(a1)]);
      // hist (con los decimales reales) y precios actuales no dependen entre sí → en paralelo
      let [hist, prices] = await Promise.all([
        fetchPositionHistory(chain.blockscoutApi, nftMgr, tokenId, t0.decimals, t1.decimals),
        priceTokensViaPool(rpc, chain.factoryAddress, { [a0]: { symbol: t0.symbol, decimals: t0.decimals }, [a1]: { symbol: t1.symbol, decimals: t1.decimals } }, chainKey).catch(() => ({})),
      ]);
      // Quemada → su liquidez es 0: Σ añadida − Σ retirada de sus eventos tiene que dar 0. Si no,
      // al historial le falta un Decrease y su Collect contaría PRINCIPAL como fees → reintento
      // fresco; si sigue sin cuadrar, se omite esta vez (y no llega al memo de abajo).
      if (hist.liqNeta != null && hist.liqNeta !== "0") {
        const h2 = await fetchPositionHistory(chain.blockscoutApi, nftMgr, tokenId, t0.decimals, t1.decimals, true).catch(() => null);
        if (!h2 || h2.liqNeta !== "0") { console.warn(`[evm-recon] #${tokenId} (${chainKey}): historial INCOMPLETO (liquidez neta ${(h2 || hist).liqNeta} ≠ 0) → se omite hasta que cuadre`); return null; }
        hist = h2;
      }
      const p0 = prices[a0] || 0, p1 = prices[a1] || 0;
      // Posición CERRADA → congelar la valoración al DÍA DEL CIERRE (último DecreaseLiquidity),
      // NO al precio de hoy: el PnL/IL de una cerrada es realizado y no debe moverse con el mercado.
      const lc = chain.llamaChain;
      const decTs = (hist.events || []).filter((e) => e.type === "dec").map((e) => e.ts).filter(Boolean);
      const closeTs = decTs.length ? Math.max(...decTs) : ((hist.events || []).reduce((m, e) => Math.max(m, e.ts || 0), 0) || null);
      let pc0 = p0, pc1 = p1;   // precios al CIERRE (fallback al actual si no hay histórico)
      // Precios al CIERRE y al DÍA DEL DEPÓSITO: dos grupos independientes → en paralelo,
      // cada uno con su fallback de siempre (precio actual / HODL respectivamente).
      const [closePx, mintPx] = await Promise.all([
        (async () => {
          try {
            if (lc && closeTs) return await Promise.all([histPriceUSD(lc, a0, closeTs), histPriceUSD(lc, a1, closeTs)]);
          } catch (e) { /* fallback precio actual */ }
          return null;
        })(),
        (async () => {
          try {
            if (lc && hist.mintTs && (hist.deposited0 > 0 || hist.deposited1 > 0)) {
              return await Promise.all([
                hist.deposited0 > 0 ? histPriceUSD(lc, a0, hist.mintTs) : Promise.resolve(0),
                hist.deposited1 > 0 ? histPriceUSD(lc, a1, hist.mintTs) : Promise.resolve(0),
              ]);
            }
          } catch (e) { /* fallback HODL */ }
          return null;
        })(),
      ]);
      if (closePx) {
        if (closePx[0] != null) pc0 = closePx[0];
        if (closePx[1] != null) pc1 = closePx[1];
      }
      const feesUSD = hist.collectedFees0 * pc0 + hist.collectedFees1 * pc1;     // fees a precio de CIERRE
      const hodlUSD = hist.deposited0 * pc0 + hist.deposited1 * pc1;             // HODL: depósitos a precio de CIERRE
      const withdrawnUSD = hist.withdrawn0 * pc0 + hist.withdrawn1 * pc1;        // retirado a precio de CIERRE
      // COSTE real: depósitos a su precio del DÍA DEL DEPÓSITO (mintTs) vía DefiLlama; fallback a HODL.
      // Igual que las posiciones abiertas → la ficha de la cerrada muestra coste·HODL·PnL·IL coherentes.
      let depositedUSD = hodlUSD;
      if (mintPx && mintPx[0] != null && mintPx[1] != null) {
        const cb = hist.deposited0 * mintPx[0] + hist.deposited1 * mintPx[1];
        if (cb > 0) depositedUSD = cb;
      }
      const ilUSD = withdrawnUSD - hodlUSD;                                // cerrada: lo retirado vs haber holdeado (al cierre)
      const ilPct = hodlUSD > 0 ? (ilUSD / hodlUSD) * 100 : 0;
      const pnlUSD = withdrawnUSD + feesUSD - depositedUSD;                // realizado, vs COSTE (congelado al cierre)
      // Duración REAL (apertura→cierre, congelada) y APR de fees realizado sobre esa vida:
      // paridad con las abiertas (la ficha muestra APR/MPR también en cerradas).
      const durDays = (hist.mintTs && closeTs && closeTs > hist.mintTs) ? Math.max((closeTs - hist.mintTs) / 86400, 1 / 24) : null;
      const aprReal = (durDays && depositedUSD > 0) ? (feesUSD / depositedUSD) * (365 / durDays) * 100 : null;
      const pos = {
        id: String(tokenId), chainKey, nftId: String(tokenId), poolId: pool,
        reconstructed: true, closed: true, inRange: false,
        // priceUSD = precio ACTUAL (no el de cierre) a propósito: la cerrada participa en el cálculo de fees
        // REALIZABLES (enrichRealizableFeesEVM) igual que las abiertas → fees idle a precio de hoy + lo swapeado a
        // su USDC real. HODL/IL/retirado y coste SÍ quedan congelados al cierre (pc0/pc1 y mintTs); solo fees+PnL realizable.
        token0: { id: a0, symbol: t0.symbol, decimals: t0.decimals, priceUSD: p0 },
        token1: { id: a1, symbol: t1.symbol, decimals: t1.decimals, priceUSD: p1 },
        tick: tickNow, tickLower: tickLo, tickUpper: tickHi, feeTier,
        amounts: { amount0: 0, amount1: 0 }, liquidity: "0",
        // Quemada ⇒ pendientes 0 POR DEFINICIÓN (burn exige tokensOwed=0); null hacía
        // que la ficha mostrara "n/d" (el backfill excluye reconstruidas a propósito).
        currentValueUSD: 0, feesUSD, uncollected: { amount0: 0, amount1: 0 }, uncollectedUSD: 0,
        feesTotalUSD: feesUSD, depositedUSD, withdrawnUSD,
        // cantidades de fees por token (NETAS) → valor realizable (enrichRealizableFeesEVM)
        collectedFees0: hist.collectedFees0, collectedFees1: hist.collectedFees1,
        hodlUSD, ilUSD, ilPct, pnlUSD, apr: aprReal,
        // Cerrada → la EDAD se congela a su vida real (apertura→cierre), no sigue creciendo
        ageDays: durDays != null ? durDays : (hist.mintTs ? Math.max(0, (Date.now() / 1000 - hist.mintTs) / 86400) : 0),
        openedAt: hist.mintTs || 0, closedAt: closeTs || null, _rpcOnly: true,
        // `raw` mínimo con el shape del subgraph: la FICHA COMPLETA lo lee en "▾ detalles"
        // (depositado/retirado/fees por token). Sin él, positionCard revienta.
        raw: {
          depositedToken0: String(hist.deposited0), depositedToken1: String(hist.deposited1),
          withdrawnToken0: String(hist.withdrawn0), withdrawnToken1: String(hist.withdrawn1),
          collectedFeesToken0: String(hist.collectedFees0), collectedFeesToken1: String(hist.collectedFees1),
          transaction: { timestamp: String(hist.mintTs || 0) },
        },
      };
      // Un burn es definitivo → memo persistente de la cerrada ENTERA, pero SOLO si la
      // reconstrucción quedó completa (pool + cierre + eventos); una parcial (explorer
      // caído a mitad) debe re-intentarse en el siguiente análisis, no quedar grabada.
      // Solo se congela una reconstrucción COMPLETA: con evento de retirada real y
      // valor retirado > 0 (además de apertura y cierre). Sin eso, el histórico aún
      // no está entero → mejor rehacerla en el siguiente análisis que grabar la mentira.
      const huboRetirada = (hist.events || []).some((e) => e.type === "dec");
      if (closeTs && hist.mintTs && huboRetirada && withdrawnUSD > 0) immSet("recon", `${chainKey}:${tokenId}`, pos);
      return pos;
    } catch (e) { return null; /* best-effort: omitir esta candidata */ }
  });
  const out = results.filter(Boolean);
  if (out.length) console.log(`[evm-recon] ${chainKey} (HyperEVM): ${out.length} quemada(s) reconstruida(s)`);
  return out;
}

async function fetchAllPositions(address) {
  const tasks = state.selectedChains.map(async (chainKey) => {
    const chain = state.chains[chainKey];
    // Modo RPC-directo para redes sin subgraph público (ej. HyperEVM)
    if (chain.nftManagerAddress) {
      if (!chain.rpcUrl) return { __skipped: true, chainKey, reason: "sin RPC configurado" };
      try {
        const open = await fetchPositionsFromRPCDirect(address, chainKey);
        const arr = Array.isArray(open) ? open : [];
        // Reconstruir quemadas (best-effort) de esta chain RPC-only → fees cobradas.
        const openIds = new Set(arr.map((p) => String(p.nftId)));
        const recon = await reconstructBurnedHyperEVM(chainKey, address, openIds).catch(() => []);
        return arr.concat(recon);
      } catch (e) {
        console.error(`[${chainKey}]`, e);
        return { __error: e.message, chainKey };
      }
    }
    if (!chain.subgraphId) {
      return { __skipped: true, chainKey, reason: "sin subgraph configurado" };
    }
    try {
      const variant = chain.schemaVariant || "eth";
      const tickField = chain.tickField || "object";
      const data = await gql(chainKey, buildPositionsQuery(variant, tickField), { owner: address.toLowerCase() });
      const ethPriceUSD = Number(data.bundles?.[0]?.ethPriceUSD || 0);
      const open = data.positions.map((p) => enrichPosition(p, ethPriceUSD, chainKey));
      // Reconstruir posiciones quemadas (NFT burned) de esta chain → fees cobradas.
      const openIds = new Set(open.map((p) => String(p.id)));
      const recon = await reconstructBurnedSubgraph(chainKey, address, openIds).catch(() => []);
      return open.concat(recon);
    } catch (e) {
      console.error(`[${chainKey}]`, e);
      // Fallback RPC-directo si el subgraph cae (p.ej. Base: "bad indexers" de The Graph):
      // descubre las posiciones V3 leyendo el NFT manager por RPC, sin depender de The Graph.
      if (chain.uniNftManager && chainTieneRpc(chainKey) && UNIV3_FACTORY[chainKey]) {
        try {
          const open = await fetchPositionsFromRPCDirect(address, chainKey);
          if (Array.isArray(open)) {
            console.warn(`[${chainKey}] subgraph caído → fallback RPC-directo: ${open.length} posiciones`);
            return open;
          }
        } catch (e2) { console.error(`[${chainKey}] fallback RPC-directo:`, e2); }
      }
      return { __error: e.message, chainKey };
    }
  });
  const results = await Promise.all(tasks);
  const positions = [];
  const errors = [];
  const skipped = [];
  for (const r of results) {
    if (Array.isArray(r)) positions.push(...r);
    else if (r && r.__error) errors.push(r);
    else if (r && r.__skipped) skipped.push(r);
  }
  return { positions, errors, skipped };
}

async function fetchSnapshotsForChart(positions) {
  // top 5 posiciones por valor actual para no saturar
  const top = [...positions].sort((a, b) => b.currentValueUSD - a.currentValueUSD).slice(0, 5);
  const tasks = top.map(async (p) => {
    try {
      const data = await gql(p.chainKey, SNAPSHOTS_QUERY, { positionId: p.id });
      return { position: p, snapshots: data.positionSnapshots };
    } catch (e) {
      console.warn("snapshots failed", p.id, e);
      return { position: p, snapshots: [] };
    }
  });
  return Promise.all(tasks);
}

// ============================================================================
// DefiLlama historical prices — fallback cuando tokenDayDatas del subgraph
// no tiene datos (subgraphs antiguos, o tokens sin liquidez tracked en V3).
// ============================================================================
// API: POST https://coins.llama.fi/batchHistorical
//   body: { coins: { "<chain>:<addr>": [ts1, ts2, ...] }, searchWidth: "600" }
//   resp: { coins: { "<chain>:<addr>": { prices: [{ timestamp, price }] } } }
// Free, sin auth. searchWidth=600s busca el precio más cercano dentro de
// ±10min del timestamp pedido.
const DEFILLAMA_CHAIN_PREFIX = {
  ethereum: "ethereum",
  arbitrum: "arbitrum",
  optimism: "optimism",
  polygon: "polygon",
  base: "base",
  bnb: "bsc", // DefiLlama usa "bsc" para Binance Smart Chain
  // hyperevm: no soportado por DefiLlama en este momento
};

async function fetchDefiLlamaPrices(chainKey, tokenIds, dates) {
  const out = {};
  const prefix = DEFILLAMA_CHAIN_PREFIX[chainKey];
  if (!prefix) return out;
  const toks = tokenIds.filter(Boolean).map((t) => t.toLowerCase());
  if (!toks.length || !dates.length) return out;

  // GET /prices/historical/{timestamp}/{coins} — single timestamp, multiple
  // coins por request. El batch POST devolvía 400 con cualquier formato que
  // probamos (la API parece haber cambiado de forma silenciosa). Este
  // endpoint GET es público, simple, devuelve { coins: { "<chain>:<addr>":
  // { price, decimals, symbol, timestamp, confidence } } } y funciona
  // perfectamente (verificado con curl manual).
  //
  // Una request por fecha. Paralelizamos 3 a la vez para no hacer
  // stampede a la API.
  const coinsParam = toks.map((t) => `${prefix}:${t}`).join(",");
  const limit = 3;
  let firstFail = null;
  for (let i = 0; i < dates.length; i += limit) {
    const batch = dates.slice(i, i + limit);
    await Promise.all(batch.map(async (date) => {
      try {
        const res = await fetch(`https://coins.llama.fi/prices/historical/${date}/${coinsParam}?searchWidth=4h`);
        if (!res.ok) {
          if (!firstFail) firstFail = `HTTP ${res.status}`;
          return;
        }
        const data = await res.json();
        for (const [coinKey, info] of Object.entries(data.coins || {})) {
          const tok = (coinKey.split(":")[1] || "").toLowerCase();
          const v = Number(info?.price);
          if (isFinite(v)) out[`${tok}:${date}`] = v;
        }
      } catch (e) {
        if (!firstFail) firstFail = e?.message || String(e);
      }
    }));
  }
  if (firstFail && Object.keys(out).length === 0) {
    console.warn(`[defillama] ${chainKey}: ${firstFail}`);
  }
  return out;
}

// ── Indicador idle ("¿buen momento para pasar a USDC?") — EVM ────────────────
// entryPx = precio medio de entrada (coste base histórico de los depósitos, precio
// DefiLlama al minteo) + range30d (serie de 30d de DefiLlama, 1 llamada/token). Se
// adjuntan a state.idleTokens; la UI compartida (shell.js) pinta badge + termómetro.
// Nativos (ETH/HYPE, addr 0x0) y HyperEVM no están en DefiLlama → se omiten (degrada
// limpio: si falta la entrada sale solo el termómetro y viceversa).
const _evmRange30dCache = new Map();
// Rango 30d por clave DefiLlama (`${chain}:${addr}` para ERC-20, `coingecko:${id}`
// para nativos). 1 llamada/clave, cacheada por día. Devuelve {min,max}|null.
async function defiLlamaRange30d(coinKey) {
  if (!coinKey) return null;
  const cacheKey = `${coinKey}:${Math.floor(Date.now() / 86400000)}`;
  if (_evmRange30dCache.has(cacheKey)) return _evmRange30dCache.get(cacheKey);
  let res = null;
  try {
    const start = Math.floor(Date.now() / 1000) - 30 * 86400;
    const r = await fetch(`https://coins.llama.fi/chart/${coinKey}?start=${start}&span=30&period=1d&searchWidth=600`);
    if (r.ok) {
      const j = await r.json();
      const c = j && j.coins && j.coins[coinKey];
      const series = c && c.prices;
      if (Array.isArray(series)) {
        const vals = series.map((p) => p && p.price).filter((v) => typeof v === "number" && isFinite(v) && v > 0);
        if (vals.length >= 2) res = { min: Math.min(...vals), max: Math.max(...vals) };
      }
    }
  } catch (e) { res = null; }
  _evmRange30dCache.set(cacheKey, res);
  return res;
}

function _isStableEVMSym(sym) {
  const s = (sym || "").toUpperCase();
  return s.startsWith("USD") || s.startsWith("EUR") || ["DAI", "FRAX", "MIM", "TUSD", "LUSD", "GUSD", "USDD"].includes(s);
}
// Nativos por símbolo → id de CoinGecko (DefiLlama acepta `coingecko:<id>`), para
// que ETH/HYPE/BNB/POL idle tengan termómetro aunque no estén en DefiLlama por addr.
const _NATIVE_CG = { ETH: "ethereum", WETH: "ethereum", HYPE: "hyperliquid", BNB: "binancecoin", WBNB: "binancecoin", POL: "polygon-ecosystem-token", MATIC: "matic-network", AVAX: "avalanche-2" };
// Token envuelto del nativo por chain (lowercase) — para anclar la "entrada" del
// idle NATIVO (ETH/HYPE, addr 0x0) a la entrada del wrapped (WETH/WHYPE) que sí
// depositan las posiciones; son el mismo activo 1:1.
const _WRAPPED_NATIVE = { ethereum: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", arbitrum: "0x82af49447d8a07e3bd95bd0d56f35241523fbab1", optimism: "0x4200000000000000000000000000000000000006", base: "0x4200000000000000000000000000000000000006", polygon: "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270", bnb: "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c", hyperevm: "0x5555555555555555555555555555555555555555" };
// id de CoinGecko del NATIVO por chain — para el precio HISTÓRICO del wrapped-native
// (WHYPE/WETH) en chains que DefiLlama no cubre por dirección (HyperEVM) → la entrada.
const _NATIVE_CG_BY_CHAIN = { ethereum: "ethereum", arbitrum: "ethereum", optimism: "ethereum", base: "ethereum", polygon: "polygon-ecosystem-token", bnb: "binancecoin", hyperevm: "hyperliquid" };
// Tokens "proxy"/bridged por SÍMBOLO → id de CoinGecko, para histórico (entrada +
// rango 30d) en chains que DefiLlama no cubre por dirección. Pensado para los
// tokens "Unit" de HyperEVM (UETH=ETH, UBTC=BTC, USOL=SOL): 1:1 con el activo real.
// Solo se usa como FALLBACK cuando no hay precio por dirección (→ no afecta a chains
// con DefiLlama, donde el lookup por addr resuelve primero).
const _PROXY_CG_BY_SYMBOL = { UETH: "ethereum", UBTC: "bitcoin", USOL: "solana" };
// Precio histórico de un nativo vía DefiLlama por clave coingecko (chains sin soporte
// por dirección, p.ej. HyperEVM → coingecko:hyperliquid). 0 si falla.
async function defiLlamaHistCoingecko(cgId, ts) {
  try {
    const r = await fetch(`https://coins.llama.fi/prices/historical/${ts}/coingecko:${cgId}?searchWidth=4h`);
    if (!r.ok) return 0;
    const j = await r.json();
    const v = j && j.coins && j.coins[`coingecko:${cgId}`] && j.coins[`coingecko:${cgId}`].price;
    return (typeof v === "number" && isFinite(v)) ? v : 0;
  } catch (e) { return 0; }
}

async function enrichIdleIndicatorsEVM(owner) {
  const idle = state.idleTokens || [];
  if (!idle.length) return;
  // 1) Precio medio de ENTRADA por token desde los depósitos de las posiciones,
  //    a precio histórico DefiLlama del minteo. Usa p.deposited0/1 + p.openedAt →
  //    cubre RPC-direct Y subgraph (Arbitrum/Base), sin depender de explorerApi.
  const entryAgg = {}; // `${chainKey}:${addrLower}` -> {usd, amt}
  for (const p of (state.positions || [])) {
    if (p._lending || p._curve || p.reconstructed || !p.openedAt) continue;
    if (!(p.deposited0 > 0) && !(p.deposited1 > 0)) continue;
    const onLlama = !!DEFILLAMA_CHAIN_PREFIX[p.chainKey];
    const px = onLlama ? await fetchDefiLlamaPrices(p.chainKey, [p.token0.id, p.token1.id], [p.openedAt]).catch(() => ({})) : {};
    const wrapped = (_WRAPPED_NATIVE[p.chainKey] || "").toLowerCase();
    const cgNative = _NATIVE_CG_BY_CHAIN[p.chainKey];
    let cgHist; // precio histórico del nativo (coingecko), perezoso
    const add = async (tk, amt) => {
      if (!(amt > 0) || !tk || !tk.id) return;
      const addr = tk.id.toLowerCase();
      let hp = onLlama ? px[`${addr}:${p.openedAt}`] : 0;
      // Fallback: el wrapped-native en chains sin DefiLlama por dirección (p.ej. WHYPE
      // en HyperEVM) usa el histórico del nativo vía coingecko → habilita "vs entrada".
      if (!(hp > 0) && addr === wrapped && cgNative) {
        if (cgHist === undefined) cgHist = await defiLlamaHistCoingecko(cgNative, p.openedAt);
        hp = cgHist;
      }
      // Fallback: tokens "Unit" de HyperEVM (UETH/UBTC/USOL) → histórico vía coingecko
      // del activo real (1:1) → habilita "vs entrada" aunque DefiLlama no los tenga.
      if (!(hp > 0)) {
        const cgP = _PROXY_CG_BY_SYMBOL[(tk.symbol || "").toUpperCase()];
        if (cgP) hp = await defiLlamaHistCoingecko(cgP, p.openedAt);
      }
      if (!(hp > 0)) return;
      const k = `${p.chainKey}:${addr}`;
      const a = entryAgg[k] || (entryAgg[k] = { usd: 0, amt: 0 });
      a.usd += amt * hp; a.amt += amt;
    };
    await add(p.token0, p.deposited0); await add(p.token1, p.deposited1);
  }
  // 2) Adjuntar entryPx + range30d a los idle no-stable con valor. Nativos
  //    (ETH/HYPE/…) usan clave coingecko: para el rango (no tienen entrada).
  for (const t of idle) {
    if (_isStableEVMSym(t.symbol) || (t.valueUSD || 0) < 0.05) continue;
    const addr = (t.address || "").toLowerCase();
    const isNative = !addr || /^0x0+$/.test(addr) || t.native;
    let coinKey = null;
    if (isNative) {
      const cg = _NATIVE_CG[(t.symbol || "").toUpperCase()];
      if (cg) coinKey = `coingecko:${cg}`;
      // ETH/HYPE nativo ≈ su wrapped (WETH/WHYPE, 1:1): si depositaste el wrapped
      // en una posición, ancla la "entrada" del idle nativo a esa entrada.
      const wrapped = _WRAPPED_NATIVE[t.chain];
      if (wrapped) { const ea = entryAgg[`${t.chain}:${wrapped}`]; if (ea && ea.amt > 0 && ea.usd > 0) t.entryPx = ea.usd / ea.amt; }
    } else {
      const prefix = DEFILLAMA_CHAIN_PREFIX[t.chain];
      if (prefix) coinKey = `${prefix}:${addr}`;
      // Fallback termómetro: el WRAPPED-native (WHYPE) en chains que DefiLlama no
      // cubre por dirección (HyperEVM) usa la clave coingecko del nativo, igual que
      // el nativo (HYPE). Si no, WHYPE se quedaba sin rango 30d aunque HYPE sí.
      if (!coinKey && addr === (_WRAPPED_NATIVE[t.chain] || "").toLowerCase()) {
        const cg = _NATIVE_CG_BY_CHAIN[t.chain];
        if (cg) coinKey = `coingecko:${cg}`;
      }
      // Fallback termómetro para tokens "Unit" de HyperEVM (UETH/UBTC/USOL) por símbolo.
      if (!coinKey) {
        const cgP = _PROXY_CG_BY_SYMBOL[(t.symbol || "").toUpperCase()];
        if (cgP) coinKey = `coingecko:${cgP}`;
      }
      const ea = entryAgg[`${t.chain}:${addr}`];
      if (ea && ea.amt > 0 && ea.usd > 0) t.entryPx = ea.usd / ea.amt;
    }
    if (coinKey) { const rg = await defiLlamaRange30d(coinKey).catch(() => null); if (rg) t.range30d = rg; }
  }
}

// ============================================================================
// FEES COBRADAS A VALOR REALIZABLE (parte A wallet + parte B por posición)
// ============================================================================
// Modelo (igual que Solana): el valor de las fees cobradas de un token =
//   · lo que SIGUES teniendo idle  → a precio de HOY
//   · lo que VENDISTE a un stable  → al precio del día del swap (el USDC recibido)
// FIFO por token: los cobros (collect) alimentan el inventario; los swaps
// token→stable lo consumen (topado a lo cobrado, para que vender principal no
// infle las fees); el resto se valora a precio actual. Sustituye al feesUSD
// actual (que el subgraph valora "al cobrar" y HyperEVM "a hoy").

// Valora el inventario de fees de un token combinando cobros y swaps a stable.
function valueRealizableFeesForToken(events, currentPrice) {
  // Orden temporal; a igualdad de ts, prioridad collect(0) → swap(1) → deposit(2) para que
  // un cobro + recompound en la MISMA tx primero LLENE el inventario y luego lo consuma.
  const _rank = { collect: 0, swap: 1, deposit: 2 };
  const rk = (e) => (_rank[e.type] != null ? _rank[e.type] : 9);
  const evs = events.slice().sort((a, b) => ((a.ts || 0) - (b.ts || 0)) || (rk(a) - rk(b)));
  let inv = 0, realized = 0;
  for (const e of evs) {
    if (e.type === "collect") inv += e.amount;
    else if (e.type === "deposit") {
      // COMPOUND: re-depositar la fee al pool es una REALIZACIÓN al precio de ESE día. A
      // partir de ahí el token vive DENTRO de la posición → su recorrido lo capta
      // currentValue−depositado, NO la línea de fees (evita el doble cómputo de la
      // revalorización). Sin precio histórico del día: no consumir (queda a spot, sin regresión).
      if (e.priceAtTs == null) continue;
      const part = Math.min(e.amount, inv);
      if (part > 0) realized += part * e.priceAtTs;
      inv -= part;
    } else if (e.type === "swap" && e.amount > 0) { // venta token→stable
      const feePart = Math.min(e.amount, inv);
      if (feePart > 0) realized += feePart * (e.usdcOut / e.amount);
      inv -= feePart;
    }
  }
  return realized + inv * (currentPrice || 0);
}

// Detecta swaps token→stable del histórico COMPLETO de transfers ERC-20 del owner
// (Blockscout v2), agrupando por tx: si en una tx el owner ENVÍA un fee-token y
// RECIBE neto un stable → venta de ese token a USDC al precio de ese día.
// Devuelve { [addrLower]: [{ amountIn, usdcOut, ts }] }. Solo chains con blockscoutApi.
async function fetchOwnerSwapsEVM(chainKey, owner, feeTokenSet) {
  const c = state.chains[chainKey];
  if (!c || !c.blockscoutApi || !feeTokenSet || !feeTokenSet.size) return {};
  const ownerL = owner.toLowerCase();
  const MAX_PAGES = 20; // tope para acotar coste; se avisa si se trunca
  const base = `${c.blockscoutApi}/v2/addresses/${owner}/token-transfers?type=ERC-20`;
  let url = base;
  const byTx = new Map(); // txHash -> { ts, delta:{addr:amount}, sym:{addr:symbol} }
  let truncated = false;
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const r = await explorerFetch(url);
      if (!r.ok) break;
      const j = await r.json();
      const items = j.items || [];
      for (const it of items) {
        const tk = it.token || {};
        const addr = (tk.address || tk.address_hash || "").toLowerCase();
        if (!addr) continue;
        const dec = Number(tk.decimals || 0);
        const rawVal = (it.total && it.total.value != null) ? it.total.value : it.value;
        if (rawVal == null) continue;
        let amt;
        try { amt = bigIntToDecimal(BigInt(rawVal), dec); } catch { amt = Number(rawVal) / 10 ** dec; }
        if (!isFinite(amt) || amt === 0) continue;
        const from = ((it.from && (it.from.hash || it.from)) || "").toLowerCase();
        const to = ((it.to && (it.to.hash || it.to)) || "").toLowerCase();
        const dir = (to === ownerL) ? 1 : (from === ownerL ? -1 : 0);
        if (!dir) continue;
        const txHash = it.tx_hash || it.transaction_hash || it.hash;
        if (!txHash) continue;
        let e = byTx.get(txHash);
        if (!e) { e = { ts: 0, delta: {}, sym: {} }; byTx.set(txHash, e); }
        e.delta[addr] = (e.delta[addr] || 0) + dir * amt;
        e.sym[addr] = tk.symbol || "";
        const ts = it.timestamp ? Math.floor(new Date(it.timestamp).getTime() / 1000) : 0;
        if (ts && (!e.ts || ts < e.ts)) e.ts = ts;
      }
      const np = j.next_page_params;
      if (!np) break;
      if (page === MAX_PAGES - 1) { truncated = true; break; }
      url = `${base}&${new URLSearchParams(np).toString()}`;
    }
  } catch (e) { console.warn(`[realizable-evm] transfers ${chainKey}:`, e?.message || e); }
  if (truncated) console.warn(`[realizable-evm] ${chainKey}: histórico de transfers truncado a ${MAX_PAGES} págs; algún swap antiguo de fees podría no detectarse.`);
  // ── LIMITACIONES CONOCIDAS del modelo realizable (documentadas para el futuro) ──
  // El COMPOUND a la MISMA posición (re-depositar la fee vía IncreaseLiquidity top-up) SÍ se
  // capta: esos depósitos CONSUMEN el inventario de fees al precio del día del depósito
  // (realización), así su revalorización posterior la cuenta currentValue−depositado y NO se
  // duplica en la línea de fees (ver valueRealizableFeesForToken + depositsByTok). Lo que AÚN
  // queda "retenido a precio de HOY" (sin realización porque el owner no RECIBE stable neto):
  //   1) ABRIR una posición NUEVA con la fee, o MOVERLA a OTRA WALLET: no recibes stable y el
  //      depósito de APERTURA se excluye del compound (no se distingue de capital fresco) → la
  //      fee sigue valorada a precio de hoy en ESTA wallet. Si la vendes desde la otra wallet,
  //      este análisis no lo ve.
  //   2) Swaps cuyo leg sea el NATIVO (ETH→…) no son transfers ERC-20 → no se ven.
  // MEJORA FUTURA: (a) lista de "direcciones propias" → transfers a ellas = movimiento
  // interno; (b) detección de compound a posición NUEVA (hoy solo top-ups a la existente).
  const swaps = {};
  for (const [, e] of byTx) {
    let stableIn = 0;
    for (const a in e.delta) if (_isStableEVMSym(e.sym[a]) && e.delta[a] > 0) stableIn += e.delta[a];
    if (stableIn <= 0) continue;
    let bestAddr = null, bestOut = 0;
    for (const a in e.delta) {
      if (_isStableEVMSym(e.sym[a])) continue;
      const out = -e.delta[a];
      if (out > 0 && feeTokenSet.has(a) && out > bestOut) { bestOut = out; bestAddr = a; }
    }
    if (bestAddr) (swaps[bestAddr] = swaps[bestAddr] || []).push({ amountIn: bestOut, usdcOut: stableIn, ts: e.ts });
  }
  return swaps;
}

// Parte A (total wallet) + parte B (por posición: reescribe feesUSD y recalcula
// PnL/APR). Debe ejecutarse DESPUÉS de buildPortfolioTimeline (que fija feesUSD).
// Aerodrome STAKEADA: el rendimiento son emisiones de AERO, no trading fees (esas van a los votantes
// veAERO → la app no las puede leer, salían n/d). Metemos el AERO reclamable (pendientes) y el ya
// reclamado DESDE que se abrió la posición (cobradas) en las métricas de fees → APR/MPR/PnL reflejan
// el rendimiento real. Corre DESPUÉS de enrichRealizableFeesEVM (que reescribe feesUSD) para no ser pisado.
// Factor de TIEMPO del capital de una LP: capital medio / capital final.
//
// El APR dividía las fees entre el capital de HOY, así que añadir liquidez hundía el
// número sin que el pool hubiera cambiado de ritmo. (El comentario original del cálculo
// ya decía "/ valor promedio" — la intención estaba; la implementación usaba el actual.)
//
// Se devuelve un FACTOR sin unidades a propósito, no un importe: multiplicando la base que
// ya usaba cada cálculo se corrige el reparto en el tiempo SIN cambiar lo que esa base
// significa. Con un solo depósito el factor es 1 y el APR no se mueve ni un decimal; si
// hoy triplicas el capital, el factor es ~1/3 y el APR deja de estar diluido.
//
// Los dos términos se miden con la misma vara (los tokens de cada movimiento al precio de
// hoy), así que la vara se cancela en la división. Los movimientos son los mismos que pinta
// el visor de la ficha (cash flows: nunca los cobros de fees).
function factorCapitalMedioLP(p, hastaTs) {
  if (!p || p._lending) return null;
  const dec0 = Number(p.token0 && p.token0.decimals), dec1 = Number(p.token1 && p.token1.decimals);
  let evs = null;
  try {
    evs = (p._snapshots && p._snapshots.length)
      ? classifyEvents(p._snapshots)
      : ((p._rpcEvents && p._rpcEvents.length) ? classifyRpcEvents(p._rpcEvents, dec0, dec1) : null);
  } catch (e) { return null; }
  const flujos = (evs || []).filter((e) => e && (e.type === "deposit" || e.type === "withdraw") && e.ts > 0)
    .slice().sort((a, b) => a.ts - b.ts);
  if (flujos.length < 2) return 1; // un solo movimiento: no hay nada que ponderar
  const px0 = Number(p.token0 && p.token0.priceUSD) || 0;
  const px1 = Number(p.token1 && p.token1.priceUSD) || 0;
  if (!(px0 > 0) && !(px1 > 0)) return null;
  const desde = flujos[0].ts;
  const total = hastaTs - desde;
  if (!(total > 0)) return null;
  let dentro = 0, area = 0, prev = desde;
  for (const e of flujos) {
    const t = Math.min(e.ts, hastaTs);
    area += dentro * Math.max(0, t - prev);
    prev = t;
    const usd = (Number(e.amount0) || 0) * px0 + (Number(e.amount1) || 0) * px1;
    dentro += (e.type === "deposit" ? usd : -usd);
    if (dentro < 0) dentro = 0; // históricos incompletos: no hay capital negativo
  }
  area += dentro * Math.max(0, hastaTs - prev);
  if (!(dentro > 0)) return null;          // acabó a cero (cerrada): no hay factor que aplicar
  const f = (area / total) / dentro;
  return (f > 0 && isFinite(f)) ? f : null;
}

// Repaso final: corrige el APR de las LP por el reparto del capital en el tiempo. Se hace
// al FINAL —y no en cada sitio donde se calcula— porque los eventos y las fees realizables
// se rellenan en pasadas posteriores; aquí ya está todo. Multiplicar la base es exacto sin
// tocar el numerador: apr = num / base, luego apr_nuevo = apr_viejo / factor.
function recomputeAprLP(positions, nowTs) {
  const now = nowTs || Math.floor(Date.now() / 1000);
  let n = 0;
  for (const p of positions || []) {
    if (!p || p._lending || p.closed || p.apr == null || !(p.aprBaseUSD > 0)) continue;
    const f = factorCapitalMedioLP(p, now);
    if (!(f > 0) || Math.abs(f - 1) < 0.005) continue;   // sin datos o sin efecto: se queda igual
    p.aprBaseUSD = p.aprBaseUSD * f;
    p.apr = p.apr / f;
    p._aprCapMedio = true;                               // la ficha lo cuenta en el tooltip
    n++;
  }
  if (n) console.log(`[apr-medio] ${n} posicion(es) de liquidez con APR corregido por capital medio`);
}

function applyAerodromeAeroAsFees(positions) {
  for (const p of positions || []) {
    if (!p._aerodrome || !p.staked || p._aeroPx == null) continue;
    const pend = p.aeroClaimableUSD || 0;
    const claimed = (p._aeroClaimedRaw || []).filter((x) => !p.openedAt || x.ts >= p.openedAt).reduce((s, x) => s + x.v, 0) * p._aeroPx;
    p.feesUSD = claimed;                          // cobradas = AERO ya reclamado (desde openedAt)
    p.uncollected = { amount0: 0, amount1: 0 };   // no null → la ficha muestra "pendientes"
    p.uncollectedUSD = pend;                      // pendientes = AERO reclamable
    p.feesTotalUSD = claimed + pend;
    if (!p._histIncompleta) { // sin coste demostrado, PnL y APR se quedan "—" (ver backfillUncollectedFromRPC)
      p.pnlUSD = (p.currentValueUSD || 0) + (p.withdrawnUSD || 0) + claimed + pend - (p.depositedUSD || 0);
      const base = (p.currentValueUSD || 0) > 0 ? p.currentValueUSD : (p.depositedUSD || 0);
      p.apr = base > 0 && p.ageDays > 0 ? (p.feesTotalUSD / base) * (365 / p.ageDays) * 100 : 0;
      p.aprBaseUSD = base || null;
    }
    p.rewardKind = "AERO";                        // la ficha etiqueta las fees como AERO
  }
}

async function enrichRealizableFeesEVM(owner) {
  state._feesRealizableUSD = null;
  const positions = (state.positions || []).filter((p) => !p._lending && !p._curve);
  if (!positions.length) return;
  // 1) Precio HOY + símbolo por token (clave chainKey:addr)
  const priceByTok = {}, symByTok = {};
  for (const p of positions) {
    for (const t of [p.token0, p.token1]) {
      if (!t || !t.id) continue;
      const k = `${p.chainKey}:${t.id.toLowerCase()}`;
      if (priceByTok[k] == null && typeof t.priceUSD === "number") priceByTok[k] = t.priceUSD;
      if (!symByTok[k]) symByTok[k] = t.symbol || "";
    }
  }
  // 2) Fees cobradas por token (wallet) + asegurar _feeAmtByToken por posición.
  //    Cobros reales (subgraph con snapshots) o lump en openedAt (resto / HyperEVM).
  const feeCollectsByTok = {}; // k -> [{amount, ts}]
  const depositsByTok = {};    // k -> [{amount, ts, priceAtTs}]  top-ups al pool = candidatos a COMPOUND
  for (const p of positions) {
    if (!p._feeAmtByToken) {
      const m = {};
      if ((p.collectedFees0 || 0) > 0 && p.token0?.id) m[p.token0.id.toLowerCase()] = p.collectedFees0;
      if ((p.collectedFees1 || 0) > 0 && p.token1?.id) m[p.token1.id.toLowerCase()] = p.collectedFees1;
      p._feeAmtByToken = m;
    }
    let collects = p._feeCollects;
    if (!collects || !collects.length) {
      collects = [];
      const ts = p.openedAt || 0;
      for (const addr in p._feeAmtByToken) collects.push({ addr, amount: p._feeAmtByToken[addr], ts });
    }
    for (const c of collects) (feeCollectsByTok[`${p.chainKey}:${c.addr}`] = feeCollectsByTok[`${p.chainKey}:${c.addr}`] || []).push({ amount: c.amount, ts: c.ts });
    // Depósitos al pool (top-ups) por token → candidatos a COMPOUND. Se EXCLUYE el de
    // apertura (i=0, mint): no puede ser compound (aún no había fees que reinvertir).
    let _deps = [];
    if (p._rpcEvents && p._rpcEvents.length) {
      const _d0 = Number(p.token0?.decimals || 0), _d1 = Number(p.token1?.decimals || 0);
      const incs = p._rpcEvents.filter((e) => e.type === "inc").sort((a, b) => a.ts - b.ts);
      for (let i = 1; i < incs.length; i++) {
        const e = incs[i];
        const a0 = Number(e.a0) / 10 ** _d0, a1 = Number(e.a1) / 10 ** _d1;
        if (a0 > 0 && p.token0?.id) _deps.push({ addr: p.token0.id.toLowerCase(), amount: a0, ts: e.ts });
        if (a1 > 0 && p.token1?.id) _deps.push({ addr: p.token1.id.toLowerCase(), amount: a1, ts: e.ts });
      }
    } else if (p._depEvents && p._depEvents.length) {
      const ds = [...p._depEvents].sort((a, b) => a.ts - b.ts);
      for (let i = 1; i < ds.length; i++) _deps.push(ds[i]);
    }
    for (const d of _deps) (depositsByTok[`${p.chainKey}:${d.addr}`] = depositsByTok[`${p.chainKey}:${d.addr}`] || []).push({ amount: d.amount, ts: d.ts });
  }
  // 3) Swaps token→stable por chain (solo con blockscoutApi)
  const chains = [...new Set(positions.map((p) => p.chainKey))];
  const swapsByTok = {};
  await Promise.all(chains.map(async (chainKey) => {
    const c = state.chains[chainKey];
    if (!c || !c.blockscoutApi) return;
    const feeSet = new Set();
    for (const k in feeCollectsByTok) {
      if (!k.startsWith(chainKey + ":")) continue;
      if (!_isStableEVMSym(symByTok[k])) feeSet.add(k.slice(chainKey.length + 1));
    }
    if (!feeSet.size) return;
    const sw = await fetchOwnerSwapsEVM(chainKey, owner, feeSet).catch(() => ({}));
    for (const addr in sw) swapsByTok[`${chainKey}:${addr}`] = sw[addr];
  }));
  // 3.5) Precio histórico del DÍA de cada depósito (para valorar el COMPOUND al precio de
  //      ENTONCES, no a spot). Solo tokens NO estables. Subgraph tokenDayDatas + fallback DefiLlama.
  await Promise.all(chains.map(async (chainKey) => {
    const need = {}; // token -> Set(días)
    for (const k in depositsByTok) {
      if (!k.startsWith(chainKey + ":")) continue;
      if (_isStableEVMSym(symByTok[k])) continue; // estables a $1: el compound no las distorsiona
      const addr = k.slice(chainKey.length + 1);
      for (const d of depositsByTok[k]) (need[addr] = need[addr] || new Set()).add(Math.floor(d.ts / 86400) * 86400);
    }
    const toks = Object.keys(need);
    if (!toks.length) return;
    const days = [...new Set(toks.flatMap((t) => [...need[t]]))];
    let prices = await fetchTokenDayPrices(chainKey, toks, days).catch(() => ({}));
    const complete = toks.every((t) => [...need[t]].every((day) => `${t}:${day}` in prices));
    if (!complete) {
      const llama = await fetchDefiLlamaPrices(chainKey, toks, days).catch(() => ({}));
      for (const kk in llama) if (!(kk in prices)) prices[kk] = llama[kk];
    }
    for (const k in depositsByTok) {
      if (!k.startsWith(chainKey + ":")) continue;
      const addr = k.slice(chainKey.length + 1);
      for (const d of depositsByTok[k]) {
        const v = prices[`${addr}:${Math.floor(d.ts / 86400) * 86400}`];
        if (v != null && isFinite(v)) d.priceAtTs = v;
      }
    }
  }));
  // 4) Valor realizable por token
  const realizableByTok = {}, collectedTotalByTok = {};
  for (const k in feeCollectsByTok) {
    collectedTotalByTok[k] = feeCollectsByTok[k].reduce((s, c) => s + c.amount, 0);
    let v;
    if (_isStableEVMSym(symByTok[k])) { v = collectedTotalByTok[k]; } // stable ≈ $1
    else {
      const events = [];
      for (const c of feeCollectsByTok[k]) events.push({ type: "collect", amount: c.amount, ts: c.ts });
      for (const d of (depositsByTok[k] || [])) events.push({ type: "deposit", amount: d.amount, ts: d.ts, priceAtTs: d.priceAtTs });
      for (const s of (swapsByTok[k] || [])) events.push({ type: "swap", amount: s.amountIn, usdcOut: s.usdcOut, ts: s.ts });
      v = valueRealizableFeesForToken(events, priceByTok[k] || 0);
    }
    realizableByTok[k] = v;
  }
  // 5) Re-atribuir por posición + recomputar PnL/APR
  for (const p of positions) {
    if (!p._feeAmtByToken || !Object.keys(p._feeAmtByToken).length) continue;
    let rf = 0, any = false;
    for (const addr in p._feeAmtByToken) {
      const k = `${p.chainKey}:${addr}`;
      const tot = collectedTotalByTok[k];
      if (tot > 0) { rf += (p._feeAmtByToken[addr] / tot) * (realizableByTok[k] || 0); any = true; }
    }
    if (!any) continue;
    p._feesAtCollectUSD = p.feesUSD; // referencia "al cobrar" para el tooltip
    p.feesUSD = rf;
    p.feesCollectedUSD = rf; // shim para shell.js
    p._feesRealizable = true;
    const pend = p.uncollectedUSD || 0;
    p.feesTotalUSD = rf + pend;
    // Recalcular PnL/APR SOLO si ya tenían valor fiable. Las reconstruidas quemadas
    // de HyperEVM dejan PnL como estaba (null): su depo/retiro es aproximado.
    if (p.pnlUSD != null) {
      p.pnlUSD = (p.currentValueUSD || 0) + (p.withdrawnUSD || 0) + rf + pend - (p.depositedUSD || 0);
      const aprBase = p.depositedUSD > 0 ? p.depositedUSD : (p.currentValueUSD || 0);
      if (p.ageDays && aprBase > 0) { p.apr = ((rf + pend) / aprBase) * (365 / p.ageDays) * 100; p.aprBaseUSD = aprBase; }
    }
  }
  // 6) Total wallet = Σ fees (realizable donde se pudo, original donde no)
  state._feesRealizableUSD = positions.reduce((s, p) => s + (p.feesUSD || 0), 0);
}

// Precio USD histórico de tokens por día vía The Graph (tokenDayDatas). Cacheado.
const _dayPriceCache = new Map(); // `${chain}:${token}:${date}` -> priceUSD | null
async function fetchTokenDayPrices(chainKey, tokenIds, dates) {
  const out = {};
  // Si ya sabemos que este subgraph no expone `tokenDayDatas` (p. ej. el de Uniswap
  // V3 en Arbitrum), no intentamos otra vez en esta sesión → consola limpia.
  const chain = state.chains[chainKey];
  if (chain && chain._noTokenDayDatas) return out;
  const toks = tokenIds.filter(Boolean).map((t) => t.toLowerCase());
  const missTok = new Set(), missDate = new Set();
  for (const tok of toks) for (const d of dates) {
    const k = `${chainKey}:${tok}:${d}`;
    if (_dayPriceCache.has(k)) { const v = _dayPriceCache.get(k); if (v != null) out[`${tok}:${d}`] = v; }
    else { missTok.add(tok); missDate.add(d); }
  }
  if (missTok.size && missDate.size) {
    const q = `query($t:[String!]!,$d:[Int!]!){ tokenDayDatas(first:1000, where:{ token_in:$t, date_in:$d }){ date token{id} priceUSD } }`;
    let data;
    try {
      data = await gql(chainKey, q, { t: [...missTok], d: [...missDate] });
    } catch (e) {
      // El subgraph de esta chain no tiene el tipo `tokenDayDatas` → marcar para no
      // volver a intentarlo. PnL/IL caerá en valores actuales en lugar de históricos.
      if (chain && /has no field|tokenDayDatas/i.test(String(e?.message))) {
        chain._noTokenDayDatas = true;
        return out;
      }
      throw e; // otros errores (auth, rate-limit, red) sí los propagamos
    }
    for (const r of (data.tokenDayDatas || [])) {
      const tok = (r.token.id || "").toLowerCase(), d = Number(r.date), v = Number(r.priceUSD);
      _dayPriceCache.set(`${chainKey}:${tok}:${d}`, isFinite(v) ? v : null);
      if (isFinite(v)) out[`${tok}:${d}`] = v;
    }
    for (const tok of missTok) for (const d of missDate) { const k = `${chainKey}:${tok}:${d}`; if (!_dayPriceCache.has(k)) _dayPriceCache.set(k, null); }
  }
  return out;
}

/**
 * Serie temporal por posición con precios HISTÓRICOS (precio de cada token en la
 * fecha de cada movimiento, vía tokenDayDatas). Reconstruye el coste base real por
 * deltas entre snapshots y fija depositedUSD/withdrawnUSD/pnlUSD en la posición.
 * Si no hay precio histórico de algún token/fecha, cae al precio actual (sin regresión).
 */
async function buildPortfolioTimeline(bundles) {
  const result = [];
  for (const b of bundles) {
    const p = b.position;
    const snaps = b.snapshots;
    if (!snaps || !snaps.length) continue;
    const sorted = [...snaps].sort((a, c) => Number(a.timestamp) - Number(c.timestamp));
    const dates = [...new Set(sorted.map((s) => Math.floor(Number(s.timestamp) / 86400) * 86400))];
    let prices = {};
    let tokenDayDatasFailed = false;
    try { prices = await fetchTokenDayPrices(p.chainKey, [p.token0.id, p.token1.id], dates); }
    catch (e) { tokenDayDatasFailed = true; console.warn(`[tokenDayDatas] ${p.chainKey} #${p.nftId} fallo:`, e?.message || e); }
    const expectedKeys = dates.length * 2; // 2 tokens × N días
    let priceSource = "subgraph";
    // Fallback a DefiLlama si el subgraph devolvió poco o nada (típico de
    // subgraphs antiguos que ya no indexan tokenDayDatas recientes).
    // DefiLlama tiene precios históricos gratis y sin rate limit para los
    // tokens principales en las chains EVM más usadas.
    if (Object.keys(prices).length < expectedKeys / 2) {
      const llama = await fetchDefiLlamaPrices(p.chainKey, [p.token0.id, p.token1.id], dates);
      // Merge: el subgraph (si tenía algo) tiene preferencia; rellenamos huecos con DefiLlama.
      let added = 0;
      for (const [k, v] of Object.entries(llama)) {
        if (!(k in prices)) { prices[k] = v; added++; }
      }
      if (added > 0) {
        priceSource = Object.keys(prices).length > added ? "subgraph+defillama" : "defillama";
        console.log(`[priceAt] ${p.chainKey} #${p.nftId}: subgraph dio ${Object.keys(prices).length - added}/${expectedKeys}, DefiLlama añadió ${added} → total ${Object.keys(prices).length}/${expectedKeys}`);
      } else if (Object.keys(prices).length < expectedKeys) {
        console.log(`[priceAt] ${p.chainKey} #${p.nftId}: ${Object.keys(prices).length}/${expectedKeys} precios diarios (DefiLlama tampoco tenía datos)`);
      }
    }
    const t0 = (p.token0.id || "").toLowerCase(), t1 = (p.token1.id || "").toLowerCase();
    const priceAt = (tok, ts) => { const v = prices[`${tok}:${Math.floor(Number(ts) / 86400) * 86400}`]; return (v != null && isFinite(v)) ? v : null; };
    let pD0 = 0, pD1 = 0, pW0 = 0, pW1 = 0, pC0 = 0, pC1 = 0;
    let costBasis = 0, withdrawn = 0, fees = 0, anyHist = false, anyCur = false;
    const byDay = new Map();
    const feeCollects = []; // cobros reales por token+ts (para el valor realizable)
    const depEvents = [];   // depósitos por token+ts (top-ups = candidatos a compound, para el valor realizable)
    for (const s of sorted) {
      const ts = Number(s.timestamp);
      const h0 = priceAt(t0, ts), h1 = priceAt(t1, ts);
      const pr0 = h0 != null ? h0 : (p.token0.priceUSD || 0);
      const pr1 = h1 != null ? h1 : (p.token1.priceUSD || 0);
      if (h0 != null || h1 != null) anyHist = true; if (h0 == null || h1 == null) anyCur = true;
      const d0 = Number(s.depositedToken0), d1 = Number(s.depositedToken1);
      const w0 = Number(s.withdrawnToken0 || 0), w1 = Number(s.withdrawnToken1 || 0);
      const c0 = Number(s.collectedFeesToken0), c1 = Number(s.collectedFeesToken1);
      costBasis += Math.max(0, d0 - pD0) * pr0 + Math.max(0, d1 - pD1) * pr1;
      withdrawn += Math.max(0, w0 - pW0) * pr0 + Math.max(0, w1 - pW1) * pr1;
      fees      += Math.max(0, c0 - pC0) * pr0 + Math.max(0, c1 - pC1) * pr1;
      const dC0 = Math.max(0, c0 - pC0), dC1 = Math.max(0, c1 - pC1);
      if (dC0 > 0 && t0) feeCollects.push({ addr: t0, amount: dC0, ts });
      if (dC1 > 0 && t1) feeCollects.push({ addr: t1, amount: dC1, ts });
      const dD0 = Math.max(0, d0 - pD0), dD1 = Math.max(0, d1 - pD1);
      if (dD0 > 0 && t0) depEvents.push({ addr: t0, amount: dD0, ts });
      if (dD1 > 0 && t1) depEvents.push({ addr: t1, amount: dD1, ts });
      pD0 = d0; pD1 = d1; pW0 = w0; pW1 = w1; pC0 = c0; pC1 = c1;
      const day = Math.floor(ts * 1000 / 86400000) * 86400000;
      byDay.set(day, { depositedUSD: Math.max(0, costBasis - withdrawn), withdrawnUSD: withdrawn, feesUSD: fees });
    }
    if (costBasis > 0) { // fijar coste base/PnL históricos en la posición
      p.depositedUSD = costBasis;
      p.withdrawnUSD = withdrawn;
      p.pnlUSD = (p.currentValueUSD || 0) + withdrawn + fees + (p.uncollectedUSD || 0) - costBasis;
      // Tres estados explícitos para la card:
      //   "full"  → todo histórico (📜 visible, tooltip "dinero real ganado")
      //   "mixed" → algunos snapshots históricos + algunos current (tooltip "parcial")
      //   "none"  → tokenDayDatas no devolvió nada → todo es current
      //             (caso típico: rate limit en el proxy, o subgraph sin
      //             tokenDayDatas para esos tokens en esas fechas)
      p.histBasis = anyHist && !anyCur ? "full"
                  : anyHist           ? "mixed"
                  :                     "none";
      // Sobrescribe feesUSD (que enrichPosition había puesto = raw × precio
      // ACTUAL) con el valor histórico real: sum de las fees cobradas en
      // cada intervalo entre snapshots, valoradas al precio que tenían los
      // tokens EN EL MOMENTO de cada cobro. Refleja el USD real que ganaste,
      // no el valor actual si los tokens han subido/bajado desde entonces.
      // (Si histBasis === "none", `fees` será aritméticamente ≈ feesUSD
      // original — todos los precios cayeron al actual — así que sobrescribir
      // no cambia nada visible.)
      p.feesUSD = fees;
      p.feesCollectedUSD = fees; // shim para shell.js
    }
    // Cobros reales por token (para el valor realizable). Si los hubo, fijan también
    // _feeAmtByToken con los totales por token (pC0/pC1 = acumulado final).
    if (feeCollects.length) {
      p._feeCollects = feeCollects;
      const m = {};
      if (pC0 > 0 && t0) m[t0] = pC0;
      if (pC1 > 0 && t1) m[t1] = pC1;
      p._feeAmtByToken = m;
    }
    if (depEvents.length) p._depEvents = depEvents;
    const points = [...byDay.entries()].map(([ts, v]) => ({ ts, ...v })).sort((a, c) => a.ts - c.ts);
    if (points.length) result.push({ posId: p.id, label: `${p.token0.symbol}/${p.token1.symbol}`, points, closed: !!p.closed });
  }
  return result;
}

// ============================================================================
// Formatting helpers
// ============================================================================

// fmtUSD, fmtUSDc y fmtPct viven en common.js (compartidos con sol/app.js).

// Traduce un error técnico a una causa legible para el usuario.
function classifyError(msg) {
  const m = String(msg || "");
  if (/\b401\b|Inicia sesión|Sesión inválida|autenticaci/i.test(m)) return { cat: "auth", text: "requiere iniciar sesión o tu propia API key" };
  if (/\b403\b|no está autorizada|no autorizado/i.test(m)) return { cat: "forbidden", text: "tu cuenta no está autorizada" };
  if (/\b429\b|Demasiadas|rate.?limit|Límite/i.test(m)) return { cat: "rate", text: "límite de peticiones alcanzado, reintenta en un momento" };
  if (/Falta API key|proxy/i.test(m)) return { cat: "config", text: "falta API key o proxy configurado" };
  if (/Failed to fetch|NetworkError|timeout|ECONN|502|503|504/i.test(m)) return { cat: "network", text: "error de red o servicio no disponible" };
  return { cat: "other", text: m.slice(0, 80) };
}

// fmtToken vive en common.js (compartido con sol/app.js).

function feeTierLabel(bps) {
  return `${(bps / 10000).toFixed(2)}%`;
}

function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

// pnlColor vive en common.js (compartido con sol/app.js).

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
  document.getElementById("cfg-api-key").value = state.apiKey;
  const container = document.getElementById("chain-config");
  container.innerHTML = "";
  for (const key of Object.keys(state.chains)) {
    const c = state.chains[key];
    const row = document.createElement("div");
    row.className = "space-y-1";
    const isRpcOnly = !!c.nftManagerAddress;

    if (isRpcOnly) {
      // Modo RPC-directo: mostramos RPC URL (no subgraph)
      row.innerHTML = `
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 rounded-full shrink-0" style="background:${c.color}"></div>
          <div class="w-20 text-xs text-slate-300 shrink-0">${c.name}</div>
          <span class="flex-1 text-[11px] text-slate-400 font-mono truncate">${c.rpcUrl || "sin RPC"}</span>
          <span class="chip border border-emerald-600/40 bg-emerald-600/10 text-emerald-300 shrink-0">RPC-only</span>
        </div>
        <div class="pl-5 text-[10px] text-slate-500">No requiere API key. Usa el contrato NonfungiblePositionManager directamente.</div>
      `;
      container.appendChild(row);
      continue;
    }

    const explorerUrl = `https://thegraph.com/explorer?search=uniswap+v3+${encodeURIComponent(c.name.toLowerCase().replace(" chain", ""))}`;
    const initialStatus = !c.subgraphId ? "⚠ no configurado" : "—";
    const initialStatusClass = !c.subgraphId ? "text-[10px] text-amber-400" : "text-[10px] text-slate-500";
    const placeholderText = c.subgraphId?.startsWith("http") ? "URL directa del subgraph" : "subgraph ID (The Graph)";
    row.innerHTML = `
      <div class="flex items-center gap-2">
        <div class="w-3 h-3 rounded-full shrink-0" style="background:${c.color}"></div>
        <div class="w-20 text-xs text-slate-300 shrink-0">${c.name}</div>
        <input data-chain="${key}" placeholder="${placeholderText}" class="cfg-subgraph flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono" value="${c.subgraphId}" />
        <button type="button" data-test="${key}" class="cfg-test text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 shrink-0">Probar</button>
      </div>
      <div class="flex items-center justify-between pl-5">
        <span data-status="${key}" class="${initialStatusClass}">${initialStatus}</span>
        <a href="${explorerUrl}" target="_blank" class="text-[10px] text-fuchsia-400 hover:underline">buscar en explorer ↗</a>
      </div>
    `;
    container.appendChild(row);
  }
  document.querySelectorAll(".cfg-test").forEach((btn) => {
    btn.onclick = () => testChain(btn.dataset.test);
  });
}

function buildTestQuery(variant) {
  const ethUsd = variant === "native" ? "ethPriceUSD: nativePriceUSD" : "ethPriceUSD";
  return `
    query Test {
      factories(first: 1) { id }
      bundles(first: 1) { ${ethUsd} }
      positions(first: 1) { id }
    }
  `;
}

async function testChain(chainKey) {
  const statusEl = document.querySelector(`[data-status="${chainKey}"]`);
  const inputEl = document.querySelector(`[data-chain="${chainKey}"]`);
  if (!statusEl || !inputEl) return;

  // use the value currently in the input (may not be saved yet)
  const previousId = state.chains[chainKey].subgraphId;
  state.chains[chainKey].subgraphId = inputEl.value.trim();

  statusEl.textContent = "probando…";
  statusEl.className = "text-[10px] text-slate-400";

  const isDirectUrl = state.chains[chainKey].subgraphId?.startsWith("http");
  if (!isDirectUrl) {
    if (!state.apiKey) state.apiKey = document.getElementById("cfg-api-key").value.trim();
    if (!state.apiKey) {
      statusEl.textContent = "✗ falta API key arriba";
      statusEl.className = "text-[10px] text-rose-400";
      state.chains[chainKey].subgraphId = previousId;
      return;
    }
  }

  try {
    const variant = state.chains[chainKey].schemaVariant || "eth";
    const data = await gql(chainKey, buildTestQuery(variant), {});
    const hasFactory = Array.isArray(data.factories) && data.factories.length >= 0;
    const hasBundle = Array.isArray(data.bundles);
    const hasPositions = Array.isArray(data.positions);
    if (hasFactory && hasBundle && hasPositions) {
      statusEl.textContent = "✓ schema compatible";
      statusEl.className = "text-[10px] text-emerald-400";
    } else {
      statusEl.textContent = "✗ schema parcial — puede dar errores";
      statusEl.className = "text-[10px] text-amber-400";
    }
  } catch (e) {
    const msg = (e.message || "").replace(`${state.chains[chainKey].name}: `, "");
    statusEl.textContent = `✗ ${msg.slice(0, 90)}`;
    statusEl.className = "text-[10px] text-rose-400";
  } finally {
    state.chains[chainKey].subgraphId = previousId;
  }
}

function saveSettings() {
  state.apiKey = document.getElementById("cfg-api-key").value.trim();
  store.setItem("lp:apiKey", state.apiKey);
  document.querySelectorAll(".cfg-subgraph").forEach((inp) => {
    const key = inp.dataset.chain;
    state.chains[key].subgraphId = inp.value.trim();
  });
  const persisted = {};
  for (const k of Object.keys(state.chains)) {
    persisted[k] = { subgraphId: state.chains[k].subgraphId };
  }
  store.setItem("lp:chains", JSON.stringify(persisted));
  closeSettings();
  setStatus("Settings guardadas.", "ok");
}

function resetConfig() {
  state.chains = structuredClone(DEFAULT_CHAINS);
  store.removeItem("lp:chains");
  renderSettings();
}

// ============================================================================
// Chain chip UI
// ============================================================================

function renderChainChips() {
  const container = document.getElementById("chain-chips");
  container.innerHTML = "";
  for (const key of Object.keys(state.chains)) {
    const c = state.chains[key];
    const active = state.selectedChains.includes(key);
    const isRpcOnly = !!c.nftManagerAddress;
    const unconfigured = !c.subgraphId && !isRpcOnly;
    const btn = document.createElement("button");
    btn.title = unconfigured ? "Sin subgraph configurado — abre Settings para añadir uno" : c.name;
    btn.className = `chip border ${active ? "border-[#ECE600] bg-[#ECE600]/15 text-yellow-200" : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"}`;
    btn.innerHTML = `<span class="w-2 h-2 rounded-full" style="background:${c.color}"></span>${c.name}${unconfigured ? ' <span class="text-amber-400">⚠</span>' : ""}`;
    btn.onclick = () => {
      if (active) state.selectedChains = state.selectedChains.filter((k) => k !== key);
      else state.selectedChains.push(key);
      store.setItem("lp:selectedChains", JSON.stringify(state.selectedChains));
      renderChainChips();
    };
    container.appendChild(btn);
  }
}

// ============================================================================
// Status / loading
// ============================================================================

function setStatus(msg, kind) {
  // Hook headless (Node/Worker): progreso observable sin DOM. En navegador no existe → no-op.
  try { if (typeof globalThis !== "undefined" && typeof globalThis.__lpOnStatus === "function") globalThis.__lpOnStatus(msg, kind); } catch (e) {}
  if (!HAS_DOM) return;
  const el = document.getElementById("status-msg");
  if (!el) return;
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
  if (!HAS_DOM) return;
  const btn = document.getElementById("btn-analyze");
  if (!btn) return;
  btn.disabled = loading;
  btn.textContent = loading ? "Analizando…" : "Analizar";
}

// ============================================================================
// Render: summary + positions + charts
// ============================================================================

function renderAll() {
  renderSummary();
  renderPositions();
  renderCharts();
}

function aggregate(positions) {
  return positions.reduce(
    (acc, p) => {
      acc.current += p.currentValueUSD || 0;
      acc.fees += p.feesUSD || 0;
      if (p.uncollectedUSD === null) acc.uncollectedUnknown++;
      else acc.uncollected += p.uncollectedUSD || 0;
      acc.il += p.ilUSD || 0;
      acc.pnl += p.pnlUSD || 0;
      acc.hodl += p.hodlUSD || 0;
      acc.deposited += p.depositedUSD || 0;
      if (p.closed) acc.closed++;
      else acc.open++;
      return acc;
    },
    { current: 0, fees: 0, uncollected: 0, uncollectedUnknown: 0, il: 0, pnl: 0, hodl: 0, deposited: 0, open: 0, closed: 0 }
  );
}

function renderSummary() {
  const section = document.getElementById("summary-section");
  if (!state.positions.length) { section.classList.add("hidden"); return; }
  section.classList.remove("hidden");
  // Las cerradas SIEMPRE cuentan en los totales del resumen.
  const agg = aggregate(state.positions);
  document.getElementById("sum-positions").textContent = state.positions.length;
  document.getElementById("sum-positions-sub").textContent = agg.closed
    ? `${agg.open} abiertas · ${agg.closed} cerradas`
    : `${agg.open} abiertas`;
  document.getElementById("sum-current").textContent = fmtUSD(agg.current);
  const pendingSuffix = agg.uncollectedUnknown ? ` (n/d en ${agg.uncollectedUnknown})` : "";
  document.getElementById("sum-fees").textContent = `${fmtUSD(agg.fees)} +${fmtUSD(agg.uncollected)} pend${pendingSuffix}`;
  const ilEl = document.getElementById("sum-il");
  ilEl.textContent = `${fmtUSD(agg.il)} (${fmtPct(agg.hodl > 0 ? (agg.il / agg.hodl) * 100 : 0)})`;
  ilEl.className = `text-xl font-bold mt-1 ${pnlColor(agg.il)}`;
  const pnlEl = document.getElementById("sum-pnl");
  pnlEl.textContent = `${fmtUSD(agg.pnl)} (${fmtPct(agg.deposited > 0 ? (agg.pnl / agg.deposited) * 100 : 0)})`;
  pnlEl.className = `text-xl font-bold mt-1 ${pnlColor(agg.pnl)}`;
}

function renderPositions() {
  const section = document.getElementById("positions-section");
  const empty = document.getElementById("empty-state");
  if (!state.positions.length) { section.classList.add("hidden"); return; }
  empty.classList.add("hidden");
  section.classList.remove("hidden");

  const sortKey = state.sortBy;
  const sorters = {
    value: (a, b) => b.currentValueUSD - a.currentValueUSD,
    fees: (a, b) => b.feesUSD - a.feesUSD,
    pnl: (a, b) => b.pnlUSD - a.pnlUSD,
    apr: (a, b) => b.apr - a.apr,
    age: (a, b) => a.openedAt - b.openedAt,
  };
  const list = [...state.positions].sort(sorters[sortKey] || sorters.value);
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
      const totFees = closedList.reduce((s, p) => s + (p.feesUSD || 0), 0);
      const cnt = document.getElementById("closed-count");
      if (cnt) cnt.textContent = `${closedList.length} · ${fmtUSD(totVal)} · ${fmtUSD(totFees)} fees`;
      for (const p of closedList) closedContainer.appendChild(positionCard(p));
      closedSection.classList.remove("hidden");
    } else {
      closedSection.classList.add("hidden");
    }
  }
}

// Devuelve { url, label } con el enlace a la web para gestionar la posición
// (Revert para Uniswap V3 en mainnet/arbitrum/op/poly/base/bnb, Hyperswap web
// para HyperEVM, Revert Lend para lending). Si no hay web conocida → null.
function managementLinkEVM(p) {
  if (p._lending) {
    return { url: "https://revert.finance/#/lending", label: "Revert Lend" };
  }
  if (p._curve) {
    return { url: p.poolUrl || "https://curve.finance/", label: "Curve" };
  }
  if (p.chainKey === "hyperevm") {
    return { url: `https://app.hyperswap.exchange/#/pool/${p.nftId}`, label: "Hyperswap" };
  }
  return { url: `https://revert.finance/#/uniswap-position/${p.chainKey}/${p.nftId}`, label: "Revert" };
}

// HTML del footer "Gestionar en <plataforma> ↗" para insertar al final de cada card.
function managementFooterHTML(link) {
  if (!link) return "";
  return `
    <div class="flex justify-end pt-1">
      <a href="${link.url}" target="_blank" rel="noopener noreferrer"
         class="text-[11px] text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1">
        Gestionar en ${link.label} ↗
      </a>
    </div>`;
}

// Visor 📜 del LENDING: depósitos y retiros del vault, como el de las LP. Aquí NO hay
// eventos de "cobro" — el interés no se cobra, se acumula en el VALOR de tus shares —,
// así que la tabla lleva el CAPITAL DENTRO tras cada movimiento (lo que de verdad varía)
// y una nota que lo explica. Fuente: los mismos eventos con los que se calcula el coste
// (índice + cola on-chain), o sea que lo que se ve aquí es lo que cuadra la ficha.
// Capital MEDIO PONDERADO POR TIEMPO del lending (Dietz simplificado).
//
// El APR ingenuo reparte el interés entre el capital de HOY. Si hoy doblas el capital,
// el interés —que lo generó el capital VIEJO durante semanas— se divide entre el nuevo
// y el APR se desploma sin que el vault haya cambiado de tasa. Caso real (2026-08-29,
// Revert Arbitrum): 632 → 1.457 USDC en un depósito, APR 2,9% → 1,2% el mismo día.
//
// Lo correcto es dividir entre el capital que ESTUVO DENTRO ponderado por el tiempo que
// estuvo: ∫capital·dt / tiempo total. Un depósito de hoy pesa ~0 y no diluye nada; dentro
// de una semana pesará lo que le toque. Devuelve unidades del activo (no USD).
function capitalMedioPonderado(events, hastaTs) {
  const evs = (events || []).filter((e) => e && isFinite(e.amt) && e.amt > 0 && e.ts > 0)
    .slice().sort((a, b) => a.ts - b.ts);
  if (!evs.length) return null;
  const desde = evs[0].ts;
  const total = hastaTs - desde;
  if (!(total > 0)) return null;
  let dentro = 0, area = 0, prev = desde;
  for (const e of evs) {
    const t = Math.min(e.ts, hastaTs);
    area += dentro * Math.max(0, t - prev);
    prev = t;
    dentro += (e.type === "dep" ? e.amt : -e.amt);
    if (dentro < 0) dentro = 0; // el índice puede traer retiros sin su depósito: no hay capital negativo
  }
  area += dentro * Math.max(0, hastaTs - prev);
  return area / total;
}

// APR del lending sobre el capital medio. Si no hay eventos utilizables cae al capital
// actual (el comportamiento de antes), así que nunca empeora respecto a lo que había.
function aprLending(gainsUSD, depositedUSD, ageDays, events, hastaTs, priceUSD) {
  const cm = capitalMedioPonderado(events, hastaTs);
  const base = (cm > 0 && priceUSD > 0) ? cm * priceUSD : depositedUSD;
  if (!(base > 0) || !(ageDays > 0) || gainsUSD == null) return { apr: null, base: base || null };
  return { apr: (gainsUSD / base) * (365 / ageDays) * 100, base };
}

// Capital que queda DENTRO tras cada movimiento (unidades del activo): lo metido menos lo sacado,
// sin bajar de cero — si un retiro saca más de lo que había dentro, lo que sobra era interés.
// UNA sola cuenta para la tabla «📜 logs» y para la línea «capital dentro» de la ficha: así no
// pueden decir cosas distintas. Devuelve los movimientos ordenados y el capital tras cada uno.
function capitalDentroSerie(events) {
  const evs = (events || []).filter((e) => e && isFinite(e.amt) && e.amt > 0).slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
  let dentro = 0;
  const serie = evs.map((e) => {
    dentro += e.type === "dep" ? e.amt : -e.amt;
    if (dentro < 1e-9) dentro = 0;
    return dentro;
  });
  return { evs, serie };
}

// Lo que la ficha de un préstamo ABIERTO enseña como «capital dentro»: el último valor de esa
// cuenta. El «depo» de antes era lo metido menos lo retirado de toda la vida, y tras sacar
// intereses y volver a entrar salía MENOR que lo que hay dentro (y contradecía a la tabla).
// Solo cambia lo que se pinta: depositedUSD, las ganancias y los totales siguen igual.
// `retiradas` = el interés que ya salió del vault con los retiros (dentro − neto de toda la vida).
// Devuelve null —y la ficha pinta el «depo» de siempre— si el préstamo está cerrado, si no hay
// neto demostrado (historial incompleto) o si los movimientos no dan ese mismo neto.
function capitalDentroAhora(p) {
  if (!p || p.closed || p.depositedUSD == null || !isFinite(p.depositedUSD)) return null;
  const { evs, serie } = capitalDentroSerie(p._lendEvents);
  if (!evs.length) return null;
  const neto = evs.reduce((s, e) => s + (e.type === "dep" ? e.amt : -e.amt), 0);
  if (Math.abs(neto - p.depositedUSD) > 0.01) return null; // la ficha y sus movimientos no hablan del mismo historial
  const dentro = serie[serie.length - 1];
  return { dentro, retiradas: Math.max(0, dentro - p.depositedUSD) };
}

function lendingLogHTML(p) {
  const { evs, serie } = capitalDentroSerie(p._lendEvents);
  if (!evs.length) return "";
  const chain = state.chains[p.chainKey] || {};
  const explorer = chain.explorer || "";
  const fmtDate = (ts) => {
    if (!ts) return "—";
    const d = new Date(ts * 1000);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" })
      + " " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const fmtAmt = (n) => (!(n > 0) ? "0" : n >= 1 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toFixed(6));
  const fmtTx = (h) => (h && explorer)
    ? `<a href="${explorer}/tx/${h}" target="_blank" class="font-mono text-fuchsia-300 hover:underline">${h.slice(0, 6)}…${h.slice(-4)}</a>`
    : `<span class="text-slate-600">—</span>`;
  const rows = evs.map((e, i) => {
    const esDep = e.type === "dep";
    const dentro = serie[i];
    return `
      <tr class="border-t border-slate-800">
        <td class="px-2 py-1 text-slate-400">${fmtDate(e.ts)}</td>
        <td class="px-2 py-1 whitespace-nowrap">${esDep
          ? `<span class="text-emerald-300 font-semibold">Depósito</span>`
          : `<span class="text-rose-300 font-semibold">Retiro</span>`}</td>
        <td class="px-2 py-1 font-mono text-right ${esDep ? "text-emerald-300" : "text-rose-300"}"><span class="lp-blur">${esDep ? "+" : "−"}${fmtAmt(e.amt)}</span></td>
        <td class="px-2 py-1 font-mono text-slate-300 text-right"><span class="lp-blur">${fmtAmt(dentro)}</span></td>
        <td class="px-2 py-1 text-right">${fmtTx(e.hash)}</td>
      </tr>`;
  }).join("");
  return `
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">📜 logs (${evs.length})</summary>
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
          <div class="text-[10px] text-slate-500 italic px-2 pt-1">Tus movimientos de capital en el vault. El interés no aparece como movimiento: no se cobra, se va acumulando en el valor de tus participaciones (por eso el valor actual es mayor que el capital dentro).</div>
        </div>
      </div>
    </details>`;
}

function lendingCard(p) {
  const chain = state.chains[p.chainKey] || { name: p.chainName, explorer: "" };
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 hover:border-slate-700 transition";
  if (p.color) el.style.borderLeft = `3px solid ${p.color.line}`;
  // Datos inertes (read-only) para que el active-management de [pro] inyecte los
  // botones Añadir/Quitar liquidez del lending (vault ERC-4626). [main] no los usa.
  // Solo en posiciones ABIERTAS (una cerrada/reconstruida no admite depósito/retiro).
  if (!p.closed && p.owner && p.assetAddr) {
    el.setAttribute("data-lending-vault", p.vault);
    el.setAttribute("data-lending-asset", p.assetAddr);
    el.setAttribute("data-lending-decimals", String(p.decimals));
    el.setAttribute("data-lending-chain", p.chainKey);
    el.setAttribute("data-lending-owner", p.owner);
  }
  const gain = p.gainsUSD;
  const cd = capitalDentroAhora(p);             // null → se pinta el «depo» de siempre
  const hoyUSD = cd ? cd.dentro : p.depositedUSD; // el capital «de hoy» que cita la nota del APR
  const tipoHoy = (p.tipoHoy != null && isFinite(p.tipoHoy) && p.tipoHoy > 0) ? p.tipoHoy : null;
  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${p.color ? p.color.line : "#34d399"}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">Revert Lend · ${p.chainName}</span>
        </div>
        <div class="font-semibold mt-0.5 truncate">${p.asset} (lending)</div>
        <div class="text-[11px] text-slate-400">${p.ageDays ? `abierta ${new Date(p.openedAt * 1000).toISOString().slice(0, 10)} (${Math.round(p.ageDays)}d${p.closed ? ", cerrada" : ""})` : ""}</div>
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
        <div class="text-[10px] text-slate-400 mt-0.5">${cd ? `capital dentro ${fmtUSD(cd.dentro)}` : `depo ${p.depositedUSD == null ? "—" : fmtUSD(p.depositedUSD)}`}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Ganancias (interés)</div>
        <div class="font-semibold ${pnlColor(gain)}">${gain == null ? "—" : fmtUSD(gain)}</div>
        ${cd && gain != null && cd.retiradas >= 0.005 ? `<div class="text-[10px] text-slate-400 mt-0.5">${infoToggle(`ya retiradas ${fmtUSD(cd.retiradas)}`,
          `Interés que ya salió del vault con tus retiros. El resto de las ganancias sigue dentro, sumado al valor actual. Por eso el capital dentro más las ganancias no da el valor actual.`)}</div>` : ""}
        <div class="text-[10px] text-slate-400 mt-0.5">${p.apr == null ? (p._histIncompleta ? infoToggle("APR — · historial incompleto",
          `La cadena tiene movimientos de este préstamo que el historial todavía no muestra (las participaciones no cuadran). Antes que contar un depósito como interés, se deja en blanco y no se suma a las fees. Se completa solo en cuanto cuadre.`) : "APR —") : infoToggle(
          `APR ~ ${p.apr.toFixed(1)}% · MPR ~ ${(p.apr / 12).toFixed(2)}%`,
          `Anualizado sobre el <b>capital medio</b> del periodo${p.aprBaseUSD ? " (" + fmtUSD(p.aprBaseUSD) + ")" : ""}, no sobre el de hoy${p.aprBaseUSD && hoyUSD && Math.abs(p.aprBaseUSD - hoyUSD) / hoyUSD > 0.05 ? " (" + fmtUSD(hoyUSD) + ")" : ""}. Si no fuera así, meter dinero nuevo hundiría el APR sin que el vault hubiera cambiado de tasa: el interés viejo se repartiría entre un capital que aún no lo ha generado.${tipoHoy != null ? " <b>Hoy paga</b> es otra cosa: el tipo del vault en este momento, leído del contrato. Cambia cada día." : ""}`)}</div>
        ${tipoHoy != null ? `<div class="text-[10px] text-slate-400 mt-0.5">hoy paga ~${tipoHoy.toFixed(1)}%</div>` : ""}
      </div>
    </div>
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">▾ detalles</summary>
      <div class="mt-2 space-y-1 text-slate-400">
        <div>Vault: <a href="${chain.explorer}/address/${p.vault}" target="_blank" class="font-mono text-slate-300 hover:text-fuchsia-300">${shortAddr(p.vault)}</a></div>
        <div>Activo: ${p.asset}</div>
      </div>
    </details>
    ${lendingLogHTML(p)}
    ${managementFooterHTML(managementLinkEVM(p))}`;
  return el;
}

// Tarjeta de una posición Curve (LP/gauge). Modelada sobre lendingCard. Read-only.
function curveCard(p) {
  const chain = state.chains[p.chainKey] || { name: p.chainName, explorer: "" };
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 hover:border-slate-700 transition";
  if (p.color) el.style.borderLeft = `3px solid ${p.color.line}`;
  const comp = (p.composition || []).map((c) => `${c.symbol} ${c.pct.toFixed(0)}%`).join(" · ");
  const crv0 = p.crvApy ? (Number(p.crvApy[0]) || 0) : 0;
  const crv1 = p.crvApy ? (Number(p.crvApy[p.crvApy.length - 1]) || 0) : 0;
  const crvTxt = p.crvApy ? (Math.abs(crv1 - crv0) < 0.005 ? `${crv0.toFixed(2)}%` : `${crv0.toFixed(2)}→${crv1.toFixed(2)}%`) : null;
  const extra = (p.extraRewards || []).filter((r) => r.apy > 0);
  const extraApy = extra.reduce((s, r) => s + r.apy, 0);
  const extraTxt = extra.map((r) => `${r.apy.toFixed(2)}% ${r.symbol}`).join(" + ");
  const baseTxt = p.baseApyPct != null ? `${Number(p.baseApyPct).toFixed(2)}%` : null;
  const totalApy = (p.baseApyPct != null ? Number(p.baseApyPct) : 0) + crv0 + extraApy;
  const dailyProfitUSD = ((p.baseApyPct != null ? Number(p.baseApyPct) : 0) + crv0) / 100 * (p.currentValueUSD || 0) / 365;
  const apyExpl = `APY estimado. Base = fees de swap (semanal, de Curve)${baseTxt ? ` = ${baseTxt}` : " (n/d)"}. CRV = emisiones del gauge${crvTxt ? ` = ${crvTxt} (sin boost → con boost máximo veCRV)` : " (n/d)"}. ${p.staked ? "Estás STAKEADO → cobras el CRV." : "NO estás stakeado → solo cobras las fees base, NO el CRV. Usa Deposit & Stake en Curve."}`;
  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${p.color ? p.color.line : "#f59e0b"}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">Curve · ${p.chainName}</span>
        </div>
        <div class="font-semibold mt-0.5 truncate">${p.name || p.symbol || "Curve pool"}</div>
        <div class="text-[11px] text-slate-400 truncate">${comp || p.symbol || ""}</div>
      </div>
      <div class="flex flex-col items-end gap-1 shrink-0">
        <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">Curve${p.assetType && p.assetType !== "unknown" ? " · " + p.assetType : ""}</span>
        ${p.staked ? `<span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">stakeado</span>` : `<span class="chip bg-slate-700 text-slate-300">sin stakear</span>`}
      </div>
    </div>
    <div class="grid grid-cols-2 gap-2 text-xs">
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Valor actual</div>
        <div class="font-semibold">${fmtUSD(p.currentValueUSD)}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">${p.depositedUSD != null ? "coste " + fmtUSD(p.depositedUSD) : (p.share * 100).toFixed(3) + "% del pool"}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">Ganancias</span>`, `Ganancias = valor actual − coste neto (depósitos − retiros, reconstruidos on-chain a precio histórico). Refleja fees de swap + variación de precio; NO incluye el CRV sin reclamar (eso es el APY del pool). APR/MPR anualizado desde el primer depósito.`)}
        <div class="font-semibold ${pnlColor(p.gainsUSD)}">${p.gainsUSD == null ? "—" : fmtUSD(p.gainsUSD)}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">${p.depositedUSD != null && p.ageDays != null && p.ageDays < 2 ? "APR — · recién abierta" : (p.apr == null ? "APR —" : "APR ~ " + p.apr.toFixed(1) + "% · MPR ~ " + (p.apr / 12).toFixed(2) + "%")}</div>
      </div>
    </div>
    <div class="text-[10px] text-slate-400 flex items-center gap-1 flex-wrap">
      ${infoToggle(`<span class="text-[10px] text-slate-500">APY pool ~${totalApy.toFixed(1)}%</span>`, `APY actual del pool (no tu rendimiento realizado). Base = fees de swap (semanal). CRV = emisiones del gauge (sin boost → con boost máx. veCRV). ${p.staked ? "Estás stakeado → cobras el CRV." : "NO estás stakeado → solo la base, NO el CRV."}`)}
      ${[baseTxt ? `base ${baseTxt}` : null, crvTxt ? `CRV ${crvTxt}` : null, extraTxt || null].filter(Boolean).join(" · ") ? `<span class="text-slate-500">· ${[baseTxt ? `base ${baseTxt}` : null, crvTxt ? `CRV ${crvTxt}` : null, extraTxt || null].filter(Boolean).join(" · ")}</span>` : ""}
    </div>
    <div class="text-[10px] text-slate-500">📅 Profit/día ~${fmtUSD(dailyProfitUSD)}${p.crvClaimable ? ` · CRV pendiente ${p.crvClaimable.toFixed(3)}${p.crvClaimableUSD != null && p.crvClaimableUSD >= 0.005 ? ` (${fmtUSD(p.crvClaimableUSD)})` : ""}` : ""}</div>
    ${!p.staked && crv0 > 0 ? `<div class="text-[10px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded p-1.5">⚠️ Sin stakear: te pierdes ~${crv0.toFixed(1)}% de CRV. Haz "Deposit &amp; Stake" en Curve.</div>` : ""}
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">▾ detalles</summary>
      <div class="mt-2 space-y-1 text-slate-400">
        ${(p.composition || []).map((c) => `<div>${c.symbol}: ${fmtUSD(c.valueUSD)} (${c.pct.toFixed(1)}%)</div>`).join("")}
        <div>Pool: <a href="${chain.explorer}/address/${p.poolAddr}" target="_blank" class="font-mono text-slate-300 hover:text-fuchsia-300">${shortAddr(p.poolAddr)}</a></div>
        ${p.gaugeAddr ? `<div>Gauge: <a href="${chain.explorer}/address/${p.gaugeAddr}" target="_blank" class="font-mono text-slate-300 hover:text-fuchsia-300">${shortAddr(p.gaugeAddr)}</a>${p.staked ? " (stakeado)" : ""}</div>` : ""}
        ${p.depositedUSD != null ? `<div>Coste neto (depósitos - retiros): ${fmtUSD(p.depositedUSD)}</div>` : `<div class="text-slate-500">Histórico no reconstruido (posición muy activa o vía contrato).</div>`}
        <div class="text-[10px] text-slate-500 mt-1">Detección por saldo LP/gauge. Coste/ganancias reconstruidos del flujo on-chain de monedas (sin CRV pendiente).</div>
      </div>
    </details>
    ${managementFooterHTML({ url: p.poolUrl, label: "Curve" })}`;
  return el;
}

// Barra gráfica de rango: precio min/max + marcador del precio actual.
// price(tick) = 1.0001^tick * 10^(dec0-dec1)  (token1 por token0)
// rangeBarHTML vive en common.js (compartido con sol/app.js).

// ============================================================================
// Log de eventos por posición (Deposit / Withdraw / Fee Collect / Compound)
// ============================================================================
// Convierte la lista de PositionSnapshots (cumulative) del subgraph en una
// lista de eventos discretos (delta entre snapshots consecutivos).
// Cada snapshot del subgraph se crea por una interacción (Mint/Burn/Collect),
// así que comparar contra el anterior nos da el "movimiento" de esa tx.
//
// Heurística de clasificación:
//   - Si subieron tanto `depositedToken*` como `collectedFeesToken*` en la
//     misma tx → es un Fee Compound (cobro + redepósito en una sola tx).
//   - Si subió solo `depositedToken*` → Deposit (capital aportado).
//   - Si subió solo `withdrawnToken*` → Withdraw (capital retirado).
//   - Si subió solo `collectedFeesToken*` → Fee Collect (cobro a wallet).
function classifyEvents(snapshots) {
  if (!snapshots || !snapshots.length) return [];
  const events = [];
  let pD0 = 0, pD1 = 0, pW0 = 0, pW1 = 0, pC0 = 0, pC1 = 0;
  for (const s of snapshots) {
    const d0 = Number(s.depositedToken0), d1 = Number(s.depositedToken1);
    const w0 = Number(s.withdrawnToken0 || 0), w1 = Number(s.withdrawnToken1 || 0);
    const c0 = Number(s.collectedFeesToken0), c1 = Number(s.collectedFeesToken1);
    const dDep0 = d0 - pD0, dDep1 = d1 - pD1;
    const dWdr0 = w0 - pW0, dWdr1 = w1 - pW1;
    const dCol0 = c0 - pC0, dCol1 = c1 - pC1;
    const isDep = dDep0 > 0 || dDep1 > 0;
    const isWdr = dWdr0 > 0 || dWdr1 > 0;
    const isCol = dCol0 > 0 || dCol1 > 0;
    const txHash = s.transaction?.id || "";
    const ts = Number(s.timestamp);
    if (isDep && isCol) {
      // Compound = cobro + redepósito en la misma tx. El "amount" del
      // evento es lo cobrado/redepositado (= los fees, no el total deposit).
      events.push({ ts, type: "compound", amount0: dCol0, amount1: dCol1, txHash });
    } else if (isDep) {
      events.push({ ts, type: "deposit", amount0: dDep0, amount1: dDep1, txHash });
    } else if (isWdr) {
      events.push({ ts, type: "withdraw", amount0: dWdr0, amount1: dWdr1, txHash });
    } else if (isCol) {
      events.push({ ts, type: "collect", amount0: dCol0, amount1: dCol1, txHash });
    }
    pD0 = d0; pD1 = d1; pW0 = w0; pW1 = w1; pC0 = c0; pC1 = c1;
  }
  return events;
}

// Variante para redes SIN subgraph (HyperEVM): clasifica los eventos crudos
// inc/dec/col del PositionManager (leídos por RPC, `p._rpcEvents`) al mismo
// shape que `classifyEvents` → reusa el render de eventLogHTML.
// Agrupa por tx porque un retiro on-chain = DecreaseLiquidity + Collect en la
// misma tx, y el Collect incluye principal + fees → fee = max(0, col − dec).
function classifyRpcEvents(rpcEvents, dec0, dec1) {
  if (!rpcEvents || !rpcEvents.length) return [];
  const toN = (v, d) => Number(v) / 10 ** d;
  const sub = (a, b) => (a > b ? a - b : 0n);
  const byTx = new Map();
  for (const e of rpcEvents) {
    const k = (e.tx || e.ts) + "";
    const g = byTx.get(k) || { ts: e.ts, tx: e.tx || "", inc0: 0n, inc1: 0n, dec0: 0n, dec1: 0n, col0: 0n, col1: 0n };
    if (e.type === "inc") { g.inc0 += e.a0; g.inc1 += e.a1; }
    else if (e.type === "dec") { g.dec0 += e.a0; g.dec1 += e.a1; }
    else if (e.type === "col") { g.col0 += e.a0; g.col1 += e.a1; }
    if (e.ts < g.ts) g.ts = e.ts;
    byTx.set(k, g);
  }
  const out = [];
  for (const g of byTx.values()) {
    const fee0 = sub(g.col0, g.dec0), fee1 = sub(g.col1, g.dec1);
    const hasInc = g.inc0 > 0n || g.inc1 > 0n;
    const hasFee = fee0 > 0n || fee1 > 0n;
    // Compound = en la MISMA tx se cobran fees (col − dec > 0) Y se aporta
    // liquidez (inc). Es una re-inversión de fees, no un depósito suelto + un
    // cobro suelto. El "amount" del evento es lo cobrado/reinvertido (las fees).
    if (hasInc && hasFee) {
      out.push({ ts: g.ts, type: "compound", amount0: toN(fee0, dec0), amount1: toN(fee1, dec1), txHash: g.tx });
      continue;
    }
    if (hasInc) out.push({ ts: g.ts, type: "deposit", amount0: toN(g.inc0, dec0), amount1: toN(g.inc1, dec1), txHash: g.tx });
    if (g.dec0 > 0n || g.dec1 > 0n) out.push({ ts: g.ts, type: "withdraw", amount0: toN(g.dec0, dec0), amount1: toN(g.dec1, dec1), txHash: g.tx });
    if (hasFee) out.push({ ts: g.ts, type: "collect", amount0: toN(fee0, dec0), amount1: toN(fee1, dec1), txHash: g.tx });
  }
  return out.sort((a, b) => a.ts - b.ts);
}

// Devuelve HTML para el accordion de logs. Usa snapshots del subgraph si los
// hay; si no (HyperEVM RPC-only) cae a los eventos crudos inc/dec/col.
function eventLogHTML(p) {
  const events = (p._snapshots && p._snapshots.length)
    ? classifyEvents(p._snapshots)
    : classifyRpcEvents(p._rpcEvents, Number(p.token0.decimals), Number(p.token1.decimals));
  // Aerodrome stakeada: el histórico del subgraph trae TOTALES sin eventos → sin
  // visor clásico; pero los COBROS de AERO sí son eventos reales (fecha + tx) → 📜 propio.
  if (!events.length && p.rewardKind === "AERO" && (p._aeroClaimedRaw || []).length) return aeroLogHTML(p);
  if (!events.length) return "";

  // Cash flows = movimientos de capital (deposit/withdraw, no fees)
  // Fees = eventos de fees: "Fee Collect" (cobro simple) + "Fee Compound"
  // (cobro + re-inversión en la misma tx). La columna "Tipo" distingue ambos;
  // la pestaña se llama "Fees" porque agrupa los dos (antes decía
  // "Compoundings", lo que era falso para un cobro simple).
  const cashFlows = events.filter((e) => e.type === "deposit" || e.type === "withdraw");
  const compounds = events.filter((e) => e.type === "compound" || e.type === "collect");

  const chain = state.chains[p.chainKey] || {};
  const explorer = chain.explorer || "";
  const uid = `log-${p.chainKey}-${p.nftId}`;

  const typeLabel = {
    deposit:  `<span class="text-emerald-300 font-semibold">Deposit</span>`,
    withdraw: `<span class="text-rose-300 font-semibold">Withdraw</span>`,
    compound: `<span class="text-fuchsia-300 font-semibold">Fee Compound</span>`,
    collect:  `<span class="text-cyan-300 font-semibold">Fee Collect</span>`,
  };

  const fmtDate = (ts) => {
    // dd/mm/aaaa HH:mm (24h)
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
  const fmtTx = (h) => h
    ? `<a href="${explorer}/tx/${h}" target="_blank" class="font-mono text-fuchsia-300 hover:underline">${h.slice(0, 6)}…${h.slice(-4)}</a>`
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
              <th class="px-2 py-1 font-medium text-right">${p.token0.symbol}</th>
              <th class="px-2 py-1 font-medium text-right">${p.token1.symbol}</th>
              <th class="px-2 py-1 font-medium text-right">Tx</th>
            </tr>
          </thead>
          <tbody>
            ${evts.map((e) => `
              <tr class="border-t border-slate-800">
                <td class="px-2 py-1 text-slate-400 whitespace-nowrap">${fmtDate(e.ts)}</td>
                <td class="px-2 py-1 whitespace-nowrap">${typeLabel[e.type] || e.type}</td>
                <td class="px-2 py-1 font-mono text-slate-300 text-right">${fmtAmt(e.amount0)}</td>
                <td class="px-2 py-1 font-mono text-slate-300 text-right">${fmtAmt(e.amount1)}</td>
                <td class="px-2 py-1 text-right">${fmtTx(e.txHash)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  };

  // Stakeada de Aerodrome CON eventos de LP: los claims de AERO se integran en la
  // pestaña Fees (encima de los cobros/compounds de la LP, si los hubiera) y cuentan
  // en los totales del visor. Así depósitos/retiros Y cobros AERO conviven en un 📜.
  const aeroClaims = p.rewardKind === "AERO" ? (p._aeroClaimedRaw || []).filter((x) => !p.openedAt || x.ts >= p.openedAt) : [];
  const feesCount = compounds.length + aeroClaims.length;
  const feesPanel = (aeroClaims.length ? aeroClaimsTableHTML(p) : "")
    + ((compounds.length || !aeroClaims.length) ? tableFor(compounds, "Sin compounds ni cobros de fees registrados.") : "");
  return `
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">📜 logs (${events.length + aeroClaims.length})${p._aeroClaimedStale ? ` <span class="text-amber-400" title="Fuentes de transfers AERO caídas ahora mismo: se muestra el último dato bueno guardado">⚠︎</span>` : ""}</summary>
      <div class="mt-2">
        <div class="flex gap-1 border-b border-slate-800 mb-1 text-[11px]">
          <button data-tab-btn="cashflows" data-uid="${uid}" class="px-3 py-1.5 border-b-2 border-emerald-400 text-emerald-300 font-semibold">Cash flows (${cashFlows.length})</button>
          <button data-tab-btn="compounds" data-uid="${uid}" class="px-3 py-1.5 border-b-2 border-transparent text-slate-400 hover:text-slate-200">Fees (${feesCount})</button>
        </div>
        <div data-tab-panel="cashflows" data-uid="${uid}">${tableFor(cashFlows, "Sin depósitos ni retiros registrados.")}</div>
        <div data-tab-panel="compounds" data-uid="${uid}" class="hidden">${feesPanel}</div>
      </div>
    </details>
  `;
}

// Tabla de COBROS de AERO (gauge→wallet, con fecha y tx del explorer), filtrados desde
// la apertura de ESTA posición — el mismo criterio con el que applyAerodromeAeroAsFees
// computa "cobradas". El AERO se valora al precio actual (⚠︎ en la nota si los datos
// vienen del último-bueno persistido por fuentes caídas). Se usa sola (aeroLogHTML,
// cuando no hay eventos de LP) o dentro de la pestaña Fees del visor clásico.
function aeroClaimsTableHTML(p) {
  const claims = (p._aeroClaimedRaw || []).filter((x) => !p.openedAt || x.ts >= p.openedAt);
  if (!claims.length) return "";
  const chain = state.chains[p.chainKey] || {};
  const explorer = chain.explorer || "";
  const px = p._aeroPx;
  const fmtDate = (ts) => {
    const d = new Date(ts * 1000);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" })
      + " " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const fmtTx = (h) => h
    ? `<a href="${explorer}/tx/${h}" target="_blank" class="font-mono text-fuchsia-300 hover:underline">${h.slice(0, 6)}…${h.slice(-4)}</a>`
    : `<span class="text-slate-600">—</span>`;
  const rows = claims.map((c) => `
    <tr class="border-t border-slate-800">
      <td class="px-2 py-1 text-slate-400 whitespace-nowrap">${fmtDate(c.ts)}</td>
      <td class="px-2 py-1 whitespace-nowrap"><span class="text-fuchsia-300 font-semibold">AERO Claim</span></td>
      <td class="px-2 py-1 font-mono text-slate-300 text-right">${c.v >= 1 ? c.v.toFixed(4) : c.v.toFixed(6)}</td>
      <td class="px-2 py-1 font-mono text-slate-300 text-right">${px != null ? fmtUSD(c.v * px) : "—"}</td>
      <td class="px-2 py-1 text-right">${fmtTx(c.tx)}</td>
    </tr>`).join("");
  return `
      <div class="overflow-x-auto -mx-1 mt-1">
        <table class="text-[11px] w-full min-w-[380px]">
          <thead>
            <tr class="text-slate-500 text-left">
              <th class="px-2 py-1 font-medium whitespace-nowrap">Fecha</th>
              <th class="px-2 py-1 font-medium">Tipo</th>
              <th class="px-2 py-1 font-medium text-right">AERO</th>
              <th class="px-2 py-1 font-medium text-right">≈ USD</th>
              <th class="px-2 py-1 font-medium text-right">Tx</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="text-[10px] text-slate-500 italic px-2 pt-1">Cobros de AERO desde la apertura de esta posición, valorados al precio actual del AERO.${p._aeroClaimedStale ? " ⚠︎ Fuentes de transfers caídas ahora mismo: se muestra el último dato bueno guardado." : ""}</div>
      </div>`;
}

// Visor 📜 para stakeadas de Aerodrome cuando NO hay eventos de LP (getLogs de Base
// caídos en ese momento): al menos los claims. Con eventos, el visor clásico integra
// la tabla de claims en su pestaña Fees (ver eventLogHTML).
function aeroLogHTML(p) {
  const inner = aeroClaimsTableHTML(p);
  if (!inner) return "";
  const n = (p._aeroClaimedRaw || []).filter((x) => !p.openedAt || x.ts >= p.openedAt).length;
  return `
    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">📜 logs (${n})${p._aeroClaimedStale ? ` <span class="text-amber-400" title="Fuentes de transfers caídas ahora mismo: se muestra el último dato bueno guardado">⚠︎</span>` : ""}</summary>
      <div class="mt-2">${inner}
        <div class="text-[10px] text-slate-500 italic px-2 pt-1">Depósitos/retiros de la LP no disponibles en este análisis (getLogs de Base sin respuesta) — reaparecerán en el siguiente.</div>
      </div>
    </details>`;
}

// Ficha compacta para posiciones reconstruidas SIN datos de pool/tick (HyperEVM
// quemadas: el par se resolvió desde la 1ª tx, no hay tick/rango). Las
// reconstruidas de subgraph SÍ tienen tick → usan la ficha completa.
function reconstructedCardEvm(p) {
  const chain = state.chains[p.chainKey] || { name: p.chainKey, color: "#a78bfa" };
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3";
  el.style.borderLeft = "3px solid #a78bfa";
  el.dataset.reconstructed = "1";
  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${chain.color || "#a78bfa"}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">${chain.name}</span>
          ${p.nftId ? `<span class="text-[11px] text-slate-500">· #${p.nftId}</span>` : ""}
        </div>
        <div class="font-semibold mt-0.5 flex items-center gap-1.5 min-w-0"><span class="truncate">${p.token0.symbol} / ${p.token1.symbol}</span>${poolPairChartHTML(p)}</div>
      </div>
      <div class="flex flex-col items-end gap-1 shrink-0">
        <span class="chip bg-slate-700 text-slate-300">cerrada</span>
        <span class="chip bg-violet-500/15 text-violet-300 border border-violet-500/30" title="Posición reconstruida del histórico on-chain (NFT quemado). Par resuelto desde la 1ª tx; fees e importes aproximados.">≈ reconstruida</span>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-2 text-xs">
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(
          `<span class="text-[10px] uppercase tracking-wide text-slate-500">Fees cobradas (aprox.)</span>`,
          `Valor realizable de las fees cobradas: lo retenido <b>idle</b> a precio de hoy, más lo vendido a USDC al precio del swap. Posición cerrada reconstruida del histórico on-chain → importe aproximado.`
        )}
        <div class="font-semibold text-emerald-400">${fmtUSD(p.feesUSD || 0)}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">retirado ${fmtUSD(p.withdrawnUSD || 0)}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">IL vs HODL</span>`, `IL vs HODL de una posición CERRADA: lo retirado frente a haber holdeado los depósitos, valorado al precio del DÍA DEL CIERRE (congelado, no se mueve con el mercado). Importe aproximado (reconstruido del histórico on-chain).`)}
        <div class="font-semibold ${pnlColor(p.ilUSD)}">${p.ilUSD == null ? "—" : fmtUSD(p.ilUSD)}</div>
        <div class="text-[10px] ${pnlColor(p.ilUSD)} mt-0.5">${p.ilPct == null ? "" : fmtPct(p.ilPct)}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2 col-span-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">PnL neto (realizado)</span>`, `PnL REALIZADO de la cerrada: retirado + fees − coste (depósitos al precio del día que entraste). El principal queda congelado al precio del cierre. Importe aproximado (reconstruido del histórico on-chain).`)}
        <div class="font-semibold ${pnlColor(p.pnlUSD)}">${p.pnlUSD == null ? "—" : fmtUSD(p.pnlUSD)}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">coste ${fmtUSD(p.depositedUSD)}${p.hodlUSD != null && Math.abs(p.hodlUSD - p.depositedUSD) > 0.01 ? " · HODL " + fmtUSD(p.hodlUSD) : ""}</div>
      </div>
    </div>
    <div class="text-[10px] text-slate-500">Reconstruida del histórico on-chain (NFT quemado). Par resuelto desde la 1ª tx; importes aproximados.</div>
  `;
  return el;
}

function positionCard(p) {
  if (p._lending) return lendingCard(p);
  if (p._curve) return curveCard(p);
  // Solo la ficha COMPACTA cuando NO hay rango (paridad cerradas↔abiertas: desde que el
  // rango se extrae del Mint de la 1ª tx, las quemadas de HyperEVM usan la ficha completa).
  if (p.reconstructed && p.tickLower == null) return reconstructedCardEvm(p);
  const chain = state.chains[p.chainKey];
  const el = document.createElement("article");
  el.className = "rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 hover:border-slate-700 transition";
  if (p.color) el.style.borderLeft = `3px solid ${p.color.line}`;

  const stateChip = p.closed
    ? `<span class="chip bg-slate-700 text-slate-300">cerrada</span>`
    : p.inRange
      ? `<span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">en rango</span>`
      : `<span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">fuera de rango</span>`;
  const reconChip = p.reconstructed
    ? `<span class="chip bg-violet-500/15 text-violet-300 border border-violet-500/30" title="Posición reconstruida del histórico on-chain (el NFT se quemó al cerrar). Fees cobradas e importes desde el subgraph; valor actual = 0.">≈ reconstruida</span>`
    : "";
  const rangeChip = reconChip ? `<div class="flex flex-col items-end gap-1 shrink-0">${stateChip}${reconChip}</div>` : stateChip;

  const date = new Date(p.openedAt * 1000).toISOString().slice(0, 10);

  el.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background:${p.color ? p.color.line : chain.color}"></span>
          <span class="text-[11px] uppercase tracking-wide text-slate-400">${chain.name}</span>
          <span class="text-[11px] text-slate-500">· #${p.nftId}</span>
          ${p._aerodrome ? `<span class="chip bg-sky-500/15 text-sky-300 border border-sky-500/30" title="Posición de Aerodrome Slipstream (liquidez concentrada)">Aerodrome${p.staked ? " · 🔒 staked" : ""}</span>` : ""}
        </div>
        <div class="font-semibold mt-0.5 flex items-center gap-1.5 min-w-0"><span class="truncate">${p.token0.symbol} / ${p.token1.symbol}</span>${poolPairChartHTML(p)}</div>
        <div class="text-[11px] text-slate-400">fee ${feeTierLabel(p.feeTier)} · abierta ${date}${p.closed && p.closedAt ? ` → cerrada ${new Date(p.closedAt * 1000).toISOString().slice(0, 10)}` : ""} (${Math.round(p.ageDays)}d)${p._aerodrome && p.aeroClaimable ? ` · <span class="text-fuchsia-300" title="AERO reclamable del gauge">AERO ${p.aeroClaimable.toFixed(4)}</span>` : ""}</div>
      </div>
      ${rangeChip}
    </div>

    ${rangeBarHTML(p.tickLower, p.tickUpper, p.tick, p.token0.decimals, p.token1.decimals, p.inRange, p.closed, p.token0.symbol, p.token1.symbol)}
    ${p._histIncompleta ? `<div class="text-[10px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded p-1.5">⏳ Historial incompleto: la liquidez de la cadena no cuadra con los movimientos que muestra el historial (falta alguno, normalmente uno recién hecho). Coste, PnL, IL y fees cobradas quedan en pausa —no se suman— hasta que cuadre; el valor y las pendientes sí son de ahora.</div>` : ""}

    <div class="grid grid-cols-2 gap-2 text-xs">
      <div class="bg-slate-950/40 rounded-lg p-2">
        <div class="text-[10px] uppercase tracking-wide text-slate-500">Valor actual</div>
        <div class="font-semibold">${fmtUSD(p.currentValueUSD)}</div>
        ${(() => {
          // % de cada token sobre el valor del pool. En concentrated liquidity
          // la composición cambia con el precio: posición en rango ≈ 50/50,
          // cerca del borde puede ir 90/10, fuera del rango 100% de un lado.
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
          `<span class="text-[10px] uppercase tracking-wide text-slate-500">Fees${p.rewardKind === "AERO" ? " (AERO)" : ""}</span>`,
          (p.rewardKind === "AERO"
            ? `Stakeada en el gauge de Aerodrome: el rendimiento son <b>emisiones de AERO</b>, no trading fees (esas van a los votantes veAERO). "Cobradas" = AERO ya reclamado en esta posición; "Pendientes" = AERO reclamable. Valorado al precio actual de AERO.`
            : p._feesRealizable
            ? `Fees cobradas a <b>valor realizable</b>: lo que sigues teniendo <b>idle</b> a precio de HOY; lo vendido a USDC y lo <b>recompoundeado</b> al pool, al precio del día (en el compound ya no flota como fee — su recorrido posterior lo cuenta el PnL de la posición). "Pendientes" usa precio actual.${p._feesAtCollectUSD != null ? ` <span style="color:#94a3b8">Al cobrarlas valían ${fmtUSD(p._feesAtCollectUSD)}.</span>` : ""}`
            : p.histBasis === "full"
            ? `Fees cobradas valoradas con el precio de cada token <b>en el momento de cada cobro</b> (snapshots del subgraph): el dinero real ganado, sin que le afecten movimientos de precio posteriores.`
            : p.histBasis === "mixed"
            ? `Fees cobradas valoradas <b>en parte</b> con precios históricos del subgraph y en parte con el precio actual (algunas fechas no tenían dato histórico). "Pendientes" usa precio actual.`
            : p.histBasis === "none"
            ? `Fees cobradas valoradas con el precio <b>ACTUAL</b> (no se obtuvo histórico — rate limit del proxy, o el subgraph no da precios de esos tokens). "Pendientes" usa precio actual.`
            : `Fees cobradas valoradas con el precio <b>ACTUAL</b> de los tokens (sin histórico: posición sin snapshots, HyperEVM RPC-only o error de red). NO refleja lo que valían al cobrarlas.`),
          (p.rewardKind === "AERO" ? ` <span title="Recompensa en AERO">🟣</span>` : p._feesRealizable ? ` <span title="Valor realizable">💵</span>` : p.histBasis === "full" ? ` <span title="Cálculo histórico">📜</span>` : "")
        )}
        <div class="font-semibold text-emerald-400 leading-tight"${p._feesRealizable ? ` title="Valor ACTUAL de las fees cobradas (retenidas a precio de hoy + vendidas a USDC al precio del swap)${p._feesAtCollectUSD != null ? ` · al cobrar: ${fmtUSD(p._feesAtCollectUSD)}` : ""}"` : ""}>${fmtUSD(p.feesUSD)} <span class="text-[10px] font-normal text-slate-400">cobradas${p.rewardKind === "AERO" ? " AERO" : ""}</span></div>
        <div class="text-amber-300 font-semibold leading-tight">${p.uncollectedUSD === null ? "n/d" : fmtUSD(p.uncollectedUSD)} <span class="text-[10px] font-normal text-slate-400">pendientes${p.rewardKind === "AERO" ? " AERO" : ""}</span></div>
        <div class="text-[10px] text-slate-400 mt-0.5">${!(typeof p.apr === "number" && isFinite(p.apr)) ? `APR ${p.rewardKind === "AERO" ? "AERO" : "fees"} ~ —` : infoToggle(
          `APR ${p.rewardKind === "AERO" ? "AERO" : "fees"} ~ ${p.apr.toFixed(1)}% · MPR ~ ${(p.apr / 12).toFixed(2)}%`,
          `Anualizado sobre el <b>capital medio</b> del periodo${p.aprBaseUSD ? " (" + fmtUSD(p.aprBaseUSD) + ")" : ""}, no sobre el de hoy. Si no fuera así, añadir liquidez hundiría el APR sin que el pool hubiera cambiado de ritmo: las fees viejas se repartirían entre un capital que aún no las ha generado.`)}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">IL vs HODL</span>`, `Valor actual del LP frente a haber mantenido (HODL) los tokens depositados. Estimación; no incluye gas.`)}
        <div class="font-semibold ${pnlColor(p.ilUSD)}">${fmtUSD(p.ilUSD)}</div>
        <div class="text-[10px] ${pnlColor(p.ilUSD)} mt-0.5">${fmtPct(p.ilPct)}</div>
      </div>
      <div class="bg-slate-950/40 rounded-lg p-2">
        ${infoToggle(`<span class="text-[10px] uppercase tracking-wide text-slate-500">PnL neto</span>`, `Resultado ABSOLUTO: valor actual + retirado + fees − coste real (lo depositado valorado al precio del día que entraste). Incluye el Δ de precio de los tokens. Estimación; NO incluye gas.`)}
        <div class="font-semibold ${pnlColor(p.pnlUSD)}">${fmtUSD(p.pnlUSD)}</div>
        ${pnlInBaseHTML(p.pnlUSD, p.token0.symbol, p.token1.symbol, p.token0.priceUSD, p.token1.priceUSD)}
        <div class="text-[10px] text-slate-400 mt-0.5">coste ${fmtUSD(p.depositedUSD)}${p.hodlUSD != null && Math.abs(p.hodlUSD - p.depositedUSD) > 0.01 ? " · HODL " + fmtUSD(p.hodlUSD) : ""}</div>
        ${pnlBreakdownHTML(p.pnlUSD, p.ilUSD, (p.feesUSD || 0) + (p.uncollectedUSD || 0))}
      </div>
    </div>

    <details class="text-xs">
      <summary class="text-slate-400 hover:text-slate-200">▾ detalles</summary>
      <div class="mt-2 space-y-1 text-slate-400">
        <div>Pool: <a href="${chain.explorer}/address/${p.poolId}" target="_blank" class="font-mono text-slate-300 hover:text-fuchsia-300">${shortAddr(p.poolId)}</a></div>
        <div>Rango ticks: ${p.tickLower} → ${p.tickUpper} (actual: ${p.tick})</div>
        <div>Depositado: ${fmtToken(Number(p.raw.depositedToken0), p.token0.symbol)} + ${fmtToken(Number(p.raw.depositedToken1), p.token1.symbol)}</div>
        <div>Retirado: ${fmtToken(Number(p.raw.withdrawnToken0), p.token0.symbol)} + ${fmtToken(Number(p.raw.withdrawnToken1), p.token1.symbol)}</div>
        <div>Fees raw: ${fmtToken(Number(p.raw.collectedFeesToken0), p.token0.symbol)} + ${fmtToken(Number(p.raw.collectedFeesToken1), p.token1.symbol)}</div>
      </div>
    </details>
    ${eventLogHTML(p)}
    ${managementFooterHTML(managementLinkEVM(p))}
  `;
  return el;
}

// ============================================================================
// Charts
// ============================================================================

function setChartsCols(twoCols) {
  const sec = document.getElementById("charts-section");
  if (sec) sec.classList.toggle("lg:grid-cols-2", twoCols);
}

function renderCharts() {
  const section = document.getElementById("charts-section");
  if (!state.positions.length) { section.classList.add("hidden"); return; }
  section.classList.remove("hidden");
  setChartsCols(false); // por defecto solo "Valor por posición" a ancho completo; fees se añade si hay datos
  renderValueChart();
  // fees chart se renderiza tras cargar snapshots
}

// barValueLabels (plugin Chart.js) vive en common.js (compartido con sol/app.js).

function renderValueChart() {
  const top = [...state.positions]
    .sort((a, b) => b.currentValueUSD - a.currentValueUSD)
    .slice(0, 8);
  const labels = top.map((p) => p._lending ? `${p.asset} Lend·${p.chainName}` : p._curve ? `${p.symbol || p.name}·${p.chainName}` : `${p.token0.symbol}/${p.token1.symbol} #${p.nftId.slice(-4)}`);
  const data = top.map((p) => p.currentValueUSD);
  const bg = top.map((p) => (p.color ? p.color.line : (state.chains[p.chainKey] ? state.chains[p.chainKey].color : "#34d399")));

  const opts = chartBaseOptions();
  opts.plugins.legend.display = false;          // sin leyenda
  opts.layout = { padding: { top: 20 } };        // hueco para la etiqueta de la barra más alta

  if (charts.value) charts.value.destroy();
  charts.value = new Chart(document.getElementById("chart-value"), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Valor (USD)", data, backgroundColor: bg, borderRadius: 6 }],
    },
    options: opts,
    plugins: [barValueLabels],
  });
}

// Color distinto por pool usando el ángulo áureo para máxima separación visual
function distinctColor(i) {
  const hue = Math.round((i * 137.508) % 360);
  return { line: `hsl(${hue} 70% 60%)`, fill: `hsl(${hue} 70% 60% / 0.15)` };
}

// Convierte un HEX a un objeto { line, fill } compatible con el resto del código.
// fill = mismo color con 15 % alpha. Tolera tanto #RGB como #RRGGBB.
function hexToColorObj(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return { line: `rgb(${r} ${g} ${b})`, fill: `rgb(${r} ${g} ${b} / 0.15)` };
}

// Asigna un color estable a cada posición. Mismo color para todas las posiciones de
// la MISMA red (Ethereum siempre azul morado, Arbitrum azul claro, etc.). Los lending
// (Revert) van con su color de chain igualmente. Si no hay chain → fallback rotativo.
function assignColors(list) {
  list.forEach((p, i) => {
    const chain = p.chainKey && state.chains[p.chainKey];
    p.color = (chain && hexToColorObj(chain.color)) || distinctColor(i);
  });
}

// Construye las series de fees acumuladas (igual que el portfolio): snapshots del
// subgraph para posiciones indexadas + timelineSeries reconstruidas de eventos
// (HyperEVM por RPC/Blockscout y Revert Lend). Luego las pinta.
async function updateFeesChart() {
  let series = [];
  // 1) Posiciones de subgraph → snapshots (fees cobradas acumuladas)
  const subgraphPos = (state.positions || []).filter((p) => !p._lending && !p._rpcOnly && p.id);
  let didHist = false;
  if (subgraphPos.length) {
    try {
      const bundles = await fetchSnapshotsForChart(subgraphPos);
      series = series.concat(await buildPortfolioTimeline(bundles.filter((b) => b.snapshots.length))); // valora con precios históricos + fija PnL
      didHist = true;
    } catch (e) { console.warn("snapshots fees chart:", e); }
  }
  // 2) HyperEVM (RPC) + lending → series ya reconstruidas de eventos on-chain
  for (const p of (state.positions || [])) {
    if (p.timelineSeries && p.timelineSeries.length) {
      const label = p._lending ? `Revert Lend ${p.chainName}` : p._curve ? `Curve ${(p.symbol || p.name || "").slice(0, 16)} ${p.chainName}` : `${p.token0.symbol}/${p.token1.symbol}`;
      series.push({ label, points: p.timelineSeries });
    }
  }
  renderFeesChart(series);
  // buildPortfolioTimeline pudo actualizar coste base/PnL históricos → refrescar tarjetas
  if (didHist) { renderSummary(); renderPositions(); }
}

// Series originales (sin filtrar) — el input del umbral re-renderiza desde aquí
let _feesChartSeries = [];

// Pinta el gráfico de "Fees acumuladas" a partir de series [{label, points:[{ts,feesUSD}]}]
// + mini-resumen + leyenda ordenada + filtro por umbral configurable + stepped lines.
function renderFeesChart(series) {
  if (Array.isArray(series)) _feesChartSeries = series;
  const all = _feesChartSeries || [];
  const panel = document.getElementById("fees-chart-panel");
  const summaryEl = document.getElementById("fees-chart-summary");
  if (summaryEl) summaryEl.classList.add("hidden");
  if (!all.length) { if (panel) panel.classList.add("hidden"); setChartsCols(false); return; }
  if (panel) panel.classList.remove("hidden");
  setChartsCols(true);

  // Total cobrado por serie (último punto = acumulado final), orden desc
  const withTotals = all.map((s) => ({
    series: s,
    total: s.points && s.points.length ? (s.points[s.points.length - 1].feesUSD || 0) : 0,
  })).sort((a, b) => b.total - a.total);

  // Umbral configurable persistido en localStorage
  const inp = document.getElementById("fees-min-threshold");
  const minThreshold = Math.max(0, Number((inp && inp.value) || 0));
  const visible = withTotals.filter((x) => x.total >= minThreshold);
  const hiddenCount = withTotals.length - visible.length;

  // Mini-resumen
  const grandTotal = withTotals.reduce((s, x) => s + x.total, 0);
  if (summaryEl && withTotals.length && grandTotal > 0) {
    const top = withTotals[0];
    const pct = (top.total / grandTotal) * 100;
    let html = `📈 <span class="text-slate-200 font-semibold">Pool top:</span> ${top.series.label} → <span class="text-emerald-300">${fmtUSD(top.total)}</span> <span class="text-slate-500">(${pct.toFixed(1)}% del total cobrado · ${fmtUSD(grandTotal)} en ${withTotals.length} ${withTotals.length === 1 ? "pool" : "pools"})</span>`;
    if (hiddenCount > 0) html += ` <span class="text-slate-500">· ${hiddenCount} ${hiddenCount === 1 ? "pool oculta" : "pools ocultas"} por umbral</span>`;
    summaryEl.innerHTML = html;
    summaryEl.classList.remove("hidden");
  }

  const datasets = visible.map((x, idx) => {
    const c = distinctColor(idx);
    return {
      label: x.series.label,
      data: (x.series.points || []).map((pt) => ({ x: pt.ts, y: pt.feesUSD || 0 })),
      borderColor: c.line,
      backgroundColor: c.fill,
      stepped: "after",
      pointRadius: 0,
      borderWidth: 2,
    };
  });
  if (charts.fees) charts.fees.destroy();
  if (!datasets.length) return; // todo filtrado por umbral
  charts.fees = new Chart(document.getElementById("chart-fees"), {
    type: "line",
    data: { datasets },
    options: chartBaseOptions({ time: true }),
  });
}

// Wire del input del umbral (una sola vez por carga del iframe)
(function _wireFeesThreshold() {
  try {
    const inp = document.getElementById("fees-min-threshold");
    if (!inp) return;
    const saved = store.getItem("lp:feesMinThreshold");
    if (saved !== null) inp.value = saved;
    inp.addEventListener("input", () => {
      store.setItem("lp:feesMinThreshold", String(inp.value || 0));
      renderFeesChart(null); // re-render con las series ya cargadas
    });
  } catch (e) { /* ignore */ }
})();

function chartBaseOptions({ time = false } = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: "#cbd5e1", font: { size: 10 } } },
      tooltip: {
        callbacks: {
          title: time
            ? (items) => items.length ? new Date(items[0].parsed.x).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : ""
            : undefined,
          label: (ctx) => `${ctx.dataset.label}: ${fmtUSD(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: time
        ? { type: "linear", ticks: { color: "#94a3b8", maxTicksLimit: 8, callback: (v, i, ticks) => { const f = (x) => new Date(x).toISOString().slice(0, 10); const cur = f(v); const prev = i > 0 && ticks[i - 1] ? f(ticks[i - 1].value) : null; return cur === prev ? "" : cur; } }, grid: { color: "#1e293b" } }
        : { ticks: { color: "#94a3b8" }, grid: { color: "#1e293b" } },
      y: { ticks: { color: "#94a3b8", callback: (v) => fmtUSDc(v) }, grid: { color: "#1e293b" } },
    },
  };
}

// ============================================================================
// Main analyze flow
// ============================================================================

function isValidAddress(addr) {
  return /^0x[a-fA-F0-9]{40}$/.test(addr);
}

// Normaliza las posiciones EVM para el portfolio del shell — y para el modo
// headless (misma proyección en ambos). En headless positionCard/lendingCard no
// pueden construir DOM → el try/catch deja cardHTML="" y el resto de campos van
// completos (era ya el comportamiento ante cualquier fallo de render).
function toPortfolioItems() {
  return (state.positions || []).map((p) => {
    // cardHTML: la MISMA ficha que se ve en Quick (misma función positionCard/lendingCard)
    // → Portfolio y Quick siempre consistentes.
    let cardHTML = "";
    try { cardHTML = (p._lending ? lendingCard(p) : positionCard(p)).outerHTML; } catch (e) {}
    if (p._lending) {
      return {
        kind: "evm", lending: true, cardHTML,
        venue: `Revert Lend · ${p.chainName}`,
        pair: `${p.asset} (lending)`,
        valueUSD: p.currentValueUSD || 0,
        feesUSD: p.gainsUSD || 0,           // interés ganado
        feesPendingUSD: 0,
        ilUSD: null,
        pnlUSD: p.gainsUSD == null ? null : p.gainsUSD,
        apr: typeof p.apr === "number" ? p.apr : null,
        inRange: !p.closed, closed: !!p.closed, reconstructed: !!p.reconstructed,
        id: p.vault || "",
        chainKey: p.chainKey || "", // aditivo (observación)
      };
    }
    if (p._curve) {
      return {
        kind: "evm", curve: true, cardHTML,
        venue: `Curve · ${p.chainName}`,
        pair: p.symbol || p.name || "Curve",
        valueUSD: p.currentValueUSD || 0,
        feesUSD: 0, feesPendingUSD: 0, ilUSD: null, pnlUSD: null, apr: null,
        inRange: true, closed: false, reconstructed: false,
        id: p.poolAddr || "",
        pool: p.poolAddr || "", chainKey: p.chainKey || "", // aditivos (observación)
      };
    }
    return {
      kind: "evm", cardHTML,
      venue: (state.chains[p.chainKey] && state.chains[p.chainKey].name) || p.chainKey,
      pair: `${p.token0.symbol}/${p.token1.symbol}`,
      valueUSD: p.currentValueUSD || 0,
      feesUSD: p.feesUSD || 0,
      feesPendingUSD: p.uncollectedUSD == null ? null : p.uncollectedUSD,
      ilUSD: p.ilUSD == null ? null : p.ilUSD,
      pnlUSD: p.pnlUSD == null ? null : p.pnlUSD,
      apr: typeof p.apr === "number" && isFinite(p.apr) ? p.apr : null,
      inRange: !!p.inRange,
      closed: !!p.closed,
      reconstructed: !!p.reconstructed,
      tickLower: p.tickLower, tickUpper: p.tickUpper, tick: p.tick,
      dec0: p.token0.decimals, dec1: p.token1.decimals,
      id: String(p.nftId || ""),
      // Aditivos (observación): dirección del pool + chain, para gráficos/OHLCV externos
      pool: String(p.poolId || ""), chainKey: p.chainKey || "",
    };
  });
}

// ── Núcleo del análisis SIN DOM (headless: Node / Worker / tests) ─────────────
// Pipeline COMPLETO de cálculo (LPs multi-chain + lending + Curve + Aerodrome +
// idle + indicadores) extraído de analyze(): puebla state.* y devuelve el resumen.
// analyze() (navegador) delega aquí sin cambiar comportamiento; un Worker/Node
// llama a analyzeAddressHeadless() más abajo. El progreso sale por opts.onStatus
// (por defecto setStatus, que headless ya es no-op seguro).
async function analyzeAddressCore(addr, opts = {}) {
  const onStatus = opts.onStatus || setStatus;
  state.address = addr;
  state.positions = [];
  onStatus(`Consultando ${state.selectedChains.length} red(es)…`, "info");
  // Las CINCO familias (LPs Uni V3, Revert Lend, Curve, Aerodrome e idle) son
  // independientes entre sí → EN PARALELO. En serie, la pared del análisis sumaba
  // sus latencias (medido en P4: ~10s de huecos sin red — backoffs/timeouts de una
  // fase que podían solaparse con el trabajo de las demás). El ORDEN de
  // state.positions se conserva (LP → lending → Curve → Aero, como siempre) porque
  // se rellena AL FINAL en ese orden fijo: fichas y colores no dependen de qué
  // promesa termine antes. Cada familia conserva su try/catch (best-effort).
  let positions = [], errors = [], skipped = [];
  const [lpRes, lendingRes, curveRes, aeroRes, idleRes] = await Promise.all([
    // fetchAllPositions puede LANZAR si una chain (p.ej. subgraph de Base) cae.
    // Lo aislamos para que lending + Curve se sigan analizando igualmente.
    fetchAllPositions(addr).catch((e) => {
      console.warn("fetchAllPositions:", e);
      return { positions: [], errors: [{ chainKey: "evm", __error: e }], skipped: [] };
    }),
    // Revert Lend (vaults ERC-4626) — se añade como posiciones de tipo "lending"
    fetchRevertLending(addr).catch((e) => { console.warn("Revert Lend:", e); return []; }),
    // Curve Finance (LP/gauge ERC-20) — autodetectado por cruce con tokens del wallet
    fetchCurvePositions(addr).catch((e) => { console.warn("Curve:", e); return []; }),
    // Aerodrome Slipstream (CL, fork Uni V3) en Base — incl. stakeadas en gauge.
    // Acotado a 40s (el race devuelve en cuanto termina, no espera el tope) como RED DE SEGURIDAD
    // por si el descubrimiento se cuelga. El timing fino vive DENTRO de fetchAerodromePositions:
    // intenta con histórico (15s) y, si no llega, reintenta sin histórico (rápido) para que la card
    // SIEMPRE aparezca en frío. Peor caso interno ~26s (descubrimiento + 15s + reintento) < 40s.
    Promise.race([fetchAerodromePositions(addr), new Promise((res) => setTimeout(() => res([]), 40000))])
      .catch((e) => { console.warn("Aerodrome:", e); return []; }),
    // Tokens "idle" en wallet (no metidos en LPs) — por cada red seleccionada que
    // tenga Blockscout. Fallback de precios via DefiLlama.
    (async () => {
      try {
        const chainsForIdle = state.selectedChains.filter((k) => state.chains[k]?.blockscoutApi);
        const tokenLists = await Promise.all(chainsForIdle.map((k) => fetchIdleTokensEVM(k, addr)));
        return tokenLists.flat();
      } catch (e) { console.warn("idle tokens:", e); return []; }
    })(),
  ]);
  ({ positions, errors, skipped } = lpRes);
  state.positions = positions;
  if (lendingRes.length) state.positions.push(...lendingRes);
  if (curveRes.length) state.positions.push(...curveRes);
  if (aeroRes && aeroRes.length) state.positions.push(...aeroRes);
  assignColors(state.positions);
  state.idleTokens = quitarValorEstafas(idleRes);
  // Con las posiciones ya en la mano: memo + rescate de lo que el idle no pudo ver
  // (corre en paralelo con ellas, así que antes no las tenía). Best-effort.
  try { await rescatarTokensDePosicionesEVM(addr); } catch (e) { console.warn("[idle] rescate por posiciones:", e); }

  // Indicador idle "¿buen momento para pasar a USDC?" (entrada + rango 30d).
  // best-effort: nunca rompe el análisis si DefiLlama / histórico fallan.
  try { await enrichIdleIndicatorsEVM(addr); } catch (e) { console.warn("[idle-indicator-evm]", e); }

  const skippedNote = skipped.length ? ` (saltadas: ${skipped.map((s) => state.chains[s.chainKey].name).join(", ")})` : "";
  const lendN = state.positions.filter((p) => p._lending).length;
  const curveN = state.positions.filter((p) => p._curve).length;
  const lpN = positions.length;
  // Resumen estructurado del análisis para el shell (banner de resultado)
  state.analysisStatus = {
    ok: errors.length === 0,
    errors: errors.map((e) => ({ source: state.chains[e.chainKey]?.name || e.chainKey, reason: classifyError(e.__error).text })),
  };

  // Mensaje final (idéntico al histórico de analyze(); el caller decide dónde mostrarlo)
  let statusMsg, statusKind;
  if (errors.length) {
    // Clasificar errores por causa y nombrar las redes afectadas
    const byCat = new Map();
    for (const e of errors) {
      const c = classifyError(e.__error);
      if (!byCat.has(c.text)) byCat.set(c.text, { cat: c.cat, chains: [] });
      byCat.get(c.text).chains.push(state.chains[e.chainKey].name);
    }
    const detail = [...byCat.entries()].map(([text, v]) => `${v.chains.join(", ")} (${text})`).join(" · ");
    const allAuth = [...byCat.values()].every((v) => v.cat === "auth");
    const lead = lpN > 0
      ? `${lpN} posiciones${lendN ? ` + ${lendN} lending` : ""}, pero no se pudo consultar: `
      : allAuth
        ? "Para analizar, inicia sesión o configura tu API key en Settings. Sin consultar: "
        : "No se pudo consultar: ";
    statusMsg = `${lead}${detail}.${skippedNote}`;
    statusKind = allAuth && lpN === 0 ? "info" : "err";
  } else if (state.positions.length === 0) {
    statusMsg = `Sin posiciones para ${shortAddr(addr)} en las redes seleccionadas (todo consultado correctamente).${skippedNote}`;
    statusKind = "info";
  } else {
    const lendNote = lendN ? ` + ${lendN} en Revert Lend` : "";
    const curveNote = curveN ? ` + ${curveN} en Curve` : "";
    statusMsg = `${lpN} posiciones de LP${lendNote}${curveNote}.${skippedNote}`;
    statusKind = "ok";
  }
  // Backfill de fees pendientes por RPC: headless se espera INLINE (el Worker quiere
  // números finales). En navegador NO se pide aquí (awaitBackfill=false): lo orquesta
  // analyze() en segundo plano con render, exactamente como siempre.
  if (opts.awaitBackfill && positions.length) {
    const pendingRPC = positions.filter((p) => p.uncollected === null && !p.reconstructed && chainTieneRpc(p.chainKey)).length;
    if (pendingRPC > 0) {
      try { await backfillUncollectedFromRPC(positions, opts.onBackfillTick || (() => {})); } catch (e) { console.warn("backfill:", e); }
    }
  }
  return { positions, errors, skipped, statusMsg, statusKind, lpN, lendN, curveN };
}

// Punto de entrada HEADLESS (Worker/Node): análisis completo sin DOM. Devuelve
// además los items estilo portfolio (misma proyección que consume el shell) y
// las fees a valor realizable. NO construye el timeline histórico (pesado; el
// vigilante 24/7 de MVP-2 necesita estado actual, no la serie).
async function analyzeAddressHeadless(addr, opts = {}) {
  if (!isValidAddress(addr)) throw new Error("Dirección EVM no válida (0x + 40 hex).");
  if (!state.selectedChains.length) throw new Error("Sin redes seleccionadas (siembra lp:selectedChains).");
  const r = await analyzeAddressCore(addr, {
    onStatus: opts.onStatus || (() => {}),
    awaitBackfill: opts.awaitBackfill !== false,
    onBackfillTick: opts.onBackfillTick,
  });
  // Fees cobradas a valor realizable + AERO como fees (mismos pasos best-effort
  // que corre el flujo del shell tras el análisis; ambos sin DOM).
  try { await enrichRealizableFeesEVM(addr); } catch (e) { console.warn("[realizable-evm]", e); }
  try { applyAerodromeAeroAsFees(state.positions); } catch (e) {}
  try { recomputeAprLP(state.positions); } catch (e) { console.warn("[apr-medio]", e); }
  return { ...r, items: toPortfolioItems(), idleTokens: state.idleTokens || [], analysisStatus: state.analysisStatus, feesRealizableUSD: state._feesRealizableUSD };
}

async function analyze() {
  const addr = document.getElementById("addr-input").value.trim();
  if (!isValidAddress(addr)) { setStatus("Dirección EVM no válida (0x + 40 hex).", "err"); return; }
  if (!state.selectedChains.length) { setStatus("Selecciona al menos una red.", "err"); return; }
  // Solo exigimos API key si alguna red seleccionada usa subgraph (no RPC-only)
  const needsApiKey = state.selectedChains.some(k => state.chains[k]?.subgraphId && !state.chains[k]?.nftManagerAddress);
  if (needsApiKey && !state.apiKey && !PROXY_BASE) { setStatus("Falta API key de The Graph. Abre Settings.", "err"); openSettings(); return; }

  setLoading(true);

  document.getElementById("empty-state").classList.add("hidden");
  document.getElementById("positions-section").classList.add("hidden");
  document.getElementById("summary-section").classList.add("hidden");
  document.getElementById("charts-section").classList.add("hidden");

  try {
    // Núcleo compartido con el modo headless; el progreso sigue saliendo por setStatus.
    const { positions, statusMsg, statusKind } = await analyzeAddressCore(addr);
    setStatus(statusMsg, statusKind);

    renderAll();

    // Gráfico de fees acumuladas: mismas series que el portfolio (snapshots del
    // subgraph + timelineSeries reconstruidas de eventos para HyperEVM/lending),
    // así también aparecen las fees de HyperEVM.
    updateFeesChart();

    if (positions.length) {
      // Backfill por RPC de fees no cobradas en chains con tickField scalar
      const pendingRPC = positions.filter((p) => p.uncollected === null && !p.reconstructed && chainTieneRpc(p.chainKey)).length;
      if (pendingRPC > 0) {
        const baseMsg = document.getElementById("status-msg").textContent;
        backfillUncollectedFromRPC(positions, (done) => {
          setStatus(`${baseMsg} · RPC ticks ${done}/${pendingRPC}…`, "info");
        }).then((n) => {
          if (n > 0) {
            setStatus(`${baseMsg} · fees pendientes vía RPC: ${n} posiciones actualizadas.`, "ok");
            renderAll();
          }
        });
      }
    }
  } catch (e) {
    console.error(e);
    setStatus(`Error: ${e.message}`, "err");
    state.analysisStatus = { ok: false, errors: [{ source: "EVM", reason: (classifyError(e?.message) || {}).text || (e?.message || "error") }] };
  } finally {
    setLoading(false);
  }
}

// ============================================================================
// Init
// ============================================================================

function init() {
  renderChainChips();
  document.getElementById("btn-settings").onclick = openSettings;
  document.getElementById("btn-analyze").onclick = analyze;
  document.getElementById("addr-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") analyze();
  });
  document.getElementById("sort-by").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    renderPositions();
  });

  if (!state.apiKey && !PROXY_BASE) {
    setStatus("Configura tu API key de The Graph en Settings antes de analizar.", "info");
  }
}

if (HAS_DOM) document.addEventListener("DOMContentLoaded", init);

// ============================================================================
// Modo embebido (cuando corre dentro del shell unificado lp-analyzer)
// ============================================================================
(function () {
  if (typeof window === "undefined") return; // headless (Node/Worker): sin capa embed
  if (window.parent === window) return; // no embebido
  const style = document.createElement("style");
  // Cuando estamos embebidos: ocultamos header, input block y el summary interno
  // (el shell pinta uno propio idéntico al de Portfolio sobre el iframe).
  style.textContent = "header{display:none!important}#addr-block{display:none!important}#input-section{margin-top:0}#summary-section{display:none!important}";
  document.head.appendChild(style);
  document.documentElement.classList.add("embedded");
  // toPortfolioItems (normalización para el shell) vive ahora a nivel de módulo
  // (junto a analyzeAddressCore): la usa también el modo headless → una sola proyección.
  window.addEventListener("message", (e) => {
    const d = e.data || {};
    if (d.type === "lp-clear") {
      if (typeof state !== "undefined") state.positions = [];
      ["positions-section", "summary-section", "charts-section", "fees-chart-panel"].forEach((id) => { const e = document.getElementById(id); if (e) e.classList.add("hidden"); });
      const es = document.getElementById("empty-state"); if (es) es.classList.remove("hidden");
      const sm = document.getElementById("status-msg"); if (sm) sm.classList.add("hidden");
      const inp = document.getElementById("addr-input"); if (inp) inp.value = "";
    } else if (d.type === "lp-set-token") {
      proxyToken = d.token || "";
    } else if (d.type === "lp-invalidate-hist") {
      // Tras un cobro/compound, el módulo active/ (solo en [pro]) pide invalidar
      // el caché del histórico de una posición (clave `${apiBase}:${tokenId}`)
      // para que el siguiente análisis relea los eventos on-chain y muestre el
      // cobro nuevo en los logs sin esperar a que expire HIST_CACHE_TTL (10 min).
      // Si no viene tokenId, limpia todo el caché de histórico. En [main] nadie
      // envía este mensaje (no hay módulos active), así que es no-op.
      try {
        if (d.tokenId != null) {
          const suffix = ":" + String(d.tokenId);
          for (const k of [..._histCache.keys()]) if (k.endsWith(suffix)) _histCache.delete(k);
        } else {
          _histCache.clear();
        }
      } catch (_) {}
    } else if (d.type === "lp-set-fx") {
      if (typeof setCurrency === "function") setCurrency(d.rate, d.sym);
      if (typeof renderAll === "function" && (state.positions || []).length) renderAll();
    } else if (d.type === "lp-apply-keys") {
      // El shell envía las API keys que configura el admin en su modal de Settings.
      // Las guardamos como override del proxy (lo que ya hacía openSettings/saveSettings).
      if (typeof d.graph === "string") {
        state.apiKey = d.graph;
        try { store.setItem("lp:apiKey", d.graph); } catch (e) {}
      }
      if (typeof d.etherscan === "string") state.etherscanKey = d.etherscan; // failover client-side (cifrada en Firestore por el shell)
      if (typeof d.hypersync === "string") state.hypersyncKey = d.hypersync; // HyperSync directo client-side (getLogs al head en HyperEVM)
    } else if (d.type === "lp-analyze" && typeof d.address === "string") {
      const input = document.getElementById("addr-input");
      if (input) input.value = d.address;
      Promise.resolve(typeof analyze === "function" ? analyze() : null)
        .finally(() => {
          // Enviar al shell los items normalizados (= mismos datos que Portfolio) para
          // que pinte su resumen Quick idéntico al global. Tolera errores.
          try {
            const items = (typeof toPortfolioItems === "function") ? toPortfolioItems() : [];
            const analysisStatus = state.analysisStatus || { ok: true, errors: [] };
            const idleTokens = state.idleTokens || [];
            window.parent.postMessage({ type: "lp-summary", app: "evm", items, analysisStatus, idleTokens }, "*");
          } catch (e) {}
          try { window.parent.postMessage({ type: "lp-analyze-done", app: "evm" }, "*"); } catch (e) {}
        });
    } else if (d.type === "lp-open-settings") {
      if (typeof openSettings === "function") openSettings();
    } else if (d.type === "lp-set-chains" && Array.isArray(d.chains)) {
      state.selectedChains = d.chains.slice();
      store.setItem("lp:selectedChains", JSON.stringify(state.selectedChains));
      if (typeof renderChainChips === "function") renderChainChips();
    } else if (d.type === "lp-portfolio-analyze" && typeof d.address === "string") {
      const input = document.getElementById("addr-input");
      if (input) input.value = d.address;
      Promise.resolve(typeof analyze === "function" ? analyze() : null)
        .then(async () => {
          // Esperar backfill RPC antes de enviar resultado (Arbitrum/Base usan tickField scalar)
          const needsRPC = (state.positions || []).filter((p) => p.uncollected === null && !p.reconstructed && chainTieneRpc(p.chainKey));
          if (needsRPC.length > 0) await backfillUncollectedFromRPC(state.positions).catch(() => {});
          // Snapshots para línea temporal de fees
          let timeline = [];
          try {
            // Incluimos también las cerradas (tienen snapshots históricos); siempre
            // cuentan en el Histórico (cada serie va tagueada con `closed`).
            // Solo posiciones LP de subgraph con id: las de lending (Revert Lend, sin
            // `id`, usan `vault`) y las RPC-only (HyperEVM, sin subgraph) no tienen
            // positionSnapshots → pedirlas daba warnings "#undefined"/"sin subgraph"
            // y peticiones fallidas. Su histórico ya viene por `timelineSeries`.
            const toFetch = (state.positions || [])
              .filter((p) => !p._lending && !p._rpcOnly && p.id && state.chains[p.chainKey]?.subgraphId)
              .slice(0, 20);
            if (toFetch.length) {
              const bundles = await Promise.all(toFetch.map(async (p) => {
                try {
                  const data = await gql(p.chainKey, SNAPSHOTS_QUERY, { positionId: p.id });
                  const snaps = data.positionSnapshots || [];
                  // Stash en la posición para que positionCard pueda renderizar
                  // el accordion de logs sin tener que volver a consultar.
                  p._snapshots = snaps;
                  return { position: p, snapshots: snaps };
                } catch (e) {
                  // Surface in console — antes era catch silencioso → la card
                  // mostraba "actual" sin pista del error de fondo.
                  console.warn(`[snapshots] failed for ${p.chainKey} #${p.nftId}:`, e?.message || e);
                  return { position: p, snapshots: [] };
                }
              }));
              const withSnaps = bundles.filter((b) => b.snapshots.length).length;
              console.log(`[timeline] ${withSnaps}/${bundles.length} posiciones con snapshots`);
              timeline = await buildPortfolioTimeline(bundles);
              // Diagnóstico final: cuántas terminaron con histBasis seteado
              const full   = bundles.filter((b) => b.position.histBasis === "full").length;
              const mixed  = bundles.filter((b) => b.position.histBasis === "mixed").length;
              const none   = bundles.filter((b) => b.position.histBasis === "none").length;
              const undef  = bundles.filter((b) => b.position.histBasis === undefined).length;
              console.log(`[timeline] histBasis: ${full} full · ${mixed} mixed · ${none} none (todo current por tokenDayDatas vacío) · ${undef} sin timeline (sin snapshots)`);
            }
          } catch (e) { console.warn("timeline build failed:", e); }
          // añadir series propias de HyperEVM (RPC) y lending (reconstruidas de eventos)
          for (const p of (state.positions || [])) {
            if (p.timelineSeries && p.timelineSeries.length) {
              const label = p._lending ? `Revert Lend ${p.chainName}` : p._curve ? `Curve ${(p.symbol || p.name || "").slice(0, 16)} ${p.chainName}` : `${p.token0.symbol}/${p.token1.symbol}`;
              timeline.push({ posId: p.id || p.vault || label, label, points: p.timelineSeries, closed: !!p.closed });
            }
          }
          // Fees cobradas a valor REALIZABLE (parte A+B). Después del timeline,
          // que es quien fija feesUSD por posición. best-effort: nunca rompe.
          try { await enrichRealizableFeesEVM(d.address); } catch (e) { console.warn("[realizable-evm]", e); }
          try { applyAerodromeAeroAsFees(state.positions); } catch (e) {}
          try { recomputeAprLP(state.positions); } catch (e) { console.warn("[apr-medio]", e); }
          const status = (document.getElementById("status-msg") || {}).textContent || "";
          const analysisStatus = state.analysisStatus || { ok: true, errors: [] };
          const idleTokens = state.idleTokens || [];
          window.parent.postMessage({ type: "lp-result", app: "evm", reqId: d.reqId, address: d.address, items: toPortfolioItems(), status, timeline, analysisStatus, idleTokens, feesRealizableUSD: state._feesRealizableUSD }, "*");
        })
        .catch((err) => {
          window.parent.postMessage({ type: "lp-result", app: "evm", reqId: d.reqId, address: d.address, items: [], status: "error", error: String(err), idleTokens: [], analysisStatus: { ok: false, errors: [{ source: "EVM", reason: String(err) }] } }, "*");
        });
    }
  });
  try { window.parent.postMessage({ type: "lp-ready", app: "evm" }, "*"); } catch (e) {}
})();
