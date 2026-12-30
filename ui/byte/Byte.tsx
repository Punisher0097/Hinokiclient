"use client";
// Pick your byte. The visitor flips one bit of the official test proof, and the original verifier answers in a worker of this browser.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { breakBit, Checker, CouldNotCheck, loadTest, type Input } from "@/lib/checker.ts";
import { DAILY, hex, isBit, isByte, isLit, isRef, num, onX, pair, post, TEST, took, TOTAL, type Board, type Entry } from "@/lib/byte.ts";
import { useShine } from "@/lib/light.ts"; import { call, fromText, toText, words } from "@/lib/send.ts"; import { signText } from "@/lib/wallets.ts";
import { Copy } from "@/ui/Copy.tsx"; import { Flower } from "@/ui/Flower.tsx"; import { NumberTicker } from "@/ui/parts/magicui/number-ticker.tsx"; import { useWallet, WalletBox } from "@/ui/wallet.tsx";
import { ByteMap } from "./Map.tsx"; import { Shout } from "./Shout.tsx"; import { ago, Tables } from "./Tables.tsx";
type Out = { n: number | null; bit: number; from: number; to: number; accepted: boolean; ms: number }; type Me = { name: string; code: string; bytes: number; scouted: number };
const KEY = "hinoki.ref", random = (most: number) => crypto.getRandomValues(new Uint32Array(1))[0] % most; // the last few numbers are more likely by less than one in ten thousand
const STEP = { download: "Loading the verifier", key: "Preparing the verifying key", verify: "Checking the proof" } as const;

/** Reads the board, and again every ten seconds while the page is on the screen. */
function useBoard() {
  const [board, set] = useState<Board | null>(null), look = useCallback(() => call<Board>("/api/byte").then(set, (e) => set((b) => b ?? { open: false, why: words(e) })), []);
  useEffect(() => { look(); const t = setInterval(() => { if (!document.hidden) look(); }, 10_000); return () => clearInterval(t); }, [look]); return { board, look };
}
const Bits = ({ from, to }: { from: number; to: number }) => <span className="byte-bits" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => 7 - i).map((b) => { const a = (from >> b) & 1, z = (to >> b) & 1; return <i key={b} data-flip={a !== z}>{a === z ? a : <><span>{a}</span><span>{z}</span></>}</i>; })}</span>;

export function Byte() {
  const { board, look } = useBoard(), open = board?.open ? board : null, [mineLit, setMineLit] = useState<number[]>([]);
  const lit = useMemo(() => { if (!open) return null; const b = fromText(open.lit); for (const n of mineLit) b[(n - 1) >> 3] |= 1 << ((n - 1) & 7); return b; }, [open?.lit, mineLit]); // eslint-disable-line react-hooks/exhaustive-deps
  const [input, setInput] = useState<Input | null>(null), [text, setText] = useState(""), [bit, setBit] = useState<number | null>(null), [step, setStep] = useState<keyof typeof STEP | null>(null), [out, setOut] = useState<Out | null>(null), [error, setError] = useState(""), [flash, setFlash] = useState<{ n: number; ok: boolean; key: number } | null>(null), [seen, setSeen] = useState<{ n: number; entry: Entry | null; hidden: boolean } | null>(null);
  const checker = useRef<Checker>(undefined), run = useRef(0), art = useRef<HTMLElement>(null), n = Number(text), valid = text !== "" && isByte(n);
  useEffect(() => { loadTest(TEST).then(setInput, () => {}); return () => { run.current++; checker.current?.stop(); }; }, []);
  useEffect(() => { const q = new URLSearchParams(location.search), ref = q.get("ref"), at = pair(q.get("at") ?? ""); try { if (isRef(ref) && !localStorage.getItem(KEY)) localStorage.setItem(KEY, ref); } catch { /* private window */ } if (at) { setText(String(at.n)); setBit(at.bit); } }, []);
  const choose = (n: number) => { setText(String(n)); setError(""); };
  useEffect(() => { // who tested the chosen byte
    if (!valid || !isLit(lit, n)) { setSeen(null); return; } let live = true; const t = setTimeout(() => call<{ entry: Entry | null; hidden: boolean }>(`/api/byte/who?n=${n}`).then((r) => live && setSeen({ n, ...r }), () => live && setSeen(null)), 150); return () => { live = false; clearTimeout(t); };
  }, [n, valid, lit]);

  /** `at` = null checks the untouched proof. Every run starts from the original file, never from the last change. */
  const go = async (at: number | null) => {
    const mine = ++run.current, live = () => run.current === mine; setError(""); setOut(null); if (at !== null && !isByte(at)) { setError(`Choose a byte from 1 to ${num(TOTAL)}.`); return; }
    checker.current ??= new Checker(); setStep("download"); if (at !== null) setText(String(at));
    if ((art.current?.getBoundingClientRect().top ?? 0) > innerHeight - 200) art.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    try {
      const original = input ?? await loadTest(TEST); if (original.proof.length !== TOTAL) throw new CouldNotCheck("The test proof is not the one we expect."); if (live()) setInput(original);
      const b = bit ?? random(8), changed = at === null ? { proof: original.proof, from: 0, to: 0 } : breakBit(original.proof, at - 1, b), r = await checker.current.check({ publicInput: original.publicInput, proof: changed.proof }, (s) => live() && setStep(s)); if (!live()) return;
      if (r.verdict !== "VALID" && r.verdict !== "INVALID") throw new CouldNotCheck("The verifier gave no answer."); const accepted = r.verdict === "VALID";
      setOut({ n: at, bit: b, from: changed.from, to: changed.to, accepted, ms: r.ms ?? 0 }); if (at !== null) { setFlash({ n: at, ok: accepted, key: mine }); if (accepted) call("/api/byte/alarm", { n: at, bit: b }).catch(() => {}); }
    } catch (e) { if (live()) setError(e instanceof CouldNotCheck ? `${e.message} This is not a result.` : "Something went wrong on this page. This is not a result."); } finally { if (live()) setStep(null); }
  };
  useShine(step ? "busy" : out ? out.accepted ? "closed" : "crack" : "open");
  const changed = out?.n != null, tested = (open?.tested ?? 0) + (open ? mineLit.filter((n) => !isLit(fromText(open.lit), n)).length : 0);
  return <>
    <div className="desk-main">
      <section className="card byte-map-card" aria-label="The map"><div className="byte-goal"><p className="byte-big" aria-live="off"><b>{open ? <NumberTicker value={tested} /> : "–"}</b> of {num(TOTAL)} bytes tested</p><p className="note">{open ? "Every orange byte was tested by somebody who signed for it, or replied on X." : board && !board.open ? board.why : "Loading the board…"}</p></div>
        <ByteMap proof={input?.proof ?? null} lit={lit} at={valid ? n : null} flash={flash} onPick={choose} />
        <p className="byte-seen" role="status">{!valid ? "Tap the map to choose a byte. This is the real proof: darker cells hold higher values." : seen?.entry ? <>Byte {num(n)} was tested first by <b>{seen.entry.name}</b> <span className="byte-tag">{seen.entry.via ? <a href={seen.entry.via} target="_blank" rel="noreferrer nofollow">via X</a> : seen.entry.who}</span>, {ago(seen.entry.at)}. <a href={`/byte/${seen.entry.id}`}>See the result</a></> : seen?.hidden ? `Byte ${num(n)} is tested. The entry is hidden.` : isLit(lit, n) ? `Byte ${num(n)} is tested.` : open ? `Byte ${num(n)} is still free.` : `Byte ${num(n)} is chosen.`}</p></section>
      <Shout board={open} />
      <Tables board={board} />
    </div>
    <div className="desk-side">
      <form className="card byte-pick" aria-label="Pick a byte" onSubmit={(e) => { e.preventDefault(); if (!step) go(valid ? n : text === "" ? 1 + random(TOTAL) : NaN); }}>
        <div className="byte-line"><label className="field"><span>Byte, 1 to {num(TOTAL)}</span><input inputMode="numeric" autoComplete="off" placeholder="random" value={text} maxLength={5} aria-invalid={text !== "" && !valid} aria-describedby="byte-note" onChange={(e) => { setText(e.target.value.replace(/\D/g, "")); setError(""); }} /></label><button type="button" className="btn" disabled={!!step} onClick={() => choose(1 + random(TOTAL))}>Random byte</button></div>
        <small id="byte-note" className="byte-note">{text !== "" && !valid ? `There are only bytes from 1 to ${num(TOTAL)}.` : "\u00a0"}</small>
        <fieldset className="byte-bit"><legend>Bit</legend>{[null, 0, 1, 2, 3, 4, 5, 6, 7].map((b) => <label key={String(b)}><input type="radio" name="bit" checked={bit === b} onChange={() => { if (b === null || isBit(b)) setBit(b); }} /><span>{b ?? "Random"}</span></label>)}</fieldset>
        <button type="submit" className="btn main" disabled={!!step}>Flip the bit and check</button><button type="button" className="link" disabled={!!step} onClick={() => go(null)}>Verify the original</button>
      </form>
      <section ref={art} className="card byte-out" data-state={step ? "busy" : out ? out.accepted ? "yes" : "no" : error ? "error" : "idle"} aria-label="Result">
        <div className="byte-art"><Flower look={!step && out ? out.accepted ? "valid" : "invalid" : "open"} /></div>
        <div role="status"><h2>{step ? `${STEP[step]}…` : error ? "Could not check" : out ? out.accepted ? "Accepted" : "Rejected" : "No check yet"}</h2>
          <p>{step ? "This runs on your device." : error || (!out ? "Flip one bit. The original Hinoki verifier runs on your device and answers." : !changed ? `This is the unchanged proof. Checked in ${took(out.ms)}.` : out.accepted ? "One bit was changed and the verifier still accepted the proof. That should not happen. We store this case and check it on our server." : "One bit was changed, and the verifier rejected the proof.")}</p></div>
        <dl className="facts byte-facts" data-on={changed && !step}><div><dt>Byte</dt><dd>{out?.n ? <>{num(out.n)}<small>bit {out.bit}</small></> : "–"}</dd></div><div><dt>Value</dt><dd>{changed ? <><code>{hex(out!.from)}</code> to <code>{hex(out!.to)}</code> <Bits from={out!.from} to={out!.to} /></> : "–"}</dd></div><div><dt>Time</dt><dd>{changed ? took(out!.ms) : "–"}</dd></div></dl>
      </section>
      {!(out && changed && !step) ? <section className="card byte-claim" aria-label="Save and share"><h2>Put your name on it</h2><p className="note">Flip a bit first. After that you can share the result and sign for your place on the map.</p></section> : <Claim key={`${out.n}-${out.bit}-${run.current}`} out={out as Out & { n: number }} open={!!open} free={!isLit(lit, out.n!)} saved={(n, owner) => { if (owner) setMineLit((l) => [...l, n]); look(); }} />}
    </div></>;
}

/** Name, wallet, signature. Everything before this works without any of it. */
function Claim({ out, open, free, saved }: { out: Out & { n: number }; open: boolean; free: boolean; saved: (n: number, owner: boolean) => void }) {
  const me = useWallet(), wallet = me?.account.address, [name, setName] = useState(""), [busy, setBusy] = useState(""), [error, setError] = useState(""), [done, setDone] = useState<{ id: string; owner: boolean; code: string } | null>(null), [mine, setMine] = useState<Me | null>(null), [first] = useState(free), site = typeof location === "undefined" ? "" : location.origin;
  useEffect(() => { if (!wallet || !open) { setMine(null); return; } let live = true; call<{ me: Me | null }>(`/api/byte/who?wallet=${wallet}`).then((r) => { if (live) { setMine(r.me); if (r.me) setName((n) => n || r.me!.name); } }, () => {}); return () => { live = false; }; }, [wallet, open, done]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!me || busy) return; setError(""); let ref: string | null = null; try { ref = localStorage.getItem(KEY); } catch { /* private window */ }
    try {
      setBusy("Preparing the text"); const t = await call<{ nonce: string; message: string }>("/api/byte/ticket", { wallet, name, n: out.n, bit: out.bit, ref });
      setBusy(`Sign in ${me.wallet.name}`); const signature = await signText(me.wallet, me.account, t.message);
      setBusy("Our server checks the byte again"); const r = await call<{ id: string; owner: boolean; code: string }>("/api/byte/save", { nonce: t.nonce, signature: toText(signature), accepted: out.accepted }, 30_000); setDone(r); saved(out.n, r.owner);
    } catch (x) { setError(words(x).replace("Nothing was sent.", "Nothing was saved.")); } finally { setBusy(""); }
  };
  const link = `${site}/byte/${done?.id ?? `${out.n}-${out.bit}`}`, share = <div className="row"><a className="btn main" href={onX(post(out.n, out.accepted), link)} target="_blank" rel="noreferrer">Post on X</a><Copy text={link} className="btn" what="the link to this result">Copy link</Copy></div>;
  if (done) return <section className="card byte-claim" aria-label="Saved"><h2>{done.owner ? `Byte ${num(out.n)} is yours` : "Saved as a try"}</h2><p>{done.owner ? "It is lit on the map with your name." : `Somebody else was first at byte ${num(out.n)}. Your test counts as a try.`}</p>{share}
    <div className="byte-scout"><p><b>Bring in others.</b> Somebody counts for you once they sign and test a byte themselves.</p><Copy text={`${site}/byte?ref=${done.code}`} className="btn small" what="your scout link">Copy your scout link</Copy>{mine && <p className="note">You have {num(mine.bytes)} {mine.bytes === 1 ? "byte" : "bytes"} and brought in {num(mine.scouted)} {mine.scouted === 1 ? "person" : "people"}.</p>}</div></section>;
  return <section className="card byte-claim" aria-label="Save and share">{share}
    {open && <form onSubmit={save}><h2>{first ? "Put your name on it" : "Add your try"}</h2><p>{first ? `Byte ${num(out.n)} is still free. Sign a short text to own it on the map.` : `Byte ${num(out.n)} already has an owner. You can still sign, and it counts as a try.`} No transaction, no fee.</p>
      <WalletBox why="Connect a wallet to sign the text." />{me && <><label className="field"><span>Your name on the board</span><input value={name} maxLength={20} autoComplete="nickname" spellCheck={false} aria-describedby="name-note" onChange={(e) => { setName(e.target.value); setError(""); }} /><small id="name-note">2 to 20 characters. Shown with your shortened wallet.</small></label>
        <button type="submit" className="btn" disabled={!!busy || name.trim().length < 2}>{busy ? `${busy}…` : "Sign and save"}</button></>}{error && <p className="bad" role="alert">{error}</p>}<p className="note">At most {DAILY} new bytes per wallet and day.</p></form>}</section>;
}
