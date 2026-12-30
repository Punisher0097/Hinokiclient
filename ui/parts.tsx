// Building blocks. Colours and type come from CSS variables.
import { verifier } from "@/lib/verifier.ts";
import SpotlightCard from "@/ui/parts/reactbits/SpotlightCard.tsx";
import { site } from "@/site.config.ts";
import { Flower, type Look } from "@/ui/Flower.tsx";

export function Steps() {
  return <ol className="steps">{site.steps.map((s, i) => <li key={s.title}><SpotlightCard className="step"><span className="n">{i + 1}</span><h2>{s.title}</h2><p>{s.text}</p></SpotlightCard></li>)}</ol>;
}
export function Faq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return <div className="faq">{items.map((f, i) => <details key={f.q} name="faq" open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>;
}
export const Empty = ({ title, text }: { title: string; text: string }) => <div className="empty"><h2>{title}</h2><p>{text}</p></div>;

export function VerifierFacts() {
  return <dl className="facts card">
    <div><dt>Verifier</dt><dd>{verifier.crate}</dd></div>
    <div><dt>Source commit</dt><dd><a href={verifier.source} target="_blank" rel="noreferrer"><code>{verifier.commit}</code></a></dd></div>
    <div><dt>File SHA-256</dt><dd><code>{verifier.sha256}</code></dd></div>
    <div><dt>License</dt><dd>{verifier.license}</dd></div>
  </dl>;
}

/** The mechanic in three pictures, the same flower as the live one. */
const PICTURES: { look: Look; title: string; text: string }[] = [
  { look: "open", title: "Not checked", text: "The flower waits. Nobody has checked this proof here yet." },
  { look: "valid", title: "Valid", text: "The verifier accepts the proof. A green ring closes." },
  { look: "invalid", title: "Rejected", text: "The verifier rejects the proof. The glass breaks." },
];
export const Mechanic = () => <figure className="mechanic"><ul>{PICTURES.map((p) => <li key={p.look} data-look={p.look}><Flower look={p.look} still /><h2>{p.title}</h2><p>{p.text}</p></li>)}</ul><figcaption className="note">Illustration. The verifier gives only its answer, so the flower shows no steps in between.</figcaption></figure>;

/** Only numbers we measured ourselves. The report with all details is FEASIBILITY.md. */
const NUMBERS = [["Size of the official test proof", "55,350 bytes"], ["Time to check it, our test computer", "0.27 s"], ["Changed proofs rejected, same test", "32 of 32"]];
export const Numbers = () => <div className="stats"><dl>{NUMBERS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="note">Measured by us in Chromium in December 2026. Your device will differ.</p></div>;
