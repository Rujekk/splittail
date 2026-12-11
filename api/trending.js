import { trendingTokens } from "../lib/coingecko.js";
export default async function handler(req, res) {
  try { return res.status(200).json({ mode: "live", tokens: await trendingTokens() }); }
  catch (e) { return res.status(e.code === "NO_KEY" ? 503 : e.status === 429 ? 429 : 502).json({ error: e.message }); }
}
