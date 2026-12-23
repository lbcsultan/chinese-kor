import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 서비스 워커는 항상 새로 받아야 업데이트가 바로 반영된다
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
  // 메뉴를 다섯 갈래로 다시 짜면서 옮긴 주소 (즐겨찾기·저장해 둔 화면용)
  async redirects() {
    return [
      { source: "/places", destination: "/topics/place", permanent: false },
      { source: "/tricky", destination: "/guide/tricky", permanent: false },
      { source: "/collections", destination: "/guide", permanent: false },
      { source: "/collections/china-only", destination: "/guide/unfamiliar", permanent: false },
      { source: "/collections/sound", destination: "/guide/sound", permanent: false },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
