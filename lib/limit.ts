// A small brake against floods, per server and visitor. The address is kept in memory for a minute and never stored or logged.
const hits = new Map<string, { n: number; until: number }>();
export function tooMany(request: Request, what: string, most: number, now = Date.now()) {
  const who = `${what} ${request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local"}`, h = hits.get(who);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k); if (hits.size > 20_000) hits.clear();
  if (!h || h.until < now) { hits.set(who, { n: 1, until: now + 60_000 }); return false; } return ++h.n > most;
}
export const slowDown = () => Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429, headers: { "cache-control": "no-store", "retry-after": "60" } });
