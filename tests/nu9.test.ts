import assert from "node:assert/strict"; import { test } from "node:test"; import { read } from "../lib/nu9.ts";
const zips = "Zcash Improvement Proposals\nThe most recent `settled <x>`__ Network Upgrade on Mainnet is NU8,\nfoo", book = "# Post-Quantum Zcash\nNo decision has been taken on whether to adopt any\npart. Three proof system variants are leading candidates: Kishu is lattice-based, and\nHinoki and Tanuki are hash-based.";
test("NU9 Watch reads the official words", () => assert.deepEqual(read(zips, book, "t"), { settled: "NU8", plan: false, candidate: true, undecided: true, at: "t" }));
test("a plan or a new wording is noticed, never guessed", () => {
  assert.equal(read(zips + " ZIP 290: Deployment of the NU9 Network Upgrade", book, "t").plan, true);
  assert.equal(read(zips.replace("on Mainnet is", "is now"), book, "t").settled, null); assert.equal(read(zips, book.replace("No decision", "A decision"), "t").undecided, false);
  assert.equal(read(zips, book.replace("Hinoki and", "Only"), "t").candidate, false); assert.throws(() => read("<html>login</html>", book, "t")); assert.throws(() => read(zips, "", "t"));
});
