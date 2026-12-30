import type { MetadataRoute } from "next";
import { site } from "@/site.config.ts";
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/launch/setup"] }, sitemap: `https://${site.domain}/sitemap.xml` }; }
