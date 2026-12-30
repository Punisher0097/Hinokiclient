import type { Metadata } from "next"; import { notFound } from "next/navigation"; import { adminOn } from "@/lib/admin.ts"; import { Admin } from "@/ui/Admin.tsx"; import { Head } from "@/ui/Head.tsx";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } }; export const dynamic = "force-dynamic";
/** Without ADMIN_PASSWORD on the server this page does not exist. */
export default function Page() { if (!adminOn()) notFound(); return <div className="page"><Head title="Byte board, admin" /><Admin /></div>; }
