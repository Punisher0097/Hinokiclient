import type { Metadata } from "next";
import { AddressCheck } from "@/ui/AddressCheck.tsx";
export const metadata: Metadata = { title: "Check an address" };
export default function Page() { return <AddressCheck />; }
