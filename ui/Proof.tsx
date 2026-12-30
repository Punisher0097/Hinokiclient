"use client";
// A real check in one press: the official test proof, the original verifier, this browser.
import { useEffect, useRef, useState } from "react";
import { breakBit, Checker, CouldNotCheck, loadTest, time, type Result } from "@/lib/checker.ts";
import { useShine } from "@/lib/light.ts";
import { Flower } from "@/ui/Flower.tsx";

/** On a phone the flower is often scrolled away when a button is pressed. Bring it back, but keep the line with the result on the screen. */
function showFlower(hero: HTMLElement | null) {
  const top = hero?.querySelector(".hero-art")?.getBoundingClientRect(), line = hero?.querySelector(".live")?.getBoundingClientRect(); if (!top || !line) return;
  const by = Math.max(top.top - 12, line.bottom + 90 - innerHeight); // 90: a second line of text and the browser's own bar
  if (by < 0) scrollBy({ top: by, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth" });
}

type Out = { result: Result; at?: number } | { error: string };
export function Proof({ title, children }: { title: string; children?: React.ReactNode }) {
  const [busy, setBusy] = useState(false), [out, setOut] = useState<Out | null>(null), checker = useRef<Checker>(undefined), run = useRef(0), hero = useRef<HTMLElement>(null);
  useEffect(() => () => { run.current++; checker.current?.stop(); }, []);
  const go = async (broken: boolean) => {
    const mine = ++run.current, live = () => run.current === mine; checker.current ??= new Checker(); setBusy(true); showFlower(hero.current);
    try {
      const input = await loadTest("key-switch-vector0"), c = broken ? breakBit(input.proof, Math.floor(Math.random() * input.proof.length)) : null;
      const result = await checker.current.check(c ? { ...input, proof: c.proof } : input);
      if (live()) { setOut({ result, at: c?.at }); }
    } catch (e) { if (live()) setOut({ error: e instanceof CouldNotCheck ? e.message : "Something went wrong on this page." }); }
    finally { if (live()) setBusy(false); }
  };
  const verdict = !busy && out && "result" in out ? out.result.verdict : null;
  useShine(busy ? "busy" : verdict === "VALID" ? "closed" : verdict === "INVALID" || (out && "error" in out) ? "crack" : "open");
  return <section className="proof card" ref={hero}>
    <div className="hero-art"><Flower look={verdict === "VALID" ? "valid" : verdict === "INVALID" ? "invalid" : "open"} /></div>
    <div className="proof-text">
      <h2>{title}</h2>{children}
      <div className="row"><button className="btn main" onClick={() => go(false)} disabled={busy}>Check a proof</button><button className="btn" onClick={() => go(true)} disabled={busy}>Break it</button></div>
      <p className="live" role="status" data-verdict={verdict ?? undefined}>
        {busy ? "Checking on your device…" : !out ? "Official test proof. It is not a real user payment."
          : "error" in out ? <><b>Could not check.</b> {out.error}</>
          : out.at === undefined ? <><b>Valid.</b> Official test proof, checked in {time(out.result.ms!)}.</>
          : <><b>Rejected.</b> We changed one bit, in byte {out.at.toLocaleString("en-US")}. The verifier rejected the proof.</>}
      </p>
    </div>
  </section>;
}
