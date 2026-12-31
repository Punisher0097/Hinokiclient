import { nu9 } from "../nu9.config.ts";
export type Left = { height: number; now: number; blocks: number; at: string };
/** Blocks that are left, and an estimate of the time. Only with an activation height. */
export const left = (height: number | null, now: number, spacing: number, clock = Date.now()): Left | null => height === null || !Number.isSafeInteger(height) || height <= 0 ? null : { height, now, blocks: Math.max(0, height - now), at: new Date(clock + Math.max(0, height - now) * spacing * 1000).toISOString() };
const stamp = (iso: string) => iso.replace(/[-:]|\.\d+/g, "");
/** A calendar file. The time is an estimate, and the entry says so. */
export const ics = (l: Left, made = new Date().toISOString()) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hinoki Terminal//NU9//EN", "BEGIN:VEVENT", `UID:nu9-${l.height}@hinokiterminal.fun`, `DTSTAMP:${stamp(made)}`, `DTSTART:${stamp(l.at)}`, `DTEND:${stamp(new Date(Date.parse(l.at) + 3_600_000).toISOString())}`, "SUMMARY:Zcash NU9 (estimated time)", `DESCRIPTION:Activation at block ${l.height}. The time is an estimate from the block height.`, `URL:${nu9.heightSource.url}`, "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
