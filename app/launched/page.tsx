import type { Metadata } from "next"; import { hasDb } from "@/lib/db.ts"; import { launches } from "@/lib/launches.ts"; import { cut } from "@/lib/byte.ts"; import { Copy } from "@/ui/Copy.tsx"; import { Head } from "@/ui/Head.tsx";
export const metadata: Metadata = { title: "Launched with Hinoki Terminal" }; export const dynamic = "force-dynamic";
export default async function Page() {
  const list = await launches(100).catch(() => null);
  return <div className="page"><Head title="Launched with Hinoki Terminal">Coins that people made with our Launch tool, newest first.</Head><p className="warn">Listed automatically, not endorsed. Do your own research.</p>
    {!hasDb() || !list ? <div className="empty"><h2>{list ? "The list is not open yet" : "The list does not answer"}</h2><p>{list ? "New launches will be listed here once it is." : "Please try again in a minute."}</p></div> : !list.length ? <div className="empty"><h2>No coin yet</h2><p>A coin appears here once it exists on Solana.</p></div>
      : <section className="card"><ul className="made">{list.map((c) => <li key={c.mint}><a className="who-is" href={`/launched/${c.mint}`}><b>{c.name}</b><small>${c.symbol}, paired with {c.pair === "SOL" ? "SOL" : "ZEC"}</small></a><time dateTime={c.live}>{new Date(c.live).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</time><Copy text={c.mint} className="btn small" what={`the address of ${c.name}`}>{cut(c.mint)}</Copy></li>)}</ul></section>}
  </div>;
}
