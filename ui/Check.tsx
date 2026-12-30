"use client";
import { useEffect, useRef, useState } from "react";
import { breakBit, Checker, CouldNotCheck, kindOf, loadTest, rebuild, sha256 as print, time, type Change, type Result, type Step } from "@/lib/checker.ts";
import { useShine } from "@/lib/light.ts";
import { fromCheck, isTx, TYPES } from "@/lib/receipt.ts";
import type { Found, Row } from "@/lib/receipts.ts";
import { call, words } from "@/lib/send.ts";
import { verifier } from "@/lib/verifier.ts";
import { BorderBeam } from "@/ui/parts/magicui/border-beam.tsx";
import { ReceiptBox } from "@/ui/Receipt.tsx";
import { Flower } from "@/ui/Flower.tsx";

const TESTS = [
  { id: "key-switch-vector0", name: "Key switch", label: "Official test proof", note: "55 kB, quick" },
  { id: "payment-2x2", name: "Payment", label: "Test proof made by us", note: "68 kB, takes longer" },
] as const;
type Source = (typeof TESTS)[number]["id"] | "own";
type Outcome = { change?: Change; what: string; sha256: string; publicData: string; kind: number; bytes: number; same: () => Promise<boolean> } & ({ result: Result; error?: undefined } | { error: string; result?: undefined });
const SAY: Record<Step | "read", string> = { read: "Reading the proof", download: "Loading the verifier", key: "Preparing the verifying key", verify: "Checking the proof" };
const TITLE = { VALID: "Valid", INVALID: "Rejected", UNSUPPORTED: "Unsupported" };
const hex = (n: number) => n.toString(16).padStart(2, "0"), num = (n: number) => n.toLocaleString("en-US");

async function open(file: File | undefined, what: string, most: number) {
  if (!file) throw new CouldNotCheck(`Choose the ${what} file first.`);
  if (file.size > most) throw new CouldNotCheck(`The ${what} file is too large.`); // before a byte is read
  try { return new Uint8Array(await file.arrayBuffer()); } catch { throw new CouldNotCheck(`The ${what} file could not be read.`); }
}

export function Check() {
  const [source, setSource] = useState<Source>(TESTS[0].id), [files, setFiles] = useState<{ proof?: File; publicInput?: File }>({});
  const [step, setStep] = useState<Step | "read" | null>(null), [out, setOut] = useState<Outcome | null>(null), [position, setPosition] = useState(""), [stale, setStale] = useState(false), [again, setAgain] = useState<Row | null>(null), [lost, setLost] = useState("");
  const checker = useRef<Checker>(undefined), run = useRef(0), box = useRef<HTMLElement>(null);
  useEffect(() => () => { run.current++; checker.current?.stop(); }, []);
  const reset = () => { run.current++; checker.current?.stop(); setStep(null); setOut(null); setStale(false); };

  /** `old`: check exactly the proof that this receipt names. */
  const start = async (broken: boolean, old: Row | null = null, from: Source = source) => {
    const mine = ++run.current, live = () => run.current === mine, test = TESTS.find((t) => t.id === from);
    checker.current ??= new Checker();
    setOut(null); setStale(false); setStep("read");
    const top = box.current?.getBoundingClientRect().top ?? 0; // on a phone the answer would appear below the screen
    if (top > innerHeight - 220) box.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    let what = test ? `${test.name}, ${test.label.toLowerCase()}` : "Your file", change: Change | undefined, sha256 = "", publicData = "", kind = -1, bytes = 0, same = async () => false;
    try {
      const input = test ? await loadTest(test.id) : { publicInput: await open(files.publicInput, "public data", 4096), proof: await open(files.proof, "proof", verifier.maxProofBytes) };
      if (!test) what = kindOf(input.publicInput) ? `${kindOf(input.publicInput)!.name}, your file` : "Your file";
      let { proof } = input;
      if (old) {
        const r = old.receipt, exact = await rebuild(proof, r.proof, r.changed); if (kindOf(input.publicInput) && kindOf(input.publicInput)!.kind !== r.kind) throw new CouldNotCheck("The public data belongs to another type of proof than the receipt.");
        if (!exact) throw new CouldNotCheck(r.changed === null ? "This is not the proof from the receipt. Its SHA-256 is another one." : "No changed bit in that byte gives the proof from the receipt. Choose the original, unchanged proof file."); ({ proof, change } = exact);
      }
      if (broken) {
        if (!proof.length) throw new CouldNotCheck("The proof file is empty.");
        const at = position.trim() === "" ? Math.floor(Math.random() * proof.length) : Number(position);
        if (!Number.isInteger(at) || at < 0 || at >= proof.length) throw new CouldNotCheck(`Choose a byte from 0 to ${num(proof.length - 1)}.`);
        ({ proof, ...change } = breakBit(proof, at));
      }
      bytes = proof.length;
      [sha256, publicData] = await Promise.all([print(proof), print(input.publicInput)]); kind = kindOf(input.publicInput)?.kind ?? -1;
      // Right before a receipt is signed: are these still the bytes that were checked? Own files are read again from the disk.
      const checked = proof, first = sha256, data = publicData, mended = change, pair = files; same = async () => { if (await print(checked) !== first) return false; if (test) return true; try { const [p, d] = [new Uint8Array(await pair.proof!.arrayBuffer()), new Uint8Array(await pair.publicInput!.arrayBuffer())]; if (mended) p[mended.at] = mended.to; return await print(p) === first && await print(d) === data; } catch { return false; } };
      const result = await checker.current.check({ publicInput: input.publicInput, proof }, (s) => { if (live()) setStep(s); });
      if (live()) { setOut({ result, change, what, sha256, publicData, kind, bytes, same }); }
    } catch (e) {
      if (live()) setOut({ error: e instanceof CouldNotCheck ? e.message : "Something went wrong on this page.", change, what, sha256, publicData, kind, bytes, same });
    } finally { if (live()) setStep(null); }
  };
  // "Run this check again" on a receipt leads here. The receipt itself is read from Solana, never from the link.
  useEffect(() => {
    const signature = new URLSearchParams(location.search).get("again"); if (!isTx(signature)) return; const mine = ++run.current, live = () => run.current === mine;
    (async () => {
      const found = await call<Found>(`/api/receipts/tx?signature=${signature}`); if (!live()) return; if (found.state !== "receipt") return setLost("This transaction is not a receipt.");
      const row = found.row, r = row.receipt, test = TESTS.find((t) => t.id.startsWith(TYPES[r.kind]))!, hit = await loadTest(test.id).then((i) => rebuild(i.proof, r.proof, r.changed)).catch(() => null); if (!live()) return;
      setAgain(row); setSource(hit ? test.id : "own"); if (hit) start(false, row, test.id);
    })().catch((e) => live() && setLost(words(e)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = () => { setAgain(null); setLost(""); history.replaceState(null, "", "/check"); };
  const pick = (key: "proof" | "publicInput") => (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; reset(); setFiles((f) => ({ ...f, [key]: file })); };

  useShine(step ? "busy" : out?.result?.verdict === "VALID" ? "closed" : out ? "crack" : "open");
  const receipt = out?.result && fromCheck({ verdict: out.result.verdict, kind: out.kind, sha256: out.sha256, changed: out.change?.at ?? null }, verifier.commit), claim = again?.receipt;
  return <div className="check">
    {lost && <p className="bad" role="alert">The receipt could not be read. {lost}</p>}
    {claim && <section className="card again" aria-label="The receipt you check again"><h2>Checking a receipt again</h2>
      <p>Its signer claims: <b>{claim.verdict}</b>{claim.changed !== null && `, with 1 bit changed in byte ${claim.changed}`}. SHA-256 of the proof <code>{claim.proof.slice(0, 16)}…</code></p>
      {source === "own" && <p>We do not have this proof. Choose {claim.changed === null ? "its two files" : "the original proof file and its public data file"} below. The page compares the SHA-256 for you.</p>}
      {claim.verifier !== verifier.commit && <p className="warn">The receipt names another version of the verifier. This page uses commit {verifier.commit.slice(0, 12)}.</p>}
      {out?.result && (out.result.verdict === "VALID" || out.result.verdict === "INVALID") && (receipt?.proof === claim.proof ? <p className={receipt.verdict === claim.verdict ? "warn same" : "bad"} role="status">Your check says <b>{receipt.verdict}</b>. {receipt.verdict === claim.verdict ? "That is what the receipt says." : "The receipt says something else. It may be wrong, or it was made with other public data."}</p> : null)}
      <button type="button" className="btn small" onClick={leave}>Stop comparing</button></section>}
    <fieldset className="pick"><legend>Choose a proof</legend>
      {TESTS.map((t) => <label key={t.id}><input type="radio" name="proof" checked={source === t.id} onChange={() => { reset(); leave(); setSource(t.id); }} /><span><b>{t.name}</b><span>{t.label}</span><small>{t.note}</small></span></label>)}
      <label><input type="radio" name="proof" checked={source === "own"} onChange={() => { reset(); setSource("own"); }} /><span><b>Your own files</b><span>Proof and public data</span><small>They stay on your device</small></span></label>
    </fieldset>
    {source === "own" && <div className="files card">
      <label>Proof file<input type="file" onChange={pick("proof")} /></label>
      <label>Public data file<input type="file" onChange={pick("publicInput")} /></label>
      <p className="note">Raw bytes, up to 256 KB. Never open a file with a seed phrase, a spending key or a viewing key.</p>
    </div>}
    <div className="act">
      <button className="btn main" onClick={() => start(false, again)} disabled={!!step}>Check proof</button>
      <div className="breaker" id="break">
        <button className="btn" onClick={() => start(true)} disabled={!!step}>Change one bit and check</button>
        <label>Byte<input inputMode="numeric" placeholder="random" value={position} maxLength={7} onChange={(e) => setPosition(e.target.value.replace(/\D/g, ""))} /></label>
      </div>
    </div>
    <section ref={box} className="result card" data-state={step ? "busy" : out?.result?.verdict ?? (out ? "error" : "idle")} aria-label="Result">
      {step && <BorderBeam />}
      <div className="result-art"><Flower look={!step && out?.result?.verdict === "VALID" ? "valid" : !step && out?.result?.verdict === "INVALID" ? "invalid" : "open"} /></div>
      <div className="result-text">
      <div role="status">
        {step ? <><h2>{SAY[step]}…</h2><p>This runs on your device.</p></>
          : stale ? <><h2>Check it again</h2><p>The proof changed after the check, so there is no receipt. Run a new check first.</p></>
          : !out ? <><h2>No check yet</h2><p>Check a proof, then break it. The verifier has to reject the broken one.</p></>
          : out.result ? <><h2 className="verdict">{TITLE[out.result.verdict]}</h2><p>{out.result.reason ?? (out.result.verdict === "VALID" ? "The proof fits its public data." : out.change ? "One bit was changed, and the verifier rejected the proof." : "The verifier rejected this proof. It may be damaged, belong to other data or come from another version.")}</p></>
          : <><h2>Could not check</h2><p>{out.error} This is not a result.</p></>}
      </div>
      {step && <button className="btn" onClick={reset}>Stop</button>}
      {out && <dl className="facts">
        <div><dt>Proof</dt><dd>{out.what}{out.bytes ? `, ${num(out.bytes)} bytes` : ""}</dd></div>
        {out.change && <div><dt>Changed bit</dt><dd>In byte {num(out.change.at)}, from <code>{hex(out.change.from)}</code> to <code>{hex(out.change.to)}</code></dd></div>}
        {out.result?.ms != null && <div><dt>Time for the check</dt><dd>{time(out.result.ms)}</dd></div>}
        {out.sha256 && <div><dt>SHA-256 of {out.result?.ms != null ? "the checked proof" : "the proof file"}</dt><dd><code>{out.sha256}</code></dd></div>}
        <div><dt>Verifier</dt><dd>{verifier.crate}, commit <code>{verifier.commit.slice(0, 12)}</code></dd></div>
      </dl>}
      </div>
    </section>
    {receipt && !step && <ReceiptBox key={out!.sha256 + out!.result!.ms} receipt={receipt} same={out!.same} stale={() => { reset(); setStale(true); }} />}
  </div>;
}
