import type { MetadataRoute } from "next";
import { site } from "@/site.config.ts";
/** Every public page. /launch/setup is for the operator only. */
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/swap", "/trade", "/coins", "/network", "/launch", "/otc", "/twin", "/check", "/bridge", "/how", "/docs", "/receipts", "/status"].map((path) => ({ url: `https://${site.domain}${path}` })); }
