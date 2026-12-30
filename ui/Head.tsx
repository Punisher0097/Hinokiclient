import type { Stage } from "@/site.config.ts";
const MEANS: Record<Stage, string> = { LIVE: "Runs on the real networks", DEVNET: "Runs on Solana devnet, a test network without real money", TESTNET: "Runs on the Zcash testnet, without real money", "NOT AVAILABLE YET": "This part is not running yet" };
export const Label = ({ stage }: { stage: Stage }) => <span className="stage" data-stage={stage} title={MEANS[stage]}>{stage}</span>;
/** The top of every page: what it is, and whether it is real today. */
export const Head = ({ title, stage, children }: { title: string; stage?: Stage; children?: React.ReactNode }) => <header className="head"><h1>{title}{stage && <> <Label stage={stage} /></>}</h1>{children && <p className="intro">{children}</p>}</header>;
