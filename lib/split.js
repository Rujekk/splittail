// SplitTail core math — pure, deterministic, unit-tested (test/smoke.mjs).
// Money is allocated in integer cents with the largest-remainder method so
// shares always sum exactly to the bill total (no lost dust). Token amounts
// are derived from the USD share at the quoted price and rounded to the
// token's own decimals (capped at 9, Solana's practical display precision).

export function validateBill(totalUsd, participants) {
  if (!Number.isFinite(totalUsd) || totalUsd <= 0) return "Bill total must be a positive USD amount.";
  if (totalUsd > 1_000_000) return "Bill total looks too large — check the amount.";
  if (!Array.isArray(participants) || participants.length < 2) return "Add at least 2 people to split with.";
  if (participants.length > 50) return "At most 50 people per bill.";
  for (const p of participants) {
    if (!p || !String(p.name ?? "").trim()) return "Every person needs a name.";
    if (!Number.isFinite(p.weight) || p.weight <= 0) return "Every share weight must be positive.";
  }
  return null;
}

// participants: [{name, weight}] -> [{name, weight, usd}] summing to totalUsd.
export function splitUsd(totalUsd, participants) {
  const totalCents = Math.round(totalUsd * 100);
  const weightSum = participants.reduce((a, p) => a + p.weight, 0);
  const raw = participants.map((p) => (totalCents * p.weight) / weightSum);
  const cents = raw.map((r) => Math.floor(r));
  let remainder = totalCents - cents.reduce((a, c) => a + c, 0);
  const byFraction = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (const { i } of byFraction) {
    if (remainder <= 0) break;
    cents[i] += 1;
    remainder -= 1;
  }
  return participants.map((p, i) => ({ name: String(p.name).trim(), weight: p.weight, usd: cents[i] / 100 }));
}

export function tokenAmount(usd, priceUsd, decimals = 6) {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return null;
  if (!Number.isFinite(usd) || usd < 0) return null;
  const d = Math.min(Math.max(0, Math.trunc(decimals) || 0), 9);
  const factor = 10 ** d;
  return Math.round((usd / priceUsd) * factor) / factor;
}

// Guard assessment from real market fields. This is SplitTail's own simple
// caution model over CoinGecko data — labeled as such in the UI, never a
// CoinGecko rating. Returns {level: "ok"|"caution"|"warning", reasons[]}.
export function guardCheck({ liquidityUsd, change24hPct, priceAgeSec, driftPct, volume24hUsd }) {
  const reasons = [];
  let level = "ok";
  const rank = { ok: 0, caution: 1, warning: 2 };
  const bump = (l, r) => {
    reasons.push(r);
    if (rank[l] > rank[level]) level = l;
  };
  if (liquidityUsd === null || liquidityUsd === undefined) {
    bump("caution", "Pool liquidity unknown — treat this token with care.");
  } else if (liquidityUsd < 10_000) {
    bump("warning", `Very thin liquidity ($${Math.round(liquidityUsd).toLocaleString()} in pools) — selling may move the price a lot.`);
  } else if (liquidityUsd < 100_000) {
    bump("caution", `Modest liquidity ($${Math.round(liquidityUsd).toLocaleString()} in pools).`);
  }
  if (volume24hUsd !== null && volume24hUsd !== undefined && volume24hUsd < 1000) {
    bump("warning", `Almost no trading in 24h ($${Math.round(volume24hUsd).toLocaleString()} volume) — this may be a look-alike or dead token. Check the mint address before paying.`);
  }
  if (change24hPct !== null && change24hPct !== undefined) {
    const a = Math.abs(change24hPct);
    if (a >= 25) bump("warning", `Price moved ${change24hPct.toFixed(1)}% in 24h — the split value may shift before everyone pays.`);
    else if (a >= 10) bump("caution", `Price moved ${change24hPct.toFixed(1)}% in 24h.`);
  }
  if (priceAgeSec !== null && priceAgeSec !== undefined && priceAgeSec > 120) {
    bump("caution", `Quote is ${Math.round(priceAgeSec)}s old — refresh before sending payment links.`);
  }
  if (driftPct !== null && driftPct !== undefined && Math.abs(driftPct) >= 2) {
    bump("warning", `Price drifted ${driftPct.toFixed(2)}% since the last quote — amounts were recalculated.`);
  }
  return { level, reasons };
}

export function driftPct(oldPrice, newPrice) {
  if (!Number.isFinite(oldPrice) || oldPrice <= 0 || !Number.isFinite(newPrice)) return null;
  return ((newPrice - oldPrice) / oldPrice) * 100;
}

// Solana Pay transfer-request URL (https://docs.solanapay.com/spec).
// Native SOL omits spl-token; every other mint is an SPL token transfer.
// Base58 (Bitcoin alphabet) — shared by server and browser so payment
// references can be generated identically in live and sample modes.
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58Encode(bytes) {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  if (zeros === bytes.length) return "1".repeat(zeros);
  const digits = [0];
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = "1".repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i--) out += B58[digits[i]];
  return out;
}

export const WRAPPED_SOL = "So11111111111111111111111111111111111111112";
export function solanaPayUrl({ recipient, amount, mint, reference, label, message }) {
  const params = new URLSearchParams();
  params.set("amount", String(amount));
  if (mint && mint !== WRAPPED_SOL) params.set("spl-token", mint);
  if (reference) params.set("reference", reference);
  if (label) params.set("label", label);
  if (message) params.set("message", message);
  return `solana:${recipient}?${params.toString()}`;
}
