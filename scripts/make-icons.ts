/**
 * 앱 아이콘(PNG) 만들기: node scripts/make-icons.ts
 * 빨간 바탕에 흰 "中" 한 글자. maskable 은 안전 영역(가운데 80%)에 맞춰 글자를 작게.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.resolve(import.meta.dirname, "..", "public", "icons");
const RED = "#b42318"; // 앱 강조색 (globals.css --accent)

function svg(size: number, { maskable = false, tab = false } = {}) {
  const fs = Math.round(size * (tab ? 0.86 : maskable ? 0.5 : 0.64));
  const r = tab ? Math.round(size * 0.2) : 0;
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

// ---------- 브라우저 탭 아이콘 (app/favicon.ico): 작은 크기에서도 읽히게 글자를 크게 ----------
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((n) => sharp(svg(256, { tab: true })).resize(n, n).png().toBuffer()));
// ICO 머리말: 6바이트 + 그림마다 16바이트, 그 뒤에 PNG 를 그대로 붙인다
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let at = head.length;
sizes.forEach((n, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(n, o);
  head.writeUInt8(n, o + 1);
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(pngs[i].length, o + 8);
  head.writeUInt32LE(at, o + 12);
  at += pngs[i].length;
});
fs.writeFileSync(path.resolve(OUT, "../../app/favicon.ico"), Buffer.concat([head, ...pngs]));
console.log("saved favicon.ico");
