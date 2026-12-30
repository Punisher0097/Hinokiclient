// NU9 Watch: reads two official repositories and reports only what they say. Server only, looked up at most once an hour.
// There is no countdown. One would need an official activation height, and there is none.
const RAW = "https://raw.githubusercontent.com/zcash/";
export const SOURCES = { zips: "https://github.com/zcash/zips", book: "https://github.com/zcash/pqzcash" };
export type Nu9 = { settled: string | null; plan: boolean; candidate: boolean; undecided: boolean; at: string };
/** What we read ourselves, for the time before the first live look. */
export const READ: Nu9 = { settled: "NU8", plan: false, candidate: true, undecided: true, at: "2026-12-29T22:30:00Z" };

export function read(zips: string, book: string, at: string): Nu9 {
  const flat = (s: string) => s.replace(/\s+/g, " "), z = flat(zips), b = flat(book);
  if (!z.includes("Zcash Improvement Proposals") || !b.includes("Post-Quantum Zcash")) throw new Error("Not the expected page");
  return {
    settled: /most recent .{0,120}?Network Upgrade on Mainnet is (NU\d+(?:\.\d+)?)\b/.exec(z)?.[1] ?? null,
    plan: /Deployment of the NU9 Network Upgrade/i.test(z),
    candidate: /Three proof system variants are leading candidates:[^.]*\.?[^.]*\bHinoki\b/.test(b),
    undecided: /No decision has been taken on whether to adopt/.test(b), at,
  };
}
export async function watch(): Promise<Nu9> {
  try {
    const get = async (path: string) => { const r = await fetch(RAW + path, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(String(r.status)); return { text: (await r.text()).slice(0, 400_000), at: new Date(r.headers.get("date") ?? Date.now()).toISOString() }; };
    const [zips, book] = await Promise.all([get("zips/main/README.rst"), get("pqzcash/main/README.md")]);
    return read(zips.text, book.text, zips.at < book.at ? zips.at : book.at);
  } catch (e) { if (process.env.NEXT_PHASE === "phase-production-build") return READ; throw e; } // on the live site Next then keeps the last good page
}
