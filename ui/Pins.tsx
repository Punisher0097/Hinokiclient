"use client";
// The newest notes about NU9. A small notice board stands in the valley of the start page and shows one note after the other. A press opens the whole board of hinoki wood.
// With a mouse the notes on the big board can be moved around, just for fun: nothing is saved.
import { useEffect, useRef, useState } from "react";
type Note = { title: string; text: string; source: string; url: string; date: string };
const TILT = [-1.8, 1.4, -1.1, 1.9, -1.5], PAPER = ["#fff6dc", "#fdeaf0", "#f3f7e2", "#fdeaf0", "#fff6dc"], day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const Blossom = () => <svg viewBox="-20 -20 40 40" aria-hidden="true">{[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-3C-9-7-9-15-4-18L0-15.5 4-18C9-15 9-7 0-3Z" fill="#ee5f92" stroke="#c93f73" strokeWidth=".8" />)}<circle r="4.2" fill="#f2ac1f" /><circle cx="-1.3" cy="-1.3" r="1.3" fill="#fff" opacity=".8" /></svg>;

export function Pins({ notes }: { notes: Note[] }) {
  const big = useRef<HTMLDialogElement>(null), [at, setAt] = useState(0), [open, setOpen] = useState(false), rest = useRef(false), many = notes.length;
  useEffect(() => { if (many < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setInterval(() => { if (!document.hidden && !rest.current && scrollY < innerHeight / 2) setAt((n) => (n + 1) % many); }, 6000); return () => clearInterval(t); }, [many]); // stops under the mouse, with the focus, and while the board is open
  const show = () => { rest.current = true; setOpen(true); big.current!.showModal(); }, hide = () => { rest.current = false; setOpen(false); };
  const take = (e: React.PointerEvent<HTMLLIElement>) => {
    if (e.pointerType !== "mouse" || e.button || (e.target as Element).closest("a") || innerWidth < 861) return; const li = e.currentTarget, board = li.closest(".pins-board")!.getBoundingClientRect(), r = li.getBoundingClientRect(), [x, y] = [Number(li.dataset.x ?? 0), Number(li.dataset.y ?? 0)], from = { x: e.clientX, y: e.clientY }; li.setPointerCapture(e.pointerId); li.dataset.held = "true";
    const move = (m: PointerEvent) => { const dx = Math.min(board.right - r.right, Math.max(board.left - r.left, m.clientX - from.x)), dy = Math.min(board.bottom - r.bottom, Math.max(board.top - r.top, m.clientY - from.y)); li.dataset.x = String(x + dx); li.dataset.y = String(y + dy); li.style.translate = `${x + dx}px ${y + dy}px`; }, end = () => { li.dataset.held = "false"; li.removeEventListener("pointermove", move); li.removeEventListener("pointerup", end); li.removeEventListener("pointercancel", end); };
    li.addEventListener("pointermove", move); li.addEventListener("pointerup", end); li.addEventListener("pointercancel", end);
  };
  if (!many) return null; const now = notes[at] ?? notes[0];
  return <>
    <button type="button" className="notice" onClick={show} onPointerEnter={() => { rest.current = true; }} onPointerLeave={() => { rest.current = open; }} onFocus={() => { rest.current = true; }} onBlur={() => { rest.current = open; }} aria-haspopup="dialog" aria-label={`What changed: ${many} ${many === 1 ? "note" : "notes"} on the way to NU9. Open the board`}>
      <svg className="notice-roof" viewBox="0 0 300 54" aria-hidden="true"><path d="M150 3 298 40q3 9-7 9L150 17 9 49q-10 0-7-9Z" fill="#6d4a28" /><path d="M150 3 298 40l-1 4L150 9 3 44l-1-4Z" fill="#9a6f42" /><path d="M150 17 262 43H38Z" fill="#4c3219" /></svg>
      <span className="notice-board"><b>What changed</b><span className="notice-note" key={at} style={{ "--paper": PAPER[at] } as React.CSSProperties}><Blossom /><span>{now.title}</span></span><small>{many === 1 ? "Read the note" : `Read all ${many} notes`}</small></span><i /><i /></button>
    <dialog ref={big} className="pins" data-lenis-prevent data-seen={open ? "" : undefined} aria-label="What changed" onClose={hide} onClick={(e) => { if (e.target === e.currentTarget) big.current!.close(); }}>
      <div className="pins-board"><button type="button" className="pins-close" aria-label="Close the board" onClick={() => big.current!.close()}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button><div className="pins-head"><h2>What changed</h2><p>News on the way to NU9. Every note names its source.</p><a href="/nu9">Open the NU9 tracker</a></div>
        <ul>{notes.map((n, i) => <li key={n.title} className="pin" style={{ "--r": `${TILT[i]}deg`, "--i": i, "--paper": PAPER[i] } as React.CSSProperties} onPointerDown={take}><Blossom /><h3>{n.title}</h3><p>{n.text}</p><div><time dateTime={n.date}>Noted {day(n.date)}</time><a href={n.url} target="_blank" rel="noreferrer">{n.source}</a></div></li>)}</ul></div></dialog></>;
}
