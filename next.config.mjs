/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The Pro PDF report runs Chromium from @sparticuz/chromium; ship its compressed binary with that function.
  outputFileTracingIncludes: {
    "/api/tools/audit-report": ["./node_modules/@sparticuz/chromium/bin/**/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/about", destination: "/company", permanent: true },
      { source: "/resources", destination: "/blog", permanent: true },
    ];
  },
};

export default nextConfig;
