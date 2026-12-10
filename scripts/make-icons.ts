/**
 * 앱 아이콘(PNG) 만들기: node scripts/make-icons.ts
 * 빨간 바탕에 흰 "中" 한 글자. maskable 은 안전 영역(가운데 80%)에 맞춰 글자를 작게.
 */
import path from "node:path";
import sharp from "sharp";

const OUT = path.resolve(import.meta.dirname, "..", "public", "icons");
const RED = "#b42318"; // 앱 강조색 (globals.css --accent)

function svg(size: number, { maskable = false, rounded = false } = {}) {
  const fs = Math.round(size * (maskable ? 0.5 : 0.64));
  const r = rounded ? Math.round(size * 0.2) : 0;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="${RED}"/>
  <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
    font-family="Microsoft YaHei, Noto Sans SC, PingFang SC, sans-serif" font-weight="700"
    font-size="${fs}" fill="#fff">中</text>
</svg>`);
}

const jobs: [string, Buffer][] = [
  ["icon-192.png", svg(192)],
  ["icon-512.png", svg(512)],
  ["maskable-512.png", svg(512, { maskable: true })],
  ["apple-touch-icon.png", svg(180)],
];
for (const [name, s] of jobs) {
  await sharp(s).png().toFile(path.join(OUT, name));
  console.log("saved", name);
}
