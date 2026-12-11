// Solana helpers — read-only. SplitTail never connects a wallet, never asks
// for a signature, and never broadcasts. Settlement is a Solana Pay link the
// payer opens in their own wallet; status is checked by looking for the
// bill's unique reference key on-chain (getSignaturesForAddress), exactly
// as the Solana Pay spec intends.
import { randomBytes } from "node:crypto";
import { base58Encode } from "./split.js";

// Public RPCs rate-limit unpredictably (mainnet-beta returned 403s during
// live verification on 2026-12-11), so reads fall through a small chain of
// free endpoints. SOLANA_RPC_URL, when set, is tried first.
const RPCS = [
  ...(process.env.SOLANA_RPC_URL ? [process.env.SOLANA_RPC_URL] : []),
  "https://api.mainnet-beta.solana.com",
  "https://solana-rpc.publicnode.com",
];

// A fresh random 32-byte reference pubkey per payment request. It holds no
// funds and has no private key in SplitTail — it only tags the payment so
// it can be found on-chain later.
export function newReference() {
  return base58Encode(randomBytes(32));
}

export function isValidSolanaAddress(s) {
  return typeof s === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}

async function rpc(method, params) {
  let lastErr;
  for (const url of RPCS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && !body.error) return body.result;
      lastErr = new Error(`Solana RPC ${method}: ${body.error?.message ?? res.status}`);
    } catch (e) { lastErr = e; }
  }
  throw lastErr ?? new Error(`Solana RPC ${method} failed on all endpoints`);
}

// Honest payment status: "confirmed" only when a non-errored transaction
// carrying this reference exists on-chain; otherwise "awaiting-payment".
export async function paymentStatus(reference) {
  if (!isValidSolanaAddress(reference)) throw new Error("Invalid reference key.");
  const sigs = await rpc("getSignaturesForAddress", [reference, { limit: 5 }]);
  const good = (sigs ?? []).find((s) => !s.err);
  if (good) {
    return {
      status: "confirmed",
      signature: good.signature,
      slot: good.slot,
      blockTime: good.blockTime ? new Date(good.blockTime * 1000).toISOString() : null,
      explorer: `https://solscan.io/tx/${good.signature}`,
    };
  }
  return { status: "awaiting-payment", signature: null };
}
