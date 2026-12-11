# SplitTail — Superteam submission packet (Long Tail, Consumer Apps track)

> Prepared 11 Dec 2026. Submit via the Consumer Apps track listing before
> **15 Dec 2026 23:59 UTC** (16 Dec 07:59 WITA). One project per track;
> this is a distinct project from any other entry.

## Paste-ready fields

**Link to Your Submission:** https://github.com/Rujekk/splittail

**Tweet Link:** (leave blank unless a build-in-public post is made)

**Public GitHub repository:** https://github.com/Rujekk/splittail

**Demo video:** PLACEHOLDER — upload `docs/demo.mp4` (46s, live run) to
YouTube (unlisted is fine) and paste the link here before submitting.

**Project name and one-line pitch:** SplitTail — split a group bill in
dollars and let everyone settle in any Solana long-tail token, with live
CoinGecko quotes, a volatility/liquidity guard check, and a Solana Pay link
for every person.

**What role does CoinGecko API play:** CoinGecko data drives the entire
product. Server-side pro-api.coingecko.com calls (key never in browser):
onchain pool search for token discovery (price, pool liquidity, 24h change,
24h volume), trending pools for the "trending now" chips, and token detail
for the authoritative quote (price, decimals, total reserve). Search
results are ranked by 24h volume — we verified live that a look-alike
"Bonk" mint had the deepest pool but $1 of daily volume while genuine BONK
traded ~$146k, so volume ranking plus a near-zero-volume guard warning
protects consumers from impostor tokens. Attribution in UI footer; caution
badges are SplitTail's own model over CoinGecko fields, labeled not a
CoinGecko rating.

**How does your project use Solana:** Settlement is Solana Pay
transfer-request links (recipient, amount, SPL mint, unique reference key,
label, message) that open pre-filled in any Solana wallet. Payment status
is verified read-only over Solana JSON-RPC (getSignaturesForAddress on the
reference key) and reported honestly as awaiting/confirmed. No wallet
connection, no signing, no custody.

**Team members' X handles:** @Rujekkkk

**Any feedback on building with CoinGecko API:** The onchain search
endpoint is powerful for consumer apps, but pool-liquidity ranking surfaces
look-alike tokens with deep pools and no trading — a volume-weighted or
verified-token signal in search results would help consumer products a lot.
Field shapes (string numerics, nested attributes) took some probing; a
typed example response per endpoint would speed builders up.

**Anything Else:** Live demo (clearly labeled sample mode — static hosting
has no API server; full live mode runs locally in under a minute with your
own key, zero dependencies, one-click Vercel/Railway/Render configs in
repo): https://rujekk.github.io/splittail/

## Checklist before 15 Dec 2026 23:59 UTC

- [x] Repo public, README with setup + env.example + CoinGecko/Solana sections
- [x] Demo live on GitHub Pages, sample mode labeled, no key in public bundle
- [x] Unit tests pass (`npm test`, 13 tests)
- [x] Live end-to-end verified (search → quote → guard → Solana Pay link → on-chain status)
- [x] Demo video recorded from live run (`docs/demo.mp4`, 46s)
- [ ] Upload demo video to YouTube, paste link into the form field above
- [ ] Join Long Tail + Consumer Apps listing on Superteam (Tuan Raja's login)
- [ ] Paste fields, tick confirmation, submit before 15 Dec 2026 23:59 UTC
