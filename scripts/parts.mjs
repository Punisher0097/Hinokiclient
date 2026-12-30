// Real components from the libraries, instead of building everything by hand.
//   npm run find -- "water waves background"     looks in all libraries, marks what an earlier project already used
//   npm run take -- reactbits/Aurora             copies the code into ui/parts/, installs what it needs, notes the source
//   npm run find -- --used                       what each project used so far
import { execFileSync } from "node:child_process"; import { createHash } from "node:crypto"; import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"; import { basename, join } from "node:path"; import { tmpdir } from "node:os";
const LIBS = {
  reactbits: { base: "https://reactbits.dev/r", license: "MIT + Commons Clause: free in our sites, never pass the components on as a library", pick: (n) => n.endsWith("-TS-CSS"), show: (n) => n.replace(/-TS-CSS$/, ""), real: (n) => `${n}-TS-CSS` },
  magicui: { base: "https://magicui.design/r", license: "MIT" }, cultui: { base: "https://www.cult-ui.com/r" }, beui: { base: "https://beui.dev/r" },
  boardui: { base: "https://www.boardui.com/r" }, horizonx: { base: "https://horizonx.so/r" }, bencho: { base: "https://bencho.dev/r" },
};
const [cmd, ...rest] = process.argv.slice(2), read = (f, d) => existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : d, used = read("parts-used.json", []);
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(25_000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
async function list(id) {
  const f = join(tmpdir(), `parts-${createHash("md5").update(LIBS[id].base).digest("hex")}.json`); let d = existsSync(f) && Date.now() - Number(JSON.parse(readFileSync(f, "utf8")).at) < 864e5 ? read(f).items : null;
  if (!d) { d = (await get(`${LIBS[id].base}/registry.json`)).items; writeFileSync(f, JSON.stringify({ at: Date.now(), items: d })); }
  const l = LIBS[id]; return d.filter((x) => (l.pick ? l.pick(x.name) : !/demo|example|^index$|^style/.test(x.name)) && !/^Sound/.test(x.name) && !/^(Example|Deprecated)/.test(x.description ?? "")).map((x) => ({ id, name: l.show ? l.show(x.name) : x.name, text: x.description || x.title || "" }));
}
if (cmd === "find") {
  if (rest.includes("--used")) { for (const u of used) console.log(`${u.project.padEnd(22)} ${u.part}`); process.exit(); }
  const words = rest.join(" ").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2), all = (await Promise.all(Object.keys(LIBS).map((id) => list(id).catch((e) => { console.log(`(${id} not reachable: ${e.message})`); return []; })))).flat();
  const score = (p) => words.reduce((s, w) => { const cut = w.replace(/(ing|es|s)$/, ""), re = new RegExp(`\\b${cut.length > 3 ? cut : `${w}\\b`}`, "i"); return s + (re.test(p.name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/-/g, " ")) ? 3 : 0) + (re.test(p.text) ? 1 : 0); }, 0);
  const hits = all.map((p) => ({ ...p, s: score(p), was: used.filter((u) => u.part.toLowerCase() === `${p.id}/${p.name}`.toLowerCase()).map((u) => u.project) })).filter((p) => p.s).sort((a, b) => (a.was.length - b.was.length) || b.s - a.s);
  console.log(`${hits.length} of ${all.length} parts match. New ones first.\n`); for (const h of hits.slice(0, 18)) console.log(`${`${h.id}/${h.name}`.padEnd(38)} ${h.was.length ? `ALREADY USED in ${h.was.join(", ")}. ` : ""}${h.text.slice(0, 130)}`);
  console.log("\nAlso look by hand: 21st.dev, transitions.dev, originkit.dev, motionsites.ai (free designs)."); process.exit();
}
if (cmd !== "take" || !rest[0]?.includes("/")) { console.log('Use: find "words"  or  take library/Name'); process.exit(1); }
const todo = [...rest], seen = new Set(), deps = new Set(), mine = read("SOURCES.json", []), css = []; let tailwind = false;
while (todo.length) {
  const ref = todo.shift(), [id, raw] = [ref.slice(0, ref.indexOf("/")), ref.slice(ref.indexOf("/") + 1)], l = LIBS[id]; if (!l) throw new Error(`Unknown library ${id}. Known: ${Object.keys(LIBS).join(", ")}`); if (seen.has(ref)) continue; seen.add(ref);
  let url = `${l.base}/${l.real ? l.real(raw) : raw}.json`, item = await get(url).catch(() => null);
  if (!item && !rest.includes(ref)) { url = `https://ui.shadcn.com/r/styles/new-york-v4/${raw}.json`; item = await get(url).catch(() => null); } // the libraries build on shadcn/ui
  if (!item) { console.log("MISSING", ref, "look it up on the library's site"); continue; } const dir = `ui/parts/${id}`; mkdirSync(dir, { recursive: true });
  for (const f of item.files ?? []) {
    if (!f.content || /(^|\/)lib\/utils\.tsx?$/.test(f.target ?? f.path)) continue; const to = `${dir}/${basename(f.target ?? f.path)}`; if (existsSync(to)) { console.log("kept   ", to); continue; }
    const code = f.content; if (/className=.*["'`{ ](?:absolute|flex|relative|rounded|bg-|text-|inset-)/.test(code) || /@\/lib\/utils/.test(code)) tailwind = true;
    writeFileSync(to, to.endsWith(".css") ? `/* ${url} */\n${code}` : `// ${url}\n${code}`); console.log("added  ", to);
  }
  for (const d of item.dependencies ?? []) deps.add(d); for (const d of item.registryDependencies ?? []) { const n = String(d).replace(/^@[\w-]+\//, "").replace(/^https?:.*\/([\w-]+)\.json$/, "$1"); if (!/^(utils|index)$/.test(n)) todo.push(`${id}/${n}`); }
  const vars = { ...item.cssVars?.theme, ...item.cssVars?.light }, rules = (o) => Object.entries(o ?? {}).map(([k, v]) => typeof v === "string" ? `${k}: ${v};` : `${k} { ${rules(v)} }`).join(" ");
  if (Object.keys(vars).length) css.push(`@theme inline { ${Object.entries(vars).map(([k, v]) => `--${k.replace(/^--/, "")}: ${v};`).join(" ")} }`); if (item.css) css.push(rules(item.css));
  if (rest.includes(ref) && !mine.some((m) => m.part === ref)) mine.push({ part: ref, url, license: l.license ?? "look it up on the library's site before launch" });
}
for (const id of new Set([...seen].map((r) => r.split("/")[0]))) for (const n of existsSync(`ui/parts/${id}`) ? readdirSync(`ui/parts/${id}`) : []) { // the parts import each other by alias: point those at the files that arrived
  if (!/\.tsx?$/.test(n)) continue; const f = `ui/parts/${id}/${n}`, c = readFileSync(f, "utf8"), o = c.replace(/(["'])@\/([\w./-]+)\1/g, (all, q, path) => { const b = basename(path); return path !== "lib/utils" && [".ts", ".tsx", ""].some((x) => existsSync(`ui/parts/${id}/${b}${x}`)) ? `${q}./${b}${q}` : all; }); if (o !== c) writeFileSync(f, o);
}
if (tailwind) { // some libraries use Tailwind. It is added without its reset, so the base's own styles stay as they are.
  for (const d of ["tailwindcss", "@tailwindcss/postcss", "clsx", "tailwind-merge", "motion"]) deps.add(d);
  if (!existsSync("postcss.config.mjs")) writeFileSync("postcss.config.mjs", 'export default { plugins: { "@tailwindcss/postcss": {} } };\n');
  if (!existsSync("lib/utils.ts")) writeFileSync("lib/utils.ts", 'import { clsx, type ClassValue } from "clsx";\nimport { twMerge } from "tailwind-merge";\nexport const cn = (...c: ClassValue[]) => twMerge(clsx(c));\n');
  const f = "ui/parts/parts.css"; let s = existsSync(f) ? readFileSync(f, "utf8") : '@layer theme, reset, utilities;\n@layer reset { button { appearance: none; background: none; border: 0 solid; padding: 0; color: inherit; font: inherit; } ol, ul { list-style: none; margin: 0; padding: 0; } }\n@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);\n/* the names the libraries expect, taken from the look of the project */\n@theme inline { --color-background: var(--bg); --color-foreground: var(--ink); --color-card: var(--surface); --color-card-foreground: var(--ink); --color-popover: var(--surface); --color-popover-foreground: var(--ink); --color-muted: color-mix(in srgb, var(--ink) 8%, var(--surface)); --color-muted-foreground: var(--muted); --color-border: var(--line); --color-input: var(--line); --color-ring: var(--accent); --color-primary: var(--accent); --color-primary-foreground: var(--on-accent); --color-secondary: var(--surface); --color-secondary-foreground: var(--ink); --color-accent: color-mix(in srgb, var(--accent) 14%, var(--surface)); --color-accent-foreground: var(--ink); }\n*, ::before, ::after { border-color: var(--line); }\n'; for (const c of css) if (!s.includes(c)) s += `${c}\n`; writeFileSync(f, s);
  const lay = readFileSync("app/layout.tsx", "utf8"); if (!lay.includes("parts.css")) writeFileSync("app/layout.tsx", `import "@/ui/parts/parts.css";\n${lay}`);
}
writeFileSync("SOURCES.json", `${JSON.stringify(mine, null, 2)}\n`);
const have = { ...read("package.json", {}).dependencies, ...read("package.json", {}).devDependencies }, missing = [...deps].filter((d) => !have[d.replace(/(.)@.*$/, "$1")]); if (missing.length) execFileSync("npm", ["install", "--no-audit", "--no-fund", ...missing], { stdio: "inherit" });
console.log(`\nNow restyle it: the project's colours, radius, type and timing. Reduced motion and phone too.\nAfter launch add the parts to parts-used.json in the web-base branch, so the next project gets something new.`);
