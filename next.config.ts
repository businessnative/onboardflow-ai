import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: { root: __dirname },
  async headers() {
    // 🔒 CSP és HSTS, mert az oldal modellkimenetet jelenít meg. A `script-src 'unsafe-inline'`
    // KÉT okból kell: a `layout.tsx` téma-szinkronizáló inline scriptje MIATT,
    // és mert a Next.js maga is inline `<script>`-eket ír a hidratációhoz
    // (`self.__next_f.push(...)`) — nonce nélkül ez elkerülhetetlen. Az
    // `img-src` `data:`-t enged, mert a lucide-react ikonok inline SVG-ként
    // épülnek be, nem külön kérésként.
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'self'",
      "base-uri 'none'",
      "form-action 'self'",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
