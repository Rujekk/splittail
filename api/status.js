import { hasKey } from "../lib/coingecko.js";
export default function handler(req, res) {
  return res.status(200).json({ live: hasKey(), service: "splittail" });
}
