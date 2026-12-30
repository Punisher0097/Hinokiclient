import type { Coin } from "@/lib/coins.ts";
import { checks } from "@/lib/garden.ts";
import { Pic } from "@/ui/coins/bits.tsx";
const PETAL = "M0-13C-17-20-22-39-8-49L0-42 8-49C22-39 17-20 0-13Z";
/** The coin's picture in a blossom. One petal for each check; a check that fails leaves only the outline. */
export function Flower({ coin, size }: { coin: Coin; size: number }) {
  const list = checks(coin);
  return <span className="sakura" style={{ width: size, height: size }}><svg viewBox="-50 -50 100 100" aria-hidden="true">{list.map((c, i) => <path key={i} d={PETAL} transform={`rotate(${i * 72})`} data-ok={c.ok} />)}</svg><Pic coin={coin} size={Math.round(size * 0.54)} /></span>;
}
