import assert from "node:assert/strict"; import { test } from "node:test"; import { changes, parse } from "../lib/changes.ts"; import { ics, left } from "../lib/activation.ts"; import { nu9, road } from "../nu9.config.ts";
const file = (points: string[], head = "date: 2026-12-30\ntitle: T\nstatus: published") => `---\n${head}\n---\n${points.join("\n")}\n`, ok = "- **It happened** Something happened. [Source](https://example.org/a)";
test("weekly notes: every point needs its source, or the build stops", () => {
  assert.equal(parse("x", file([ok, ok, ok])).points[0].url, "https://example.org/a"); for (const bad of ["- **Title here** No source here.", "- No title. [S](https://example.org/a)", "- **Title here** Bad link. [S](http://example.org)", "- **Title here** Words after [S](https://example.org/a) more", "Just text", "- [S](https://example.org/a)"]) assert.throws(() => parse("x", file([ok, ok, ok, bad])), /content\/nu9\/x\.md/, bad);
  assert.throws(() => parse("x", file([ok, ok]))); assert.throws(() => parse("x", file([ok, ok, ok, ok, ok, ok]))); assert.throws(() => parse("x", file([ok, ok, ok], "date: 2026-02-31\ntitle: T\nstatus: draft"))); assert.throws(() => parse("x", file([ok, ok, ok], "date: 2026-12-30\ntitle: T\nstatus: live")));
});
test("the real notes are valid, and drafts stay off the live site", () => { const all = changes(true); assert.ok(all.length > 0); assert.ok(changes(false).every((c) => !c.draft)); });
test("no height, no countdown", () => {
  assert.equal(left(null, 5, 25), null); assert.equal(left(0, 5, 25), null); assert.deepEqual(left(1000, 900, 25, 0), { height: 1000, now: 900, blocks: 100, at: "1970-01-01T00:41:40.000Z" }); assert.equal(left(5, 9, 25)!.blocks, 0); const c = ics(left(1000, 900, 25, 0)!); assert.match(c, /DTSTART:19700101T004140Z\r\n/); assert.match(c, /estimate/); if (nu9.height === null) assert.equal(left(nu9.height, 1, nu9.spacing), null);
});
test("the way to NU9: every step has a source, dates are real, and nothing is done twice", () => {
  assert.equal(road.done + road.left, road.all); assert.equal(new Set(nu9.steps.map((s) => s.name)).size, road.all); for (const s of nu9.steps) { assert.match(s.url, /^https:\/\/(zakura\.com|github\.com\/zcash|zips\.z\.cash)\//); if (s.done) { assert.equal(new Date(s.done).toISOString().slice(0, 10), s.done); assert.ok(!s.now && Date.parse(s.done) <= Date.now()); } }
  if (nu9.height === null) assert.ok(!nu9.steps.at(-1)!.done && !nu9.steps.at(-2)!.done, "no height, but the step is done");
});
