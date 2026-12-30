import type { Metadata } from "next";
import { features } from "@/lib/features.ts";
import { Head } from "@/ui/Head.tsx";
import { Claim } from "@/ui/launch/Claim.tsx";
import { Launch } from "@/ui/launch/Launch.tsx";
export const metadata: Metadata = { title: "Launch" };
export default function Page() { return <div className="page two"><Head title="Launch" stage={features.launch}>Your own coin on pump.fun, paired with ZEC.</Head><Launch /><div className="side"><Claim /></div></div>; }
