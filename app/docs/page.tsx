import type { Metadata } from "next";
import { INTENTS_DOCS, JUPITER_DOCS } from "@/lib/sources.ts";
import { Features } from "@/ui/Features.tsx";
import { VerifierFacts } from "@/ui/parts.tsx";
import { Nu9 } from "@/ui/Nu9.tsx";
export const metadata: Metadata = { title: "Docs" };
const sources = [
  ["Hinoki source code", "https://github.com/zakura-core/common/tree/18b3a519bfa398097485f03e39470a23138e93bd/crates/hinoki"],
  ["Post-quantum Zcash design book", "https://zcash.github.io/pqzcash/"],
  ["ZIP 316, unified addresses", "https://zips.z.cash/zip-0316"],
  ["Zakura, the privacy problem of swaps", "https://zakura.com/engineering/quantum-unlinkability/"],
  ["ZecBlock, pool numbers", "https://zecblock.com/docs.md"],
  ["Zcash Improvement Proposals", "https://zips.z.cash/"],
];
export const revalidate = 3600;
export default function Docs() {
  return <div className="page prose"><h1>Docs</h1>
    <h2>What runs where</h2><Features />
    <h2>Limits of the checks</h2>
    <ul>
      <li>Hinoki is new, experimental software. Its authors say a complete security analysis is still needed.</li>
      <li>The proof format can still change. This site checks proofs for one pinned version only.</li>
      <li>A valid result means that the proof fits its public data. It says nothing about the Zcash chain, or whether money was already spent.</li>
      <li>A crash or a time limit means that the proof could not be checked.</li>
    </ul>
    <h2>Swap and Bridge</h2>
    <ul>
      <li>The route is the 1Click service of <a href={INTENTS_DOCS} target="_blank" rel="noreferrer">NEAR Intents</a>. This site takes no fee and never holds coins. The route&apos;s own fees, the payout fee and the price difference are all inside the amount you see.</li>
      <li>You always give a refund address. If the swap fails, the coins go back there, minus the refund fee shown before you pay.</li>
      <li>Send the exact amount before the time runs out. If less arrives, the swap waits and is refunded after the deadline. A deposit after the deadline can be lost.</li>
      <li>A swap usually takes a few minutes. You can open it again at any time with its deposit address.</li>
      <li>Besides Solana, you can pay and receive on Bitcoin, Ethereum, Base, Arbitrum, BNB Chain, Litecoin and Dogecoin. There you send from your own wallet or exchange. Send only the coin and network that the page shows, anything else is lost.</li>
      <li>Zcash addresses that work: t1, t3, and u1 with an Orchard part. Addresses that start with zs do not, because that pool takes no new funds.</li>
      <li>ZEC on Solana is a token of NEAR&apos;s Omni Bridge. The <a href="/bridge">Bridge</a> asks the bridge&apos;s own contract about it before it offers a swap, and closes if the answer changes.</li>
      <li>If something goes wrong, save the swap record. It holds the signed quote, which the support of NEAR Intents needs.</li>
    </ul>
    <h2>Trade</h2>
    <ul>
      <li>Trades run through <a href={JUPITER_DOCS} target="_blank" rel="noreferrer">Jupiter</a>, with ZEC on Solana, a token from NEAR&apos;s Omni Bridge. Its value depends on that bridge.</li>
      <li>Jupiter takes 0.1% or what the order shows. This site takes nothing.</li>
      <li><a href="/coins">ZEC coins</a> lists coins that others made. We test none of them, and most lose their value. We read the rules of each token on Solana, show a transfer fee or a right to freeze, and leave out coins whose maker can take or stop the coins of holders.</li>
      <li>On the page of a coin, your browser asks <a href="https://www.geckoterminal.com" target="_blank" rel="noreferrer">GeckoTerminal</a> for the chart and the trades, so GeckoTerminal sees your IP address. We never send it your wallet.</li>
      <li>The prices of the futures market on <a href="/network">Network</a> are only for reading. We do not offer futures.</li>
      <li>Before your wallet opens, our server runs the order on Solana without sending it. It stops an order that pays more, gets less than shown, or gives anyone rights over your account.</li>
      <li>The quantum meter shows how much ZEC sits in each pool. It says nothing about when a quantum computer will exist.</li>
    </ul>
    <h2>Launch</h2>
    <ul>
      <li>Coins launch on <a href="https://pump.fun" target="_blank" rel="noreferrer">pump.fun</a>, paired with ZEC on Solana or with SOL. You sign in your own wallet. This site takes no fee and never holds coins or keys.</li>
      <li>With a ZEC pair, the creator fees of every trade are paid in ZEC on Solana. The Bridge turns them into native ZEC. You sign the claim and the bridge.</li>
      <li>With holder rewards, every creator fee goes to the people who hold the coin. pump.fun pays them out, this site does not. It is set at launch and can never be changed.</li>
      <li>Picture, name and links are stored on public IPFS and cannot be taken back. A launch cannot be undone, and most new coins lose their value.</li>
    </ul>
    <h2 id="otc">OTC</h2>
    <ul>
      <li>OTC runs on Solana devnet, with test coins only. The coins wait in the <a href="https://github.com/solana-foundation/dvp" target="_blank" rel="noreferrer">trade program of the Solana Foundation</a>. This site never holds them.</li>
      <li>One transaction pays both sides, or nothing happens. An offer is for one wallet, has an end time, and can be taken back by its maker at any time.</li>
      <li>The link holds a throwaway key after the #. It can settle or cancel this one offer, and nothing else. Your browser does not send that part to us.</li>
      <li>Anyone can write an offer. The site reads it from the chain, checks every field and shows the token addresses. Compare them with what you agreed.</li>
    </ul>
    <h3>Native ZEC: what is missing</h3>
    <ul>
      <li>A proof that a Zcash payment of this amount reached this address, short enough for one Solana transaction.</li>
      <li>A Solana program that can check it. No such verifier for Orchard or Hinoki proofs runs there today.</li>
      <li>A way for Solana to know the real Zcash chain, so that a payment on a false or replaced block does not count.</li>
      <li>A rule that ties one payment to one offer, a waiting time for enough blocks, and a refund if the payment comes too late.</li>
    </ul>
    <p>Until then, use the Swap for native ZEC.</p>
    <h2>What leaves your device</h2>
    <ul>
      <li>Prices are asked with stand-in addresses. Your own address is sent only after the Privacy Guard, when you ask for the real quote.</li>
      <li>Earlier swaps are kept only in this browser. Used Zcash addresses are kept as salted hashes. You can clear both.</li>
      <li>&quot;Check an address&quot; and &quot;Check a proof&quot; send nothing.</li>
    </ul>
    <h2 id="receipts">Receipts</h2>
    <ul>
      <li>After a check you can leave a receipt: one line of text in a Solana memo, signed by your wallet. Today this runs on devnet, a test network.</li>
      <li>This receipt records a check made in a browser. Solana did not verify the proof.</li>
      <li>The line is <code>hinoki-receipt v1 | proof type | SHA-256 of the checked proof | valid or rejected | verifier commit | browser check</code>. If one bit was changed for a test, the line ends with <code>| 1 bit changed, byte 21000</code>. Bytes are counted from 0.</li>
      <li>It does not name the public data. So a rejected proof can also mean that somebody used other public data.</li>
      <li>Anyone can write such a line by hand, also a wrong one. A receipt is a claim of its signer. Run the check again to see for yourself.</li>
      <li>Your wallet address and the receipt are public, and nobody can delete them. The proof itself is not uploaded. We add no fee.</li>
    </ul>
    <h2>Version</h2><VerifierFacts />
    <Nu9 />
    <h2>Sources and credit</h2>
    <p>Hinoki and its verifier are the work of their authors at Zakura and in the Zcash community. We only add a thin browser connection to their code.</p>
    <ul>{sources.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{name}</a></li>)}</ul>
  </div>;
}
