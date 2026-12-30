// The state of NU9. This is the only file to change when something becomes official.
export const nu9 = {
  target: "mid-January 2027",
  targetSource: { name: "Zakura", url: "https://zakura.com/pq/" },
  /** The activation height on Zcash mainnet. null = to be determined. With a number the page shows the blocks that are left. */
  height: null as number | null,
  heightSource: { name: "Draft ZIP for NU9", url: "https://github.com/zcash/zips/pull/1629" },
  /** Seconds between two blocks. 25 since NU7: https://zips.z.cash/zip-0218 */
  spacing: 25,
  /** The way to NU9, in the order we expect. This is our own list, and every step has its source. When one is done, set its date (year-month-day). `now` = it is running. */
  steps: [
    { name: "Audits start", note: "zkSecurity, the Rust crate", done: "2026-12-28", url: "https://zakura.com/announcements/hinoki/" },
    { name: "Draft for NU9", note: "A first text for the upgrade", done: "2026-12-28", url: "https://github.com/zcash/zips/pull/1629" },
    { name: "Hinoki announced", note: "By Zakura, for NU9", done: "2026-12-29", url: "https://zakura.com/announcements/hinoki/" },
    { name: "Audits finished", note: "Both are still running", done: null, now: true, url: "https://zakura.com/announcements/hinoki/" },
    { name: "Draft accepted", note: "Into the official repository", done: null, url: "https://github.com/zcash/zips/pull/1629" },
    { name: "Testnet height", note: "To be determined", done: null, url: "https://github.com/zcash/zips/pull/1629" },
    { name: "Mainnet height", note: "Then the clock starts", done: null, url: "https://github.com/zcash/zips/pull/1629" },
    { name: "NU9 is active", note: "Targeted for mid-January", done: null, url: "https://zakura.com/pq/" },
  ] as { name: string; note: string; done: string | null; now?: boolean; url: string }[],
};
/** How many steps are done, and how many are left. */
export const road = { done: nu9.steps.filter((s) => s.done).length, all: nu9.steps.length, left: nu9.steps.filter((s) => !s.done).length };
