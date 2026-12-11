// SplitTail unit tests — split math, guard model, Solana Pay URLs, base58.
// Run: npm test   (offline, deterministic, no API key needed)
import assert from "node:assert/strict";
import { validateBill, splitUsd, tokenAmount, guardCheck, driftPct, solanaPayUrl, base58Encode, WRAPPED_SOL }
  from "../lib/split.js";

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log("ok -", name); };

ok("equal split sums exactly, dust allocated", () => {
  const s = splitUsd(100, [{name:"A",weight:1},{name:"B",weight:1},{name:"C",weight:1}]);
  assert.equal(s.reduce((a,x)=>a+x.usd,0).toFixed(2), "100.00");
  assert.deepEqual(s.map(x=>x.usd), [33.34,33.33,33.33]);
});

ok("uneven weights respected and sum exact", () => {
  const s = splitUsd(84.50, [{name:"You",weight:2},{name:"Alex",weight:1},{name:"Sam",weight:1}]);
  assert.equal(s.reduce((a,x)=>a+x.usd,0).toFixed(2), "84.50");
  assert.equal(s[0].usd, 42.25);
});

ok("awkward cents never lost", () => {
  for (const total of [0.01, 0.03, 10.01, 99.99, 1234.56]) {
    const people = Array.from({length:7},(_,i)=>({name:"P"+i,weight:i+1}));
    const s = splitUsd(total, people);
    assert.equal(s.reduce((a,x)=>a+x.usd,0).toFixed(2), total.toFixed(2), `total ${total}`);
  }
});

ok("invalid bills rejected", () => {
  assert.match(validateBill(0,[{name:"A",weight:1},{name:"B",weight:1}]), /positive/);
  assert.match(validateBill(-5,[{name:"A",weight:1},{name:"B",weight:1}]), /positive/);
  assert.match(validateBill(NaN,[{name:"A",weight:1},{name:"B",weight:1}]), /positive/);
  assert.match(validateBill(50,[{name:"A",weight:1}]), /at least 2/);
  assert.match(validateBill(50,[{name:"",weight:1},{name:"B",weight:1}]), /name/);
  assert.match(validateBill(50,[{name:"A",weight:0},{name:"B",weight:1}]), /weight/);
  assert.match(validateBill(50,[{name:"A",weight:-1},{name:"B",weight:1}]), /weight/);
  assert.equal(validateBill(50,[{name:"A",weight:1},{name:"B",weight:2}]), null);
});

ok("token conversion rounds to token decimals", () => {
  assert.equal(tokenAmount(10, 0.0042, 6), 2380.952381);
  assert.equal(tokenAmount(28.17, 0.00000186, 5), 15145161.29032);
  assert.equal(tokenAmount(10, 2, 9), 5);
});

ok("missing/stale price yields null, never a fake amount", () => {
  assert.equal(tokenAmount(10, null), null);
  assert.equal(tokenAmount(10, 0), null);
  assert.equal(tokenAmount(10, -1), null);
  assert.equal(tokenAmount(10, NaN), null);
});

ok("guard: calm token passes", () => {
  const g = guardCheck({ liquidityUsd: 2_000_000, change24hPct: 3, priceAgeSec: 10 });
  assert.equal(g.level, "ok"); assert.equal(g.reasons.length, 0);
});

ok("guard: thin liquidity + wild move warns", () => {
  const g = guardCheck({ liquidityUsd: 3_800, change24hPct: 31.5, priceAgeSec: 5 });
  assert.equal(g.level, "warning"); assert.equal(g.reasons.length, 2);
});

ok("guard: unknown liquidity and stale quote caution", () => {
  const g = guardCheck({ liquidityUsd: null, change24hPct: null, priceAgeSec: 300 });
  assert.equal(g.level, "caution"); assert.equal(g.reasons.length, 2);
});

ok("guard: price drift warns", () => {
  assert.equal(driftPct(100, 103).toFixed(1), "3.0");
  assert.equal(driftPct(null, 103), null);
  const g = guardCheck({ liquidityUsd: 5_000_000, change24hPct: 1, driftPct: 3 });
  assert.equal(g.level, "warning");
});

ok("solana pay URL: SPL token with reference", () => {
  const url = solanaPayUrl({ recipient:"CHVAQMvnGEhY6aw9CqLTQCuQVP1DwMowXs8VUvCmP2V6",
    amount: 2380.952381, mint:"DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    reference:"11111111111111111111111111111111", label:"SplitTail", message:"Dinner — Alex's share" });
  assert.ok(url.startsWith("solana:CHVAQMvnGEhY6aw9CqLTQCuQVP1DwMowXs8VUvCmP2V6?"));
  const p = new URLSearchParams(url.split("?")[1]);
  assert.equal(p.get("amount"), "2380.952381");
  assert.equal(p.get("spl-token"), "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
  assert.equal(p.get("reference"), "11111111111111111111111111111111");
  assert.equal(p.get("label"), "SplitTail");
});

ok("solana pay URL: native SOL omits spl-token", () => {
  const url = solanaPayUrl({ recipient:"CHVAQMvnGEhY6aw9CqLTQCuQVP1DwMowXs8VUvCmP2V6",
    amount: 0.5, mint: WRAPPED_SOL, reference:"11111111111111111111111111111111" });
  assert.ok(!url.includes("spl-token"));
});

ok("base58 encodes known vectors", () => {
  assert.equal(base58Encode(new Uint8Array(32)), "11111111111111111111111111111111");
  assert.equal(base58Encode(new TextEncoder().encode("hello world")), "StV1DL6CwTryKyV");
});

console.log(`\n${passed} tests passed`);
