// The page's side of a check: picks the proof type, talks to the worker, enforces the time limit.
// Every VALID and INVALID below is the answer of the original verifier. Everything else is "could not check".
import { verifier } from "./verifier.ts";

export type Verdict = "VALID" | "INVALID" | "UNSUPPORTED";
export type Step = "download" | "key" | "verify";
export type Input = { publicInput: Uint8Array; proof: Uint8Array };
export type Result = { verdict: Verdict; ms: number | null; reason?: string };
export class CouldNotCheck extends Error {}
export const LIMIT_MS = 60_000;

/** The size of the public data tells the proof type. */
export const KINDS = [
  { kind: 0, name: "Key switch", publicBytes: 96 },
  { kind: 1, name: "Payment, 2 inputs and 2 outputs", publicBytes: 202 },
] as const;
export const kindOf = (publicInput: Uint8Array) => KINDS.find((k) => k.publicBytes === publicInput.length);

/** The verifier's return codes. An unknown code is never a result. */
export function read(code: unknown, ms: number): Result {
  if (code === 1) return { verdict: "VALID", ms };
  if (code === 0) return { verdict: "INVALID", ms };
  if (code === -3) return { verdict: "UNSUPPORTED", ms: null, reason: "This verifier does not know this type of proof." };
  if (code === -2) throw new CouldNotCheck("The public data is damaged or has the wrong format.");
  if (code === -5) throw new CouldNotCheck("The proof file is too large.");
  throw new CouldNotCheck("The verifier could not start.");
}

export const sha256 = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((n) => n.toString(16).padStart(2, "0")).join("");
export type Change = { at: number; from: number; to: number };
/** A copy of the proof with exactly one bit changed, in the byte `at`. */
export function breakBit(proof: Uint8Array, at: number, bit = crypto.getRandomValues(new Uint8Array(1))[0] & 7): { proof: Uint8Array } & Change {
  if (!Number.isInteger(at) || at < 0 || at >= proof.length || !Number.isInteger(bit) || bit < 0 || bit > 7) throw new RangeError("No such bit");
  const changed = proof.slice(), from = proof[at], to = from ^ (1 << bit); changed[at] = to; return { proof: changed, at, from, to };
}
/** The exact bytes that a receipt names, or null. A receipt tells the changed byte but not the bit, so all eight are tried against its SHA-256. */
export async function rebuild(proof: Uint8Array, want: string, at: number | null): Promise<{ proof: Uint8Array; change?: Change } | null> {
  if (at === null) return (await sha256(proof)) === want ? { proof } : null;
  if (at < proof.length) for (let bit = 0; bit < 8; bit++) { const { proof: p, ...change } = breakBit(proof, at, bit); if ((await sha256(p)) === want) return { proof: p, change }; }
  return null;
}

export const time = (ms: number) => ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(2)} s`;
export async function loadTest(id: string): Promise<Input> {
  const get = async (end: string) => { const r = await fetch(`/verifier/${id}.${end}`).catch(() => null); if (!r?.ok) throw new CouldNotCheck("The test proof could not be downloaded."); return new Uint8Array(await r.arrayBuffer()); };
  const [publicInput, proof] = await Promise.all([get("public"), get("proof")]); return { publicInput, proof };
}

type Reply = { id: number; ok: boolean; error?: string; code?: number; ms?: number };
export class Checker {
  private worker?: Worker; private kind?: number; private next = 0;
  private waiting?: { id: number; done: (r: Reply) => void; fail: (e: Error) => void };

  /** Stops whatever runs. The next check starts with a fresh worker. */
  stop(why = "Stopped.") {
    this.worker?.terminate(); this.worker = undefined; this.kind = undefined;
    const w = this.waiting; this.waiting = undefined; w?.fail(new CouldNotCheck(why));
  }

  private ask(action: string, message: object, limit: number) {
    const id = this.next++, worker = this.worker!;
    return new Promise<Reply>((resolve, reject) => {
      const timer = setTimeout(() => this.stop("The check took too long and was stopped."), limit);
      this.waiting = { id, done: (r) => { clearTimeout(timer); resolve(r); }, fail: (e) => { clearTimeout(timer); reject(e); } };
      worker.postMessage({ id, action, ...message });
    });
  }

  private start() {
    const worker = this.worker = new Worker("/verifier/worker.js");
    worker.onerror = (e) => { e.preventDefault(); if (this.worker === worker) this.stop("The verifier could not run in this browser."); };
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      const w = this.waiting; if (this.worker !== worker || !w || w.id !== data.id) return;
      if (!data.ok) return this.stop(data.error ?? "The verifier crashed."); // after an error its memory cannot be trusted
      this.waiting = undefined; w.done(data);
    };
  }

  async check({ publicInput, proof }: Input, onStep: (s: Step) => void = () => {}, limit = LIMIT_MS): Promise<Result> {
    if (this.waiting) this.stop();
    const type = kindOf(publicInput);
    if (!type) return { verdict: "UNSUPPORTED", ms: null, reason: "The public data does not belong to a proof type this verifier knows." };
    if (!proof.length) throw new CouldNotCheck("The proof file is empty.");
    if (proof.length > verifier.maxProofBytes) throw new CouldNotCheck("The proof file is too large.");
    if (this.kind !== type.kind) { // one worker per type, so that the memory of the last one is given back
      this.stop(); this.start(); onStep("download");
      await this.ask("init", { url: verifier.file, sha256: verifier.sha256 }, limit);
      onStep("key");
      const key = await this.ask("key", { kind: type.kind }, limit);
      if (key.code !== 1) { this.stop(); throw new CouldNotCheck("The verifier could not start."); }
      this.kind = type.kind;
    }
    onStep("verify");
    const r = await this.ask("verify", { kind: type.kind, publicInput, proof }, limit);
    return read(r.code, r.ms ?? 0);
  }
}
