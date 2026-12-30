// Server only. One way to ask other services: a time limit, a size limit, and errors that never repeat an address or a key.
export class Down extends Error { readonly status: number; constructor(message: string, status = 503) { super(message); this.status = status; } }
export type Answer = { status: number; body: unknown };
export async function ask(url: string, { name, ms = 8000, most = 600_000, ...init }: RequestInit & { name: string; ms?: number; most?: number; next?: { revalidate: number } }): Promise<Answer> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) }).catch(() => null); if (!r) throw new Down(`${name} does not answer right now.`);
  const text = await r.text().catch(() => null); if (text === null || text.length > most) throw new Down(`${name} gave no usable answer.`);
  if (r.status === 429) throw new Down(`${name} is busy. Please try again in a moment.`);
  try { return { status: r.status, body: JSON.parse(text) }; } catch { throw new Down(`${name} gave no usable answer.`); }
}
export async function good<T = Record<string, unknown>>(url: string, init: Parameters<typeof ask>[1]) { const a = await ask(url, init); if (a.status < 200 || a.status > 299) throw new Down(`${init.name} does not answer right now.`); return a.body as T; }

const headers = { "cache-control": "no-store" };
export const no = (error: string, status = 400, more = {}) => Response.json({ error, ...more }, { status, headers });
export const yes = (body: unknown, cache?: string) => Response.json(body, { headers: cache ? { "cache-control": cache } : headers });
export const explain = (e: unknown) => e instanceof Down ? no(e.message, e.status) : no("Something went wrong on this site.", 500);
export function sameSite(request: Request) { const from = request.headers.get("origin"), here = request.headers.get("x-forwarded-host") ?? request.headers.get("host"); if (from && (!URL.canParse(from) || new URL(from).host !== here)) throw new Down("Only this site may ask.", 403); }
/** Reads a small JSON body. Anything else is refused before it is parsed. */
export async function read(request: Request, most = 4000): Promise<Record<string, unknown>> {
  sameSite(request);
  const text = await request.text().catch(() => ""); if (text.length > most) throw new Down("Too large.", 413);
  try { const b = JSON.parse(text); if (b && typeof b === "object" && !Array.isArray(b)) return b; } catch { /* below */ } throw new Down("This request is not readable.", 400);
}
/** A number we got from outside, or an error. Never a guess. */
export const num = (x: unknown) => { const n = typeof x === "string" && x.trim() ? Number(x) : x; if (typeof n !== "number" || !Number.isFinite(n)) throw new Down("A source gave no usable number."); return n; };
