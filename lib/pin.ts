// Server only. Stores the picture and the texts of a coin on public IPFS through Pinata. pump.fun's own upload address answers 404 since December 2026.
// The link is part of the coin for good. ipfs.io and dweb.link stopped serving files to programs on 21 September 2026, so it points at Pinata's own gateway.
import type { Form } from "./coin.ts"; import { isUri } from "./coin.ts"; import { Down } from "./get.ts";
const API = () => process.env.PINATA_UPLOAD_URL || "https://uploads.pinata.cloud/v3/files";
async function pin(file: Blob, name: string) {
  const f = new FormData(); f.append("network", "public"); f.append("name", name); f.append("file", file, name);
  const r = await fetch(API(), { method: "POST", headers: { authorization: `Bearer ${process.env.PINATA_JWT}` }, body: f, signal: AbortSignal.timeout(25_000) }).catch(() => null), uri = `https://gateway.pinata.cloud/ipfs/${(await r?.json().catch(() => null))?.data?.cid ?? ""}`;
  if (!r?.ok || !isUri(uri)) { console.warn("upload", r?.status); throw new Down("The picture could not be stored. Please try again in a minute.", 502); } return uri;
}
export async function store(form: Form, image: Uint8Array, kind: string) {
  const picture = await pin(new Blob([image as BlobPart], { type: `image/${kind}` }), `image.${kind === "jpeg" ? "jpg" : kind}`), links = Object.fromEntries((["twitter", "telegram", "website"] as const).filter((k) => form[k]).map((k) => [k, form[k]]));
  return pin(new Blob([JSON.stringify({ name: form.name, symbol: form.symbol, description: form.description, image: picture, showName: true, ...links })], { type: "application/json" }), "metadata.json");
}
