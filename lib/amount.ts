// Amounts are whole numbers of the smallest unit, as text or bigint. They never pass through a decimal number.
export function toUnits(text: string, decimals: number): bigint | null {
  const m = /^(\d{0,12})(?:[.,](\d*))?$/.exec(text.trim()); if (!m || (!m[1] && !m[2])) return null; const rest = m[2] ?? "";
  if (rest.length > decimals && /[1-9]/.test(rest.slice(decimals))) return null;
  return BigInt((m[1] || "0") + rest.slice(0, decimals).padEnd(decimals, "0"));
}
export function fromUnits(units: bigint | string, decimals: number, most = decimals): string {
  const s = BigInt(units).toString().padStart(decimals + 1, "0"), whole = s.slice(0, -decimals) || "0", rest = s.slice(-decimals).slice(0, most).replace(/0+$/, "");
  return whole + (rest ? `.${rest}` : "");
}
/** For reading, not for paying: up to six digits after the point, thousands separated. */
export const pretty = (units: bigint | string, decimals: number, most = 6) => { const [a, b] = fromUnits(units, decimals, most).split("."); return a.replace(/\B(?=(\d{3})+$)/g, ",") + (b ? `.${b}` : ""); };
/** Like pretty, but large amounts drop the digits that nobody reads. */
export const rough = (units: bigint | string, decimals: number) => pretty(units, decimals, BigInt(units) >= 10n ** BigInt(decimals + 6) ? 0 : BigInt(units) >= 10n ** BigInt(decimals + 3) ? 2 : 6);
export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
/** Prices from thousands down to tiny ones, and large sums in a few letters. */
export const small = (n: number) => n >= 1 ? `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$${n.toLocaleString("en-US", { maximumSignificantDigits: 4, maximumFractionDigits: 14 })}`;
export const short = (n: number) => `$${n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: n >= 1000 ? 1 : 0 })}`;
