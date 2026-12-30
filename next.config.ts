import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
// Next puts small inline scripts into static pages, so scripts need 'unsafe-inline'. Everything else stays on this site.
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`, "worker-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self' https://api.geckoterminal.com", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  ...(process.env.VERCEL ? {} : { turbopack: { root: __dirname } }),
  poweredByHeader: false,
  // Files that the server reads itself: the pinned verifier with its test proof, and the letters and the logo for the pictures.
  outputFileTracingIncludes: { "/": ["./content/nu9/*.md"], "/nu9": ["./content/nu9/*.md"], ...Object.fromEntries(["/api/byte/**", "/api/admin/**", "/byte/**", "/launched/**"].map((r) => [r, ["./public/verifier/verifier.wasm", "./public/verifier/key-switch-vector0.*", "./lib/fonts/*.ttf", "./app/icon.png"]])) },
  images: { remotePatterns: [{ protocol: "https", hostname: "coin-images.coingecko.com" }, { protocol: "https", hostname: "assets.geckoterminal.com" }], imageSizes: [48, 64, 96, 128], minimumCacheTTL: 604800 }, // pictures of coins, made small and served from here
  headers: async () => [{ source: "/:path*", headers: [
    { key: "Content-Security-Policy", value: csp },
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ] },
  { source: "/verifier/verifier.wasm", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }, // its address changes with its hash
  { source: "/verifier/:file(.*\\.(?:proof|public))", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
  { source: "/art/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }],
};
export default config;
