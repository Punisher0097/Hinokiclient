import type { Metadata } from "next";
import { coins } from "@/lib/coins.ts";
import { features } from "@/lib/features.ts";
import { site } from "@/site.config.ts";
import { Terminal } from "@/ui/coins/Terminal.tsx";
export const metadata: Metadata = { title: "ZEC coins" };
export const dynamic = "force-dynamic";
export default async function Page() { return <div className="page wide"><Terminal first={await coins().catch(() => null)} one={null} stage={features.coins} ours={!!site.ca} /></div>; }
