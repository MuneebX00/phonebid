import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Same-origin proxy: /supabase/* -> <project>.supabase.co/* (HTTP only, no WebSockets).
  async rewrites() {
    if (!supabaseUrl) return [];
    return [{ source: "/supabase/:path*", destination: `${supabaseUrl}/:path*` }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
