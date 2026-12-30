import { byteCard, SIZE } from "@/lib/cards.tsx"; import { result } from "@/lib/result.ts";
export const size = SIZE, contentType = "image/png", alt = "The result of one flipped bit in a Hinoki proof", dynamic = "force-dynamic", maxDuration = 30;
export default async function Image({ params }: { params: Promise<{ id: string }> }) { const r = await result((await params).id).catch(() => null); return r ? byteCard({ ...r, name: r.entry?.name ?? null }) : new Response("Not found", { status: 404 }); }
