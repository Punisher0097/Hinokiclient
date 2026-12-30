import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { coin, coins } from "@/lib/coins.ts";
import { features } from "@/lib/features.ts";
import { isKey } from "@/lib/receipt.ts";
import { site } from "@/site.config.ts";
import { Terminal } from "@/ui/coins/Terminal.tsx";
type Props = { params: Promise<{ mint: string }> }; const read = cache((mint: string) => coin(mint).catch(() => undefined));
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { mint } = await params, c = isKey(mint) ? await read(mint) : null; return { title: c?.symbol ?? "Coin", robots: { index: false } }; }
/** The same screen with one coin open, so that a coin has its own link. */
export default async function Page({ params }: Props) {
  const { mint } = await params; if (!isKey(mint)) notFound(); const c = await read(mint); if (c === null) notFound();
  return <div className="page wide"><Terminal first={await coins().catch(() => null)} one={c ?? null} stage={features.coins} ours={!!site.ca} /></div>;
}
