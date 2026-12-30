"use client";
import Image from "next/image";
import { useState } from "react";
export const Pic = ({ coin, size = 40 }: { coin: { symbol: string; image: string | null }; size?: number }) => { const [bad, setBad] = useState<string | null>(null); return <span className="pic" style={{ width: size, height: size }} aria-hidden="true">{coin.image && bad !== coin.image ? <Image key={coin.image} src={coin.image} alt="" width={size} height={size} onError={() => setBad(coin.image)} /> : [...coin.symbol][0]}</span>; };
export const Change = ({ n }: { n: number | null | undefined }) => n == null ? null : <span className="move" data-up={n >= 0}>{n > 0 ? "+" : ""}{n.toLocaleString("en-US", { minimumFractionDigits: Math.abs(n) >= 100 ? 0 : 1, maximumFractionDigits: Math.abs(n) >= 100 ? 0 : 1 })}%</span>;
export const age = (iso: string, now: number) => { const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000)); return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
