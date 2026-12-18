import type { NextConfig } from "next";

const pollMs = Number(process.env.NEXT_WATCH_POLL_MS);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Opt-in polling for file systems without change events (repo on /mnt/c under WSL).
  ...(pollMs > 0 ? { watchOptions: { pollIntervalMs: pollMs } } : {}),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
