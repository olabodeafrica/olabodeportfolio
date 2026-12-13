import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The stamped-download route reads this font at runtime; make sure it ships with the function.
  outputFileTracingIncludes: { '/2027/api/my-playbook': ['./lib/fonts/NotoSans-Regular.ttf'] },
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
