/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Same-origin API proxy: when API_PROXY_TARGET is set, the Next.js server forwards
  // browser calls to /api/* to the backend. The browser then only ever talks to the
  // frontend's own origin/port — no separate :8000 to reach, and no CORS. This fixes
  // the intermittent "Failed to fetch" caused by networks that drop port 8000.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    if (!target) return [];
    return [{ source: "/api/:path*", destination: `${target}/api/:path*` }];
  },
};
module.exports = nextConfig;
