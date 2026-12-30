import { coinCard, SIZE } from "@/lib/cards.tsx"; import { launched } from "@/lib/launches.ts"; import { isKey } from "@/lib/receipt.ts";
export const size = SIZE, contentType = "image/png", alt = "A coin that was launched with Hinoki Terminal", dynamic = "force-dynamic";
export default async function Image({ params }: { params: Promise<{ mint: string }> }) { const { mint } = await params, c = isKey(mint) ? await launched(mint).catch(() => null) : null; return c ? coinCard(c) : new Response("Not found", { status: 404 }); }
