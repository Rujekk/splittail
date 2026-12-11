# SplitTail 🧾

**Split the bill. Settle in any Solana token.**

Dinner with friends, everyone holding a different long-tail token? SplitTail
splits a group bill in dollars, quotes it live in the Solana token you pick,
runs a volatility/liquidity guard check so nobody settles in a token that
can't hold its value, and gives every person a **Solana Pay link** with their
exact share pre-filled. Payment status is verified on-chain.

Built for the **CoinGecko × Superteam Long Tail hackathon — Consumer Apps**
track. Live demo (labeled sample mode): https://rujekk.github.io/splittail/

![SplitTail live quote and guard check](docs/screenshot-live.png)

## The three steps

1. **Create the bill** — total in USD, who's splitting (equal or weighted
   shares), who gets paid, and which token everyone settles in. Token search
   covers Solana long-tail tokens via the CoinGecko onchain API, ranked by
   real 24h trading volume.
2. **Quote & guard check** — exact per-person amounts at the live price,
   with the quote timestamp on screen. The guard warns when pool liquidity
   is thin, 24h trading volume is near zero (a classic look-alike-token
   tell), the price swung hard in 24h, the quote is stale, or the price
   drifted since the last refresh.
3. **Settle & receipt** — a Solana Pay transfer-request link per person
   (recipient, amount, SPL mint, unique reference key, label, message).
   SplitTail never connects a wallet and never asks for a signature; each
   payer approves in their own wallet. "Check payment" looks the reference
   up on-chain (`getSignaturesForAddress`) and reports honestly:
   *awaiting payment* until a confirmed transaction exists. Receipts are
   shareable links; bill history stays in your browser.

## How CoinGecko API is used

CoinGecko data drives the whole product. All calls are **server-side**
(`https://pro-api.coingecko.com/api/v3`, `x-cg-pro-api-key` header) — the
key never reaches the browser:

| Endpoint | Used for |
|---|---|
| `GET /onchain/search/pools?query=&network=solana` | Token search: price, pool liquidity, 24h change, 24h volume |
| `GET /onchain/networks/solana/trending_pools` | "Trending now" token chips |
| `GET /onchain/networks/solana/tokens/{mint}` | Authoritative quote: price, decimals, total reserve, volume |

Responses are cached for 30s server-side; a 429 surfaces as an honest
"rate limit — retry" error, never an invented price. Attribution to the
CoinGecko API is shown in the UI footer. Caution badges and guard warnings
are SplitTail's own simple model over CoinGecko fields, labeled as such in
the UI — not a CoinGecko rating, not financial advice.

**Search ranking note:** results are ranked by 24h volume, not pool
liquidity. Verified live on 2026-12-11: a look-alike "Bonk" mint had the
deepest pool but $1 of daily volume, while genuine BONK traded ~$146k.
Volume ranking puts the real token first; the guard additionally warns on
near-zero volume.

## Solana integration

- Settlement via **Solana Pay** transfer-request URLs
  (`solana:<recipient>?amount=&spl-token=&reference=&label=&message=`),
  openable in any Solana wallet; native SOL omits `spl-token` per spec.
- Each payment request carries a fresh random **reference key**; status is
  checked read-only over Solana JSON-RPC `getSignaturesForAddress`.
- No wallet connection, no signing, no custody — SplitTail only creates
  payment requests and reads the chain.

## Run it yourself (live mode, under a minute)

Node ≥ 20, zero dependencies:

```bash
git clone https://github.com/Rujekk/splittail
cd splittail
cp .env.example .env   # set COINGECKO_API_KEY (Analyst plan or above)
npm start              # http://localhost:8788
npm test               # offline unit tests (split math, guard, Solana Pay)
```

One-click deploy configs for Vercel (`api/` serverless + `vercel.json`),
Railway (`railway.json`), and Render (`render.yaml`) are included; set
`COINGECKO_API_KEY` in the platform's env settings.

## Sample mode (honest labeling)

The public demo at https://rujekk.github.io/splittail/ is static hosting
with no API server, so it runs in **sample mode**: a red banner states the
prices are made-up examples, sample tokens are labeled, and payment links
must not be paid against a sample quote. The full flow (split math, guard,
links, receipt, on-chain status check) still works end-to-end. Live mode
is the local/server run above — the banner disappears and quotes carry a
"live CoinGecko price" label with timestamp.

## Architecture

```
index.html / public/index.html   consumer UI (mobile-friendly, 3 steps)
lib/split.js                     pure split math + guard model + Solana Pay
                                 URL builder (shared by browser & server,
                                 unit-tested)
lib/coingecko.js                 server-side CoinGecko client (cache, 429s)
lib/solana.js                    reference keys + RPC payment-status reads
server.js                        zero-dependency Node server + JSON API
api/*.js                         Vercel serverless adapters for the same API
test/smoke.mjs                   13 offline tests
docs/                            demo video, screenshots, submission packet
```

Split math allocates integer cents by largest remainder, so shares always
sum exactly to the bill total; token amounts round to the token's own
decimals. Zero/negative totals, missing names, and non-positive weights are
rejected with plain-language errors.

## Built during the hackathon

Built 11–15 Dec 2026 for Long Tail. Live-verified against the CoinGecko
Analyst API and Solana mainnet RPC on 11 Dec 2026 (real BONK quote, guard
pass, payment link, honest awaiting-payment status).

MIT license.
