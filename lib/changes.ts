// Server only. The weekly notes on NU9: one Markdown file per week in content/nu9. A file that breaks a rule stops the build, so no claim goes online without its source.
import fs from "node:fs"; import path from "node:path";
export type Change = { slug: string; date: string; title: string; draft: boolean; points: { title: string; text: string; source: string; url: string }[] };
export function parse(slug: string, raw: string): Change {
  const stop = (why: string): never => { throw new Error(`content/nu9/${slug}.md: ${why}`); }, m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw.replace(/\r\n/g, "\n")) ?? stop("It has to start with --- date, title and status ---.");
  const head = Object.fromEntries(m[1].split("\n").filter((l) => l.trim()).map((l) => { const i = l.indexOf(":"); return i < 1 ? stop(`Not readable: ${l}`) : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })) as Record<string, string>;
  if (!/^\d{4}-\d\d-\d\d$/.test(head.date ?? "") || Number.isNaN(Date.parse(head.date)) || new Date(head.date).toISOString().slice(0, 10) !== head.date) stop("The date has to look like 2026-12-30."); if (!head.title) stop("The title is missing."); if (head.status !== "draft" && head.status !== "published") stop("The status is draft or published.");
  const lines = m[2].split("\n").filter((l) => l.trim()), points = lines.map((l) => {
    const p = /^- \*\*([^*]{4,60})\*\* (.+?) \[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(l) ?? stop(`Every point is one line and ends with its source, like: - **Short title** Text. [Name](https://…). This one does not: ${l.slice(0, 80)}`); if (!URL.canParse(p[4]) || /\]\(/.test(p[2])) stop(`Not a usable link: ${l.slice(0, 80)}`); return { title: p[1], text: p[2], source: p[3], url: p[4] }; });
  if (points.length < 3 || points.length > 5) stop(`3 to 5 points, not ${points.length}.`); return { slug, date: head.date, title: head.title, draft: head.status === "draft", points };
}
/** Checks every file, newest first. Names that start with _ are templates. Drafts are left out on the live site. */
export function changes(drafts = process.env.VERCEL_ENV !== "production", dir = path.join(/*turbopackIgnore: true*/ process.cwd(), "content/nu9")): Change[] { return fs.readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_")).map((f) => parse(f.slice(0, -3), fs.readFileSync(path.join(dir, f), "utf8"))).filter((c) => drafts || !c.draft).sort((a, b) => b.date.localeCompare(a.date)); }
