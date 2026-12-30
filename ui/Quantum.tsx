import { market } from "@/lib/market.ts";
import { road } from "@/nu9.config.ts";
import { watch } from "@/lib/nu9.ts";
const hour = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
/** How far Zcash is on the way to quantum-safe proofs. The words come from the official sources. If their wording changes, this guesses nothing. */
export async function Quantum() {
  const [n, m] = await Promise.all([watch(), market()]), q = m.pools, open = n.candidate && n.undecided;
  return <section className="numbers" aria-label="Quantum-safe proofs in Zcash today"><dl>
      <div><dt>Hinoki today</dt><dd>{open ? "Candidate" : "See Status"}</dd></div>
      <div><dt>Newest upgrade</dt><dd>{n.settled ?? "See Status"}</dd></div>
      <div><dt>Steps to NU9</dt><dd>{`${road.done} of ${road.all} done`}</dd></div>
      <div><dt>Shielded ZEC</dt><dd>{q ? `${(q.shielded / 1e6).toFixed(3)}M` : "No data"}</dd></div></dl>
    <p className="note">{`From zcash/zips and zcash/pqzcash, ${hour(n.at)} UTC. `}{q && `Chain: ${q.source}, ${hour(q.at)} UTC. `}<a href="/nu9">NU9 tracker</a> <a href="/status">Status</a></p></section>;
}
