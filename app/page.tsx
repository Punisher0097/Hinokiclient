import { features } from "@/lib/features.ts";
import { changes } from "@/lib/changes.ts";
import { road } from "@/nu9.config.ts";
import { site } from "@/site.config.ts";
import { Pins } from "@/ui/Pins.tsx";
import { Proof } from "@/ui/Proof.tsx";
import { Quantum } from "@/ui/Quantum.tsx";
import { Scroll } from "@/ui/Scroll.tsx";
import { Tools, type Tool } from "@/ui/Tools.tsx";
import { Panes, Valley, Words } from "@/ui/Valley.tsx";
export const revalidate = 60;
const tools: Tool[] = [
  { href: "/check", name: "Check", text: "Read a Zcash address and see what it gives away, or open a proof file. Nothing is sent anywhere.", go: "Open Check", stage: features.check, sign: "check" },
  { href: "/swap", name: "Swap", text: "Bitcoin, Ethereum, Solana and more to native ZEC, straight to your own wallet. And back.", go: "Open Swap", stage: features.swap, sign: "swap" },
  { href: "/trade", name: "Trade", text: "ZEC on Solana, at the best route Jupiter finds. With a live chart.", go: "Open Trade", stage: features.trade, sign: "trade" },
  { href: "/launch", name: "Launch", text: "Your own coin on pump.fun, paired with ZEC. You sign with your wallet.", go: "Launch a coin", stage: features.launch, sign: "launch" },
];
export default function Home() {
  const notes = changes().flatMap((c) => c.points.map((p) => ({ ...p, date: c.date }))).slice(0, 5);
  return <>
    <section className="walk" data-scene="pin"><div className="hero"><Valley /><Panes />
      <Pins notes={notes} road={road} />
      <div className="hero-text"><h1><Words text={site.headline} strong={site.strong} /></h1><p className="sub">{site.subline}</p>
        <div className="row"><a className="btn main" href="/check">Check a proof</a><a className="btn" href="/how">How Hinoki works</a></div></div>
      <div className="now"><h2>The way to quantum-safe proofs</h2><Quantum /></div></div></section>
    <section className="night" data-scene="enter"><div className="night-sky"><img src="/art/night.webp" srcSet="/art/night-s.webp 1200w, /art/night.webp 1920w" sizes="(max-width: 860px) 240vw, 100vw" width="1920" height="823" alt="" loading="lazy" /></div>
      <Proof title="Check the proofs yourself"><p>Press the button and the original Hinoki verifier runs on your device. Then change one bit and watch it fail. <a href="/check">Open your own proof</a> or <a href="/byte">pick your byte</a>. <a href="/nu9#why">Why payments need proofs</a></p></Proof></section>
    <section className="walk do-walk" data-scene="pin"><div className="do"><div className="do-top"><img className="do-cloud" src="/art/cloud-a.webp" width="800" height="314" alt="" loading="lazy" /><h2 data-words><Words text="And tools for your ZEC" /></h2><img className="tree" src="/art/tree.webp" width="820" height="1058" alt="" loading="lazy" /></div><Tools items={tools} /></div></section>
    <Scroll />
  </>;
}
