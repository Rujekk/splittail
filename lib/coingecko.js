// CoinGecko API client (server-side only — the key never reaches the browser).
// Base: https://pro-api.coingecko.com/api/v3, header x-cg-pro-api-key.
// Shapes verified live against the Analyst plan on 2026-12-11:
// - GET /onchain/search/pools?query=&network=solana -> { data: [pool] },
//   pool.attributes: name "SYM / SOL", base_token_price_usd, reserve_in_usd,
//   price_change_percentage.h24; mint in relationships.base_token.data.id
//   ("solana_<mint>").
// - GET /onchain/networks/solana/tokens/{mint} -> { data: { attributes:
//   { name, symbol, decimals, price_usd, total_reserve_in_usd, volume_usd } } }
// - GET /onchain/networks/solana/trending_pools -> { data: [pool] }
const BASE = "https://pro-api.coingecko.com/api/v3";

export function hasKey() {
  return Boolean(process.env.COINGECKO_API_KEY);
}

// Small in-memory cache + honest error surface (429 stays a 429, never a
// fabricated price). Cache TTL keeps a bill-splitting session well inside
// the Analyst plan's rate limits.
const cache = new Map();
const TTL_MS = 30_000;

async function cg(path) {
  if (!hasKey()) {
    const err = new Error("COINGECKO_API_KEY is not set — live mode unavailable, sample mode only.");
    err.code = "NO_KEY";
    throw err;
  }
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.body;
  const res = await fetch(BASE + path, {
    headers: { "x-cg-pro-api-key": process.env.COINGECKO_API_KEY, accept: "application/json" },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 300) }; }
  if (!res.ok) {
    const err = new Error(
      res.status === 429
        ? "CoinGecko rate limit hit — wait a few seconds and retry. No price was invented."
        : `CoinGecko ${res.status} on ${path}`,
    );
    err.status = res.status;
    throw err;
  }
  cache.set(path, { at: Date.now(), body });
  return body;
}

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const mintOf = (pool) => {
  const id = pool?.relationships?.base_token?.data?.id ?? "";
  return id.startsWith("solana_") ? id.slice("solana_".length) : null;
};

function poolToToken(pool) {
  const a = pool?.attributes ?? {};
  const mint = mintOf(pool);
  if (!mint) return null;
  return {
    mint,
    symbol: String(a.name ?? "?").split(" / ")[0].trim(),
    name: a.name ?? null,
    priceUsd: num(a.base_token_price_usd),
    liquidityUsd: num(a.reserve_in_usd),
    change24hPct: num(a.price_change_percentage?.h24),
    volume24hUsd: num(a.volume_usd?.h24),
  };
}

// Search Solana long-tail tokens by name/symbol; deduped by mint.
// Ranked by 24h volume, NOT pool liquidity: verified live 2026-12-11 that a
// look-alike "Bonk" mint had the deepest pool but $1 of daily volume, while
// real BONK traded ~$146k — volume ranking puts the genuine token first and
// keeps impostors visible-but-below with their guard badges.
export async function searchTokens(query) {
  const q = encodeURIComponent(String(query).trim());
  const body = await cg(`/onchain/search/pools?query=${q}&network=solana&page=1`);
  const byMint = new Map();
  for (const pool of body?.data ?? []) {
    const t = poolToToken(pool);
    if (!t || !t.priceUsd) continue;
    const prev = byMint.get(t.mint);
    if (!prev || (t.liquidityUsd ?? 0) > (prev.liquidityUsd ?? 0)) byMint.set(t.mint, t);
  }
  return [...byMint.values()]
    .sort((a, b) => (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0))
    .slice(0, 8);
}

export async function trendingTokens() {
  const body = await cg(`/onchain/networks/solana/trending_pools?page=1`);
  const byMint = new Map();
  for (const pool of body?.data ?? []) {
    const t = poolToToken(pool);
    if (!t || !t.priceUsd || byMint.has(t.mint)) continue;
    byMint.set(t.mint, t);
    if (byMint.size >= 8) break;
  }
  return [...byMint.values()];
}

// Authoritative quote for one mint: price, decimals, total pool reserve.
export async function tokenQuote(mint) {
  const body = await cg(`/onchain/networks/solana/tokens/${mint}`);
  const a = body?.data?.attributes ?? {};
  return {
    mint,
    name: a.name ?? null,
    symbol: a.symbol ?? null,
    decimals: num(a.decimals) ?? 6,
    priceUsd: num(a.price_usd),
    liquidityUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    imageUrl: a.image_url ?? null,
    quotedAt: new Date().toISOString(),
  };
}
