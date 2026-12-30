"use client";
import { useEffect, useRef, useState } from "react";
import { breakByte, Checker, CouldNotCheck, kindOf, loadTest, time, type Result, type Step } from "@/lib/checker.ts";
import { useShine } from "@/lib/light.ts";
import { verifier } from "@/lib/verifier.ts";
import { BorderBeam } from "@/ui/parts/magicui/border-beam.tsx";
import { ReceiptBox } from "@/ui/Receipt.tsx";
import { Flower } from "@/ui/Flower.tsx";

const TESTS = [
  { id: "key-switch-vector0", name: "Key switch", label: "Official test proof", note: "55 kB, quick" },
  { id: "payment-2x2", name: "Payment", label: "Test proof made by us", note: "68 kB, takes longer" },
] as const;
type Source = (typeof TESTS)[number]["id"] | "own";
type Change = { at: number; from: number; to: number };
type Outcome = { change?: Change; what: string; sha256: string; publicData: string; kind: number; bytes: number } & ({ result: Result; error?: undefined } | { error: string; result?: undefined });
const SAY: Record<Step | "read", string> = { read: "Reading the proof", download: "Loading the verifier", key: "Preparing the verifying key", verify: "Checking the proof" };
const TITLE = { VALID: "Valid", INVALID: "Invalid", UNSUPPORTED: "Unsupported" };
const print = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map(hex).join("");
const hex = (n: number) => n.toString(16).padStart(2, "0"), num = (n: number) => n.toLocaleString("en-US");

async function open(file: File | undefined, what: string, most: number) {
  if (!file) throw new CouldNotCheck(`Choose the ${what} file first.`);
  if (file.size > most) throw new CouldNotCheck(`The ${what} file is too large.`); // before a byte is read
  try { return new Uint8Array(await file.arrayBuffer()); } catch { throw new CouldNotCheck(`The ${what} file could not be read.`); }
}

export function Check() {
  const [source, setSource] = useState<Source>(TESTS[0].id), [files, setFiles] = useState<{ proof?: File; publicInput?: File }>({});
  const [step, setStep] = useState<Step | "read" | null>(null), [out, setOut] = useState<Outcome | null>(null), [position, setPosition] = useState("");
  const checker = useRef<Checker>(undefined), run = useRef(0), box = useRef<HTMLElement>(null);
  useEffect(() => () => { run.current++; checker.current?.stop(); }, []);
  const reset = () => { run.current++; checker.current?.stop(); setStep(null); setOut(null); };

  const start = async (broken: boolean) => {
    const mine = ++run.current, live = () => run.current === mine, test = TESTS.find((t) => t.id === source);
    checker.current ??= new Checker();
    setOut(null); setStep("read");
    const top = box.current?.getBoundingClientRect().top ?? 0; // on a phone the answer would appear below the screen
    if (top > innerHeight - 220) box.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    let what = test ? `${test.name}, ${test.label.toLowerCase()}` : "Your file", change: Change | undefined, sha256 = "", publicData = "", kind = -1, bytes = 0;
    try {
      const input = test ? await loadTest(test.id) : { publicInput: await open(files.publicInput, "public data", 4096), proof: await open(files.proof, "proof", verifier.maxProofBytes) };
      if (!test) what = kindOf(input.publicInput) ? `${kindOf(input.publicInput)!.name}, your file` : "Your file";
      let { proof } = input;
      if (broken) {
        if (!proof.length) throw new CouldNotCheck("The proof file is empty.");
        const at = position.trim() === "" ? Math.floor(Math.random() * proof.length) : Number(position);
        if (!Number.isInteger(at) || at < 0 || at >= proof.length) throw new CouldNotCheck(`Choose a byte from 0 to ${num(proof.length - 1)}.`);
        ({ proof, ...change } = breakByte(proof, at));
      }
      bytes = proof.length;
      [sha256, publicData] = await Promise.all([print(proof), print(input.publicInput)]); kind = kindOf(input.publicInput)?.kind ?? -1;
      const result = await checker.current.check({ publicInput: input.publicInput, proof }, (s) => { if (live()) setStep(s); });
      if (live()) { setOut({ result, change, what, sha256, publicData, kind, bytes }); }
    } catch (e) {
      if (live()) setOut({ error: e instanceof CouldNotCheck ? e.message : "Something went wrong on this page.", change, what, sha256, publicData, kind, bytes });
    } finally { if (live()) setStep(null); }
  };
  const pick = (key: "proof" | "publicInput") => (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; reset(); setFiles((f) => ({ ...f, [key]: file })); };

  useShine(step ? "busy" : out?.result?.verdict === "VALID" ? "closed" : out ? "crack" : "open");
  return <div className="check">
    <fieldset className="pick"><legend>Choose a proof</legend>
      {TESTS.map((t) => <label key={t.id}><input type="radio" name="proof" checked={source === t.id} onChange={() => { reset(); setSource(t.id); }} /><span><b>{t.name}</b><span>{t.label}</span><small>{t.note}</small></span></label>)}
      <label><input type="radio" name="proof" checked={source === "own"} onChange={() => { reset(); setSource("own"); }} /><span><b>Your own files</b><span>Proof and public data</span><small>They stay on your device</small></span></label>
    </fieldset>
    {source === "own" && <div className="files card">
      <label>Proof file<input type="file" onChange={pick("proof")} /></label>
      <label>Public data file<input type="file" onChange={pick("publicInput")} /></label>
      <p className="note">Raw bytes, up to 256 KB. Never open a file with a seed phrase, a spending key or a viewing key.</p>
    </div>}
    <div className="act">
      <button className="btn main" onClick={() => start(false)} disabled={!!step}>Check proof</button>
      <div className="breaker" id="break">
        <button className="btn" onClick={() => start(true)} disabled={!!step}>Change one byte and check</button>
        <label>Byte<input inputMode="numeric" placeholder="random" value={position} maxLength={7} onChange={(e) => setPosition(e.target.value.replace(/\D/g, ""))} /></label>
      </div>
    </div>
    <section ref={box} className="result card" data-state={step ? "busy" : out?.result?.verdict ?? (out ? "error" : "idle")} aria-label="Result">
      {step && <BorderBeam />}
      <div className="result-art"><Flower look={!step && out?.result?.verdict === "VALID" ? "valid" : !step && out?.result?.verdict === "INVALID" ? "invalid" : "open"} /></div>
      <div className="result-text">
      <div role="status">
        {step ? <><h2>{SAY[step]}…</h2><p>This runs on your device.</p></>
          : !out ? <><h2>No check yet</h2><p>Check a proof, then break it. The verifier has to reject the broken one.</p></>
          : out.result ? <><h2 className="verdict">{TITLE[out.result.verdict]}</h2><p>{out.result.reason ?? (out.result.verdict === "VALID" ? "The proof fits its public data." : out.change ? "One byte was changed, and the verifier rejected the proof." : "The verifier rejected this proof. It may be damaged, belong to other data or come from another version.")}</p></>
          : <><h2>Could not check</h2><p>{out.error} This is not a result.</p></>}
      </div>
      {step && <button className="btn" onClick={reset}>Stop</button>}
      {out && <dl className="facts">
        <div><dt>Proof</dt><dd>{out.what}{out.bytes ? `, ${num(out.bytes)} bytes` : ""}</dd></div>
        {out.change && <div><dt>Changed byte</dt><dd>Number {num(out.change.at)}, from <code>{hex(out.change.from)}</code> to <code>{hex(out.change.to)}</code></dd></div>}
        {out.result?.ms != null && <div><dt>Time for the check</dt><dd>{time(out.result.ms)}</dd></div>}
        {out.sha256 && <div><dt>SHA-256 of {out.result?.ms != null ? "the checked proof" : "the proof file"}</dt><dd><code>{out.sha256}</code></dd></div>}
        <div><dt>Verifier</dt><dd>{verifier.crate}, commit <code>{verifier.commit.slice(0, 12)}</code></dd></div>
      </dl>}
      </div>
    </section>
    {out?.result && out.result.verdict !== "UNSUPPORTED" && <ReceiptBox key={out.sha256 + out.result.ms} receipt={{ verdict: out.result.verdict, kind: out.kind, proof: out.sha256, publicData: out.publicData, verifier: verifier.sha256 }} />}
  </div>;
}
