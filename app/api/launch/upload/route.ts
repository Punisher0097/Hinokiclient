import { clean, EMPTY, imageType, LIMITS, problems, type Form } from "@/lib/coin.ts";
import { Down, explain, sameSite, yes } from "@/lib/get.ts";
import { slowDown, tooMany } from "@/lib/limit.ts";
import { store } from "@/lib/pin.ts";
import { mustBeOpen } from "@/lib/pump.ts";
export const maxDuration = 60;
export async function POST(request: Request) {
  if (tooMany(request, "upload", 6)) return slowDown();
  try {
    sameSite(request); if (Number(request.headers.get("content-length") ?? 0) > LIMITS.imageBytes + 20_000) throw new Down("The picture is larger than 4 MB.", 413);
    const f = await request.formData().catch(() => null); if (!f) throw new Down("This request is not readable.", 400); mustBeOpen(clean(f.get("wallet"), 64));
    const form = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, clean(f.get(k), k in LIMITS ? LIMITS[k as "name"] * 4 : LIMITS.link)])) as Form; form.description = form.description.slice(0, LIMITS.description);
    const bad = Object.values(problems(form))[0]; if (bad) throw new Down(bad, 400); const file = f.get("image"); if (!(file instanceof File) || !file.size) throw new Down("Choose a picture.", 400); if (file.size > LIMITS.imageBytes) throw new Down("The picture is larger than 4 MB.", 413);
    const image = new Uint8Array(await file.arrayBuffer()), kind = imageType(image); if (!kind) throw new Down("Use a PNG, JPG, GIF or WebP picture.", 400); return yes({ uri: await store(form, image, kind) });
  } catch (e) { return explain(e); }
}
