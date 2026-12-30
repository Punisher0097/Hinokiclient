// The garden: every coin is a blossom on one branch. Place, height and size come from data, so the same list always gives the same picture.
type Of = { mint: string; symbol: string; volume: number; born: string | null; moves: { change: { h24: number | null } } | null };
type Rules = { why: string | null; freeze: boolean; more: boolean; fee: number; feeMoves: boolean; same: number };
/** The five things we read about a coin. One petal each, always in this order. */
export const checks = (c: Rules): { ok: boolean; text: string }[] => [
  { ok: !c.why, text: c.why ?? "Its maker cannot take or stop your coins" }, { ok: !c.freeze, text: c.freeze ? "Its maker can freeze the coin in your wallet" : "Nobody can freeze it" }, { ok: !c.more, text: c.more ? "Its maker can create more coins" : "Nobody can create more coins" },
  { ok: !c.fee, text: c.fee ? `${c.fee}% is taken each time it moves${c.feeMoves ? ", and this can change" : ""}` : "No fee when it moves" }, { ok: !c.same, text: c.same ? `${c.same} other coin${c.same > 1 ? "s" : ""} in this list use${c.same > 1 ? "" : "s"} this ticker` : "No other coin in this list has this ticker" }];
export type Bloom<T> = { coin: T; x: number; y: number; size: number; up: boolean; root: number };
export const LABEL = 34;
/** Half the thickness of the branch in pixels. */
export const thick = (x: number, w: number) => (w < 600 ? 15 : 24) * Math.pow(Math.max(0, 1 - x / (w * 1.06)), 0.75) + 2.6;
/** Left to right: oldest to newest pool. Above the branch: up in 24 hours, below: down. Further away: moved more. Larger: more volume. */
export function garden<T extends Of>(coins: T[], w: number, h: number, cap = 30): { blooms: Bloom<T>[]; line: (x: number) => number } {
  const small = w < 600, most = Math.min(cap, small ? 12 : Math.floor(w / 38)), low = small ? 46 : 56, high = small ? 76 : 116;
  const list = coins.filter((c) => c.moves && c.moves.change.h24 !== null).sort((a, b) => b.volume - a.volume).slice(0, most).sort((a, b) => Date.parse(a.born ?? "0") - Date.parse(b.born ?? "0") || a.mint.localeCompare(b.mint));
  const ups = list.filter((c) => c.moves!.change.h24! >= 0).length, mid = h * Math.min(0.76, Math.max(0.24, list.length ? ups / list.length : 0.5)), line = (x: number) => mid + Math.sin((x / w) * Math.PI * 1.7 + 0.5) * h * 0.022;
  const logs = list.map((c) => Math.log10(c.volume + 10)), a = Math.min(...logs), b = Math.max(...logs);
  const blooms = list.map((coin, i): Bloom<T> => { const d = coin.moves!.change.h24!, up = d >= 0, size = Math.round(low + (b > a ? (logs[i] - a) / (b - a) : 0.5) * (high - low)), x = 70 + ((i + 0.5) / list.length) * (w - 120), room = up ? line(x) - 20 - size : h - line(x) - 20 - size - LABEL, far = Math.min(1, Math.log10(1 + Math.abs(d)) / 2.4); return { coin, x, y: line(x) + (up ? -1 : 1) * (24 + size / 2 + (up ? LABEL : 0) + far * Math.max(0, room - LABEL)), size, up, root: x }; });
  // Push apart until nothing covers anything else. A blossom never changes its side of the branch.
  let calm = false;
  for (let n = 0; n < 400; n++) { let moved = false;
    for (let i = 0; i < blooms.length; i++) for (let j = i + 1; j < blooms.length; j++) { const p = blooms[i], q = blooms[j], dx = q.x - p.x, dy = q.y - p.y, ox = (Math.max(p.size, 58) + Math.max(q.size, 58)) / 2 + 4 - Math.abs(dx), oy = (p.size + q.size) / 2 + LABEL + 2 - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; moved = true; if (ox < oy) { const s = (dx >= 0 ? 1 : -1) * (ox / 2 + 0.5); p.x -= s; q.x += s; } else { const s = (dy >= 0 ? 1 : -1) * (oy / 2 + 0.5); p.y -= s; q.y += s; } }
    for (const p of blooms) { const r = Math.max(p.size, 58) / 2 + 2, l = line(p.x); p.x = Math.min(w - r, Math.max(r, p.x)); p.y = p.up ? Math.min(l - thick(p.x, w) - p.size / 2 - LABEL - 5, Math.max(p.size / 2 + 2, p.y)) : Math.max(l + thick(p.x, w) + p.size / 2 + 8, Math.min(h - p.size / 2 - LABEL, p.y)); }
    if (!moved) { calm = true; break; } }
  if (!calm && list.length > 3) return garden(coins, w, h, list.length - 2); // too full: leave out the ones with the least volume
  for (const p of blooms) p.root = Math.max(6, p.x - 26 - Math.abs(p.y - line(p.x)) * 0.35);
  return { blooms, line };
}
