import { searchTokens } from "../lib/coingecko.js";
export default async function handler(req, res) {
  const q = String(req.query?.q ?? "").trim();
  if (q.length < 2) return res.status(400).json({ error: "Type at least 2 characters to search." });
  try { return res.status(200).json({ mode: "live", tokens: await searchTokens(q) }); }
  catch (e) { return res.status(e.code === "NO_KEY" ? 503 : e.status === 429 ? 429 : 502).json({ error: e.message }); }
}
