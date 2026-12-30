// Finds browser wallets by the Wallet Standard, without a library. https://github.com/wallet-standard/wallet-standard
// A broken extension is skipped, never trusted, and never stops the page.
export const CHAIN = { mainnet: "solana:mainnet", devnet: "solana:devnet" } as const;
export type Net = keyof typeof CHAIN;
type Account = { address: string; chains: readonly string[]; features: readonly string[] };
export type Wallet = {
  name: string; icon: string; chains: readonly string[]; accounts: readonly Account[];
  features: { "standard:connect": { connect(i?: { silent?: boolean }): Promise<{ accounts: readonly Account[] }> }; "solana:signTransaction": { signTransaction(i: { account: Account; transaction: Uint8Array; chain: string }): Promise<readonly { signedTransaction: Uint8Array }[]> }; "standard:events"?: { on(event: "change", f: (p: { accounts?: readonly Account[] }) => void): () => void }; "standard:disconnect"?: { disconnect(): Promise<void> } };
};
const fits = (w: Wallet, net: Net) => { try { return typeof w.name === "string" && w.chains.includes(CHAIN[net]) && typeof w.features["standard:connect"].connect === "function" && typeof w.features["solana:signTransaction"].signTransaction === "function"; } catch { return false; } };

export function watchWallets(show: (wallets: Wallet[]) => void, net: Net = "devnet") {
  const all = new Set<Wallet>(), tell = () => show([...all]);
  const api = Object.freeze({ register: (...list: Wallet[]) => { const good = list.filter((w) => fits(w, net)); good.forEach((w) => all.add(w)); tell(); return () => { good.forEach((w) => all.delete(w)); tell(); }; } });
  const hear = (e: Event) => { try { (e as CustomEvent<(a: typeof api) => void>).detail(api); } catch { /* a broken wallet */ } };
  addEventListener("wallet-standard:register-wallet", hear);
  dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api })); tell();
  return () => removeEventListener("wallet-standard:register-wallet", hear);
}
export class WrongNetwork extends Error {}
export async function connect(w: Wallet, silent = false) {
  const { accounts } = await w.features["standard:connect"].connect(silent ? { silent } : undefined);
  const a = accounts.find((a) => a.features.includes("solana:signTransaction")); if (!a) throw new Error("No account"); return a;
}
export async function sign(w: Wallet, account: Account, transaction: Uint8Array, net: Net = "devnet") {
  if (account.chains.length && !account.chains.includes(CHAIN[net])) throw new WrongNetwork(net === "devnet" ? "This wallet account cannot use Solana devnet. Switch on test networks in your wallet." : "This wallet account cannot use Solana. Switch your wallet to the main network.");
  const [out] = await w.features["solana:signTransaction"].signTransaction({ account, transaction, chain: CHAIN[net] }); return new Uint8Array(out.signedTransaction);
}
export type { Account };
