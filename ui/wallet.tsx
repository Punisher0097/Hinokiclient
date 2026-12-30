"use client";
// One wallet for the whole site. Pages ask for a network; the visitor picks a wallet once.
import { useEffect, useState, useSyncExternalStore } from "react";
import { connect, watchWallets, type Account, type Net, type Wallet } from "@/lib/wallets.ts";

type Now = { wallet: Wallet; account: Account } | null;
let now: Now = null, off = () => {}; const all = new Set<() => void>(), KEY = "hinoki.wallet";
const set = (n: Now) => { now = n; all.forEach((f) => f()); };
function hold(wallet: Wallet, account: Account) {
  off(); try { off = wallet.features["standard:events"]?.on("change", ({ accounts }) => { if (!accounts) return; const a = accounts.find((a) => a.features.includes("solana:signTransaction")); set(a ? { wallet, account: a } : null); }) ?? (() => {}); } catch { off = () => {}; }
  try { localStorage.setItem(KEY, wallet.name); } catch { /* private window */ } set({ wallet, account });
}
export function forget() { off(); off = () => {}; const w = now?.wallet; try { localStorage.removeItem(KEY); } catch { /* private window */ } set(null); w?.features["standard:disconnect"]?.disconnect().catch(() => {}); }
export const useWallet = () => useSyncExternalStore((f) => { all.add(f); return () => all.delete(f); }, () => now, () => null);
export const cut = (s: string, n = 4) => s.length > 2 * n + 3 ? `${s.slice(0, n)}…${s.slice(-n)}` : s;

const Icon = ({ w }: { w: Wallet }) => /^data:image\/(png|svg\+xml|webp|jpeg|gif);base64,/.test(w.icon) ? <img src={w.icon} width="24" height="24" alt="" /> : null;
/** Phones have no wallet in their normal browser. https://docs.phantom.com/phantom-deeplinks/other-methods/browse */
const inPhantom = () => `https://phantom.com/ul/browse/${encodeURIComponent(location.origin + location.pathname + location.search)}?ref=${encodeURIComponent(location.origin)}`;

export function WalletBox({ net = "mainnet", why }: { net?: Net; why: string }) {
  const [wallets, setWallets] = useState<Wallet[] | null>(null), [text, setText] = useState(""), [busy, setBusy] = useState(false), me = useWallet();
  useEffect(() => watchWallets(setWallets, net), [net]);
  useEffect(() => { // the wallet of the last visit comes back by itself, if it still allows that
    let name = ""; try { name = localStorage.getItem(KEY) ?? ""; } catch { /* private window */ } const w = !now && name && wallets?.find((w) => w.name === name);
    if (w) connect(w, true).then((a) => { if (!now) hold(w, a); }).catch(() => {});
  }, [wallets]);
  const pick = async (w: Wallet) => { setText(""); setBusy(true); try { hold(w, await connect(w)); } catch { setText("The wallet was not connected."); } finally { setBusy(false); } };
  if (me) return <div className="who"><Icon w={me.wallet} /><span><small>Wallet</small><b>{cut(me.account.address)}</b></span><button type="button" className="link" onClick={forget}>Disconnect</button></div>;
  return <div className="wallets" role="group" aria-label="Connect a wallet">
    <p className="note" role="status">{text || (wallets === null ? "Looking for wallets…" : wallets.length ? why : "No Solana wallet found in this browser. On a phone, open this page inside your wallet app.")}</p>
    {wallets && (wallets.length ? <div className="row">{wallets.map((w) => <button type="button" key={w.name} className="btn small" disabled={busy} onClick={() => pick(w)}><Icon w={w} /><span className="name">{w.name}</span></button>)}</div>
      : <div className="row phone"><a className="btn small" href={inPhantom()}>Open in Phantom</a></div>)}
  </div>;
}
