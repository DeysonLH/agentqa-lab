import type { NextConfig } from "next";

const config: NextConfig = {
  // The assistant reads its documents from disk, so they have to travel with the server function.
  outputFileTracingIncludes: { "/api/chat": ["./docs/academigo/**/*"] },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default config;
