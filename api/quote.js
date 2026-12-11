import { tokenQuote } from "../lib/coingecko.js";
import { isValidSolanaAddress } from "../lib/solana.js";
export default async function handler(req, res) {
  const mint = String(req.query?.mint ?? "").trim();
  if (!isValidSolanaAddress(mint)) return res.status(400).json({ error: "Invalid token mint address." });
  try { return res.status(200).json({ mode: "live", quote: await tokenQuote(mint) }); }
  catch (e) { return res.status(e.code === "NO_KEY" ? 503 : e.status === 429 ? 429 : 502).json({ error: e.message }); }
}
