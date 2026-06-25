/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Same-origin API proxy: the Next.js server forwards browser calls to /api/* to the
  // backend, so the browser only ever talks to the frontend's own origin/port (no separate
  // :8000 to reach, and no CORS). This fixes the intermittent "Failed to fetch".
  //
  // IMPORTANT: rewrites() is evaluated at BUILD time (baked into routes-manifest.json), so it
  // must NOT depend on a runtime-only env. The docker service name "backend" is stable, so we
  // default to it; API_PROXY_TARGET can still override it (e.g. local non-docker runs).
  async rewrites() {
    const target = process.env.API_PROXY_TARGET || "http://backend:8000";
    return [{ source: "/api/:path*", destination: `${target}/api/:path*` }];
  },
};
module.exports = nextConfig;
