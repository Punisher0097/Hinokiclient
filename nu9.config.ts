// The state of NU9. This is the only file to change when something becomes official.
export const nu9 = {
  target: "mid-January 2027",
  targetSource: { name: "Zakura", url: "https://zakura.com/pq/" },
  /** The activation height on Zcash mainnet. null = to be determined. With a number the page shows the blocks that are left. */
  height: null as number | null,
  heightSource: { name: "Draft ZIP for NU9", url: "https://github.com/zcash/zips/pull/1629" },
  /** Seconds between two blocks. 25 since NU7: https://zips.z.cash/zip-0218 */
  spacing: 25,
};
