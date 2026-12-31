import { num, onX, type Board } from "@/lib/byte.ts"; import { Blossom } from "@/ui/Blossom.tsx"; import { ago } from "./Tables.tsx";
const PAGE = "https://www.hinokiterminal.fun/byte";
/** A thank you to the newest tester and the best scout. Only real entries. The post names nobody's account, because we cannot check who owns one. */
export function Shout({ board }: { board: Extract<Board, { open: true }> | null }) {
  const t = board?.latest[0], s = board?.scouts[0];
  return <section className="card shout" aria-label="Thank you">
    <div><Blossom /><small>Newest tester</small><b>{t ? t.name : board ? "Nobody yet" : "–"}</b>{t ? <p>Byte {num(t.n)}, {t.accepted ? "accepted" : "rejected"}, <span suppressHydrationWarning>{ago(t.at)}</span>. <a href={onX(`${t.name} flipped one bit in byte ${num(t.n)} of a Hinoki test proof. The verifier said ${t.accepted ? "yes. That should not happen" : "no"}. Which byte is yours?`, `${PAGE}/${t.id}`)} target="_blank" rel="noreferrer">Post it on X</a></p> : <p>Sign for a byte, and your name stands here.</p>}</div>
    <div><Blossom /><small>Top scout</small><b>{s ? s.name : board ? "Nobody yet" : "–"}</b>{s ? <p>Brought in {num(s.count)} {s.count === 1 ? "person" : "people"}. <a href={onX(`Shout out to ${s.name}, who brought ${num(s.count)} ${s.count === 1 ? "person" : "people"} to the Hinoki byte board.`, PAGE)} target="_blank" rel="noreferrer">Post it on X</a></p> : <p>Your own link comes with your first byte.</p>}</div></section>;
}
