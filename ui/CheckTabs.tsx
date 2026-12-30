"use client";
import { usePathname } from "next/navigation";
const TABS = [["/check", "A proof"], ["/check/address", "An address"], ["/check/payment", "A payment"]];
export function CheckTabs() { const path = usePathname(); return <nav className="tabs" aria-label="What to check">{TABS.map(([href, name]) => <a key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</a>)}</nav>; }
