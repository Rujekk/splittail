import { isValidSolanaAddress, paymentStatus } from "../lib/solana.js";
export default async function handler(req, res) {
  const reference = String(req.query?.reference ?? "").trim();
  if (!isValidSolanaAddress(reference)) return res.status(400).json({ error: "Invalid reference key." });
  try { return res.status(200).json(await paymentStatus(reference)); }
  catch (e) { return res.status(502).json({ error: e.message }); }
}
