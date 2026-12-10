import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "중국어 첫걸음 · 한글로 배우는 중국어",
    short_name: "중국어 첫걸음",
    description: "아는 한자로 간체자·단어를 익히고, 한글 발음과 성조 숫자로 문장을 쳐 보며 배우는 중국어 학습 앱",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#b42318",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
