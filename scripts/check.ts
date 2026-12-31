// npm run check: what must be true before launch. Compares the site with the real coin where it can.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { site } from "../site.config.ts";
const bad: string[] = [], hand: string[] = []; const need = (ok: unknown, m: string) => { if (!ok) bad.push(m); };
need(site.domain === "www.hinokiterminal.fun", "domain is wrong");
need((readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8").match(/\]\(https:\/\/[^/)]+/g) ?? []).every((l) => l === `](https://${site.domain}`), "llms.txt names another domain");
need(site.x === "https://x.com/Hinokiterminal", "X link is wrong");
need(site.launched, "launched is still false (search engines stay away)");
const root = new URL("../", import.meta.url), parts = existsSync(new URL("SOURCES.json", root)) ? JSON.parse(readFileSync(new URL("SOURCES.json", root), "utf8")) as { part: string }[] : [];
const walk = (d: string): string[] => existsSync(new URL(d, root)) ? readdirSync(new URL(d, root), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === "parts" ? [] : walk(`${d}${e.name}/`)) : [`${d}${e.name}`]) : [];
const code = [...walk("app/"), ...walk("ui/")].filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(new URL(f, root), "utf8")).join("\n"), inUse = parts.filter((p) => new RegExp(`parts/${p.part}(\\.tsx)?["'/]`).test(code));
need(inUse.length >= 3, `only ${inUse.length} parts from the component libraries are on the site, at least 3 are expected (npm run find -- "words")`);
// Claims we may never make, and keys that must never reach the browser.
for (const claim of [/quantum[- ](safe|proof|secure) (coin|zec|zcash)/i, /100% (safe|secure)/i, /(?<!not |un)audited/i, /verified (on|by) solana/i, /officially (approved|endorsed)/i]) need(!claim.test(code + JSON.stringify(site)), `forbidden claim: ${claim}`);
need(!/NEXT_PUBLIC_\w*(KEY|SECRET|TOKEN|RPC)/.test(code), "a key-like name is public");
if (!site.ca) hand.push("no CA yet, the site says CA soon");
else need(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(site.ca) && site.ticker, "CA is not a Solana address, or the ticker is missing");
hand.push("X preview picture", "phone in the hand", "NU9 status still matches the official sources");
console.log(bad.length ? `NOT READY\n${bad.map((b) => `  x ${b}`).join("\n")}` : "Config is ready."); console.log(`\nCheck by hand\n${hand.map((b) => `  - ${b}`).join("\n")}`);
process.exit(bad.length ? 1 : 0);
