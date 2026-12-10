/**
 * 문장 단어 나누기용 사전 data/seg-dict.json 을 만든다 (raw/ 필요: npm run data:fetch).
 *   node scripts/build-seg-dict.ts
 *
 * HSK 단어 목록에는 你好·这个·面条 같은 흔한 말이 빠져 있어 문장을 단어로 나누기에 모자라다.
 * CC-CEDICT(CC BY-SA 4.0)의 표제어 중, 3,000자 안의 글자로만 된 2~4자 단어이고
 * wordfreq(Apache 2.0, 데이터 CC BY-SA 4.0) 빈도가 있는 것만 남긴다.
 * 형식: { "글자": [log10 빈도, ["ni3 hao3", ...]] } — 한 글자는 빈도만 (병음 목록 비움)
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { decode } from "@msgpack/msgpack";

const ROOT = path.resolve(import.meta.dirname, "..");
const RAW = path.join(ROOT, "raw");
const MIN_LOG_FREQ = -6.5; // 약 300만 단어에 1번보다 드문 말은 버림

const wf = decode(zlib.gunzipSync(fs.readFileSync(path.join(RAW, "large_zh.msgpack.gz")))) as unknown[];
const logFreq = new Map<string, number>();
for (let i = 1; i < wf.length; i++) {
  const lf = -(i - 1) / 100;
  for (const w of wf[i] as string[]) if (!logFreq.has(w)) logFreq.set(w, lf);
}

const chars: { s: string }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/chars.json"), "utf8"));
const known = new Set(chars.map((c) => c.s));

const dict: Record<string, [number, string[]]> = {};
for (const c of chars) dict[c.s] = [Math.round((logFreq.get(c.s) ?? -8) * 100) / 100, []];

const cedict = zlib.gunzipSync(fs.readFileSync(path.join(RAW, "cedict.txt.gz"))).toString("utf8");
for (const line of cedict.split("\n")) {
  const m = line.match(/^\S+ (\S+) \[([^\]]+)\]/);
  if (!m) continue;
  const [, s, py] = m;
  const hz = [...s];
  if (hz.length < 2 || hz.length > 4 || !hz.every((h) => known.has(h))) continue;
  const lf = logFreq.get(s);
  if (lf === undefined || lf < MIN_LOG_FREQ) continue;
  const syl = py.toLowerCase().replace(/u:/g, "v").split(" ");
  if (syl.length !== hz.length) continue; // 儿化 등 글자 수와 음절 수가 다른 것
  const entry = (dict[s] ??= [Math.round(lf * 100) / 100, []]);
  const p = syl.join(" ");
  if (!entry[1].includes(p)) entry[1].push(p);
}

const out = path.join(ROOT, "data", "seg-dict.json");
fs.writeFileSync(out, JSON.stringify(dict));
const multi = Object.values(dict).filter((e) => e[1].length).length;
console.log(`seg-dict: 한 글자 ${chars.length}, 단어 ${multi}, ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
