"use client";
import { useState } from "react";
import { hex, num, RULE, type Board, type Entry, type Row } from "@/lib/byte.ts";
const TABS = [["bytes", "Bytes"], ["scouts", "Scouts"], ["latest", "Latest"]] as const; type Tab = (typeof TABS)[number][0];
const SAY: Record<Tab, { note: string; none: string }> = { bytes: { note: "Who tested the most bytes first.", none: "Nobody has lit a byte yet." }, scouts: { note: "Who brought in the most new people. Somebody counts once they signed and tested a byte.", none: "Nobody has brought in anyone yet." }, latest: { note: "The newest entries.", none: "No entry yet." } };
export const ago = (iso: string, now = Date.now()) => { const s = Math.max(0, (now - Date.parse(iso)) / 1000); return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`; };

/** The bars follow "Rank Bars" by Eugene Shilow on 21st.dev: name, bar from zero, value. https://21st.dev/@eugeneshilow/components/rank-bars */
const Bars = ({ rows, unit }: { rows: Row[]; unit: [string, string] }) => <ol className="byte-bars">{rows.map((r, i) => <li key={r.name + r.who + i}><span className="byte-rank">{i + 1}</span><span className="who-is"><b>{r.name}</b><small>{r.who}</small></span><i aria-hidden="true"><i style={{ transform: `scaleX(${r.count / rows[0].count})` }} /></i><b className="byte-count">{num(r.count)} <small>{unit[r.count === 1 ? 0 : 1]}</small></b></li>)}</ol>;
const Latest = ({ rows }: { rows: Entry[] }) => <ul className="byte-latest">{rows.map((e) => <li key={e.id}><a href={`/byte/${e.id}`}><span className="who-is"><b>{e.name}</b><small>{e.who}</small></span><span className="who-is"><b>Byte {num(e.n)}</b><small><code>{hex(e.from)}</code> to <code>{hex(e.to)}</code></small></span><span className="who-is byte-end"><b data-ok={e.accepted}>{e.accepted ? "Accepted" : "Rejected"}</b><small suppressHydrationWarning>{ago(e.at)}</small></span></a></li>)}</ul>;

export function Tables({ board }: { board: Board | null }) {
  const [tab, setTab] = useState<Tab>("bytes"), open = board?.open ? board : null, rows = open?.[tab].length ?? 0;
  return <section className="card byte-board" aria-label="The board"><div className="byte-board-top"><h2>The board</h2><div className="tabs card" role="group" aria-label="Show">{TABS.map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div></div>
    <p>{SAY[tab].note}</p>
    <div className="byte-list" key={tab}>{!board ? <p className="note" role="status">Loading the board…</p> : !board.open ? <p className="note">{board.why}</p> : !rows ? <div className="empty"><h2>Nothing here yet</h2><p>{SAY[tab].none}</p></div> : tab === "latest" ? <Latest rows={open!.latest} /> : <Bars rows={open![tab]} unit={tab === "bytes" ? ["byte", "bytes"] : ["person", "people"]} />}</div>
    <p className="note"><b>{RULE}</b> Names are chosen by the people themselves. We do not check them.</p></section>;
}
