import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/:locale(fr|ar|en)/projets/menus-digitaux-restaurants", destination: "/:locale/restaurants", permanent: true },
      { source: "/:locale(fr|ar|en)/projets/mb-pub", destination: "/:locale/projets", permanent: true },
      // Short link printed on QR codes (plexi plate, stickers…). Temporary on purpose:
      // the destination can change later without reprinting anything.
      { source: "/qr", destination: "/fr?utm_source=qr&utm_medium=print&utm_campaign=plexi", permanent: false },
      // Stationery kit (print/papeterie): one short link per support, so analytics show which one brings visitors.
      { source: "/carte", destination: "/fr/projets?utm_source=carte&utm_medium=print&utm_campaign=carte-visite", permanent: false },
      { source: "/flyer", destination: "/fr?utm_source=flyer&utm_medium=print&utm_campaign=flyer-agence", permanent: false },
      { source: "/resto", destination: "/fr/restaurants?utm_source=flyer&utm_medium=print&utm_campaign=flyer-restaurants", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
