// SplitTail server — zero-dependency Node. Serves the consumer UI and a
// small JSON API. The CoinGecko key lives only here (server env), never in
// client code. Without a key the UI runs in clearly-labeled sample mode.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { hasKey, searchTokens, trendingTokens, tokenQuote } from "./lib/coingecko.js";
import { isValidSolanaAddress, paymentStatus } from "./lib/solana.js";

try {
  const env = await readFile(new URL(".env", import.meta.url), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch { /* no .env — sample mode still works */ }

const PORT = Number(process.env.PORT || 8788);
const indexHtml = await readFile(new URL("./public/index.html", import.meta.url), "utf8");
const splitJs = await readFile(new URL("./lib/split.js", import.meta.url), "utf8");

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const json = (code, obj) => {
    res.writeHead(code, { "content-type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  try {
    if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(indexHtml);
    }
    if (url.pathname === "/lib/split.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      return res.end(splitJs);
    }
    if (url.pathname === "/api/status") return json(200, { live: hasKey(), service: "splittail" });
    if (url.pathname === "/api/search") {
      const q = (url.searchParams.get("q") ?? "").trim();
      if (q.length < 2) return json(400, { error: "Type at least 2 characters to search." });
      return json(200, { mode: "live", tokens: await searchTokens(q) });
    }
    if (url.pathname === "/api/trending") {
      return json(200, { mode: "live", tokens: await trendingTokens() });
    }
    if (url.pathname === "/api/quote") {
      const mint = (url.searchParams.get("mint") ?? "").trim();
      if (!isValidSolanaAddress(mint)) return json(400, { error: "Invalid token mint address." });
      return json(200, { mode: "live", quote: await tokenQuote(mint) });
    }
    if (url.pathname === "/api/payment") {
      const reference = (url.searchParams.get("reference") ?? "").trim();
      if (!isValidSolanaAddress(reference)) return json(400, { error: "Invalid reference key." });
      return json(200, await paymentStatus(reference));
    }
    return json(404, { error: "Not found." });
  } catch (e) {
    return json(e.code === "NO_KEY" ? 503 : e.status === 429 ? 429 : 502, { error: e.message, code: e.code ?? null });
  }
});

server.listen(PORT, () => {
  console.log(`SplitTail listening on http://localhost:${PORT}  (live CoinGecko: ${hasKey() ? "yes" : "no — sample mode only"})`);
});
