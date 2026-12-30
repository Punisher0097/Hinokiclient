import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { look } from "@/lib/look.ts";
import { site } from "@/site.config.ts";
import { Chrome } from "@/ui/Chrome.tsx";
import "./globals.css";

// Loaded early, with a stand-in of the same width, so that no text jumps.
const body = localFont({ src: [{ path: "../node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2", style: "normal" }, { path: "../node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-italic.woff2", style: "italic" }], variable: "--f-body", weight: "100 900" });

export const metadata: Metadata = {
  metadataBase: new URL(`https://${site.domain}`), title: { default: site.name, template: `%s | ${site.name}` }, description: site.subline, alternates: { canonical: "./" },
  robots: site.launched ? undefined : { index: false, follow: false },
  openGraph: { title: site.headline, description: site.subline, siteName: site.name, images: [{ url: "/art/og.jpg", width: 1200, height: 630, alt: site.headline }] }, twitter: { card: "summary_large_image", site: "@Hinokiterminal", images: ["/art/og.jpg"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: look["--bg"] };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={body.variable} style={look as React.CSSProperties}><body><Chrome>{children}</Chrome></body></html>;
}
