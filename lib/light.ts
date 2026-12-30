// The logo is the status light of the whole site: open = ready, busy = working, closed = done, crack = failed.
import { useEffect, useSyncExternalStore } from "react";
export type Light = "open" | "busy" | "closed" | "crack";
let now: Light = "open"; const all = new Set<() => void>();
const set = (l: Light) => { if (l !== now) { now = l; all.forEach((f) => f()); } };
export const useLight = () => useSyncExternalStore((f) => { all.add(f); return () => all.delete(f); }, () => now, () => "open" as Light);
/** The part of the page that currently works on something calls this. When it leaves, the ring is open again. */
export function useShine(l: Light) { useEffect(() => set(l), [l]); useEffect(() => () => set("open"), []); }
