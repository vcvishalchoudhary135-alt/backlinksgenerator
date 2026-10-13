/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: "/about", destination: "/company", permanent: true },
      { source: "/resources", destination: "/blog", permanent: true },
    ];
  },
};

export default nextConfig;
