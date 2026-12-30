import type { Metadata } from "next";
import { features } from "@/lib/features.ts";
import { Bridge } from "@/ui/bridge/Bridge.tsx";
import { Head } from "@/ui/Head.tsx";
export const metadata: Metadata = { title: "Bridge" };
export default function Page() { return <div className="page two"><Head title="Bridge" stage={features.bridge}>Native ZEC to ZEC on Solana, and back.</Head><Bridge /></div>; }
