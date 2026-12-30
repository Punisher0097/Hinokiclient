import type { Metadata } from "next";
import { Head } from "@/ui/Head.tsx";
import { Setup } from "@/ui/launch/Setup.tsx";
export const metadata: Metadata = { title: "Launch setup", robots: { index: false } };
export default function Page() { return <div className="page"><Head title="Launch setup">For the operator of this site, once.</Head><Setup /></div>; }
