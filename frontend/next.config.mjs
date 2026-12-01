/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const defaultBackend = process.env.VERCEL
      ? "https://care-sync-ai-2p1a.vercel.app"
      : "http://127.0.0.1:8000";
    const backendUrl = (process.env.NEXT_PUBLIC_API_URL || defaultBackend).replace(/\/+$/, "");
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
