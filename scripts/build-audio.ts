/**
 * 사람이 녹음한 발음 파일을 public/audio 로 복사하고 색인(public/data/audio.json)을 만든다.
 *
 * 원천: audio-cmn (https://github.com/hugolpz/audio-cmn, CC BY-SA)
 *   - 64k/syllabs/cmn-ma1.mp3 : 음절 1,707개 (성조별, 녹음 Chen Wang)
 *   - 64k/hsk/cmn-学生.mp3    : HSK 단어·글자 약 8,600개 (녹음 Yue Tan, SWAC)
 *
 * 먼저 내려받기 (약 130MB, raw/ 는 git에 넣지 않음):
 *   git clone --depth 1 --filter=blob:none --sparse https://github.com/hugolpz/audio-cmn.git raw/audio-cmn
 *   git -C raw/audio-cmn sparse-checkout set 64k/syllabs 64k/hsk
 * 그다음:
 *   node scripts/build-audio.ts
 *
 * 녹음마다 음량이 최대 14dB까지 달라서 복사할 때 ffmpeg로 크기를 맞춘다.
 * 재생 중에 맞추면(Web Audio 게인+리미터) 휴대폰에서 소리가 찢어지고, iOS는 audio.volume을 무시하므로
 * 파일 자체를 맞춰 두고 앱은 그냥 <audio>로 재생한다.
 * 압축(리미터)은 쓰지 않고 파일 전체에 같은 배율만 곱한다: 목표 크기까지 키우되 피크가 -1.5dB를 넘지 않게.
 * ffmpeg: 환경 변수 FFMPEG, devDependency ffmpeg-static, PATH의 ffmpeg 순서로 찾는다.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseSyllable } from "../lib/pinyin.ts";

const TARGET_LUFS = -16; // 휴대폰에서 듣기 좋은 말소리 크기
const MAX_PEAK_DB = -1.5;

async function findFfmpeg(): Promise<string> {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  try {
    const m = (await import("ffmpeg-static" as string)) as { default: string | null };
    if (m.default) return m.default;
  } catch {}
  return "ffmpeg";
}
const FFMPEG = await findFfmpeg();

function run(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ["-hide_banner", "-nostdin", ...args]);
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`ffmpeg 실행 실패 (${FFMPEG}): ${e.message}`)));
    p.on("close", (code) => (code === 0 ? resolve(err) : reject(new Error(err.slice(-500)))));
  });
}

/** 크기(LUFS)와 실제 피크(dBTP)를 재서, 크기를 맞추는 배율(dB)로 다시 인코딩한다 */
async function normalize(src: string, dst: string): Promise<number> {
  const log = await run(["-i", src, "-af", "loudnorm=print_format=json", "-f", "null", "-"]);
  const j = JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1));
  const lufs = Number(j.input_i);
  const peak = Number(j.input_tp);
  let db = MAX_PEAK_DB - peak;
  if (Number.isFinite(lufs) && lufs > -70) db = Math.min(TARGET_LUFS - lufs, db);
  db = Math.round(db * 10) / 10;
  await run(["-y", "-i", src, "-map_metadata", "-1", "-af", `volume=${db}dB`, "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-q:a", "5", dst]);
  return db;
}

const jobs: [string, string][] = [];
const copyFile = (src: string, dst: string) => jobs.push([src, dst]);

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "raw", "audio-cmn", "64k");
const OUT = path.join(ROOT, "public", "audio");

if (!fs.existsSync(SRC)) {
  console.error("raw/audio-cmn 이 없습니다. 파일 위쪽 주석의 git clone 명령을 먼저 실행하세요.");
  process.exit(1);
}

const chars: { s: string; py: string; tone: number }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/chars-lite.json"), "utf8"));
const words: { s: string }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/words-lite.json"), "utf8"));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(
  path.join(OUT, "README.txt"),
  [
    "Pronunciation recordings / 발음 녹음",
    "",
    "Source: audio-cmn  https://github.com/hugolpz/audio-cmn",
    "License: CC BY-SA (https://creativecommons.org/licenses/by-sa/4.0/)",
    "- s/  : syllable recordings by Chen Wang (audio-cmn \"syllabs\", 64k)",
    "- w/  : word and character recordings by Yue Tan (SWAC / Shtooka, audio-cmn \"hsk\", 64k)",
    "Compression and file naming by Hugo Lopez (audio-cmn). Files renamed for this app",
    "by scripts/build-audio.ts, which also evens out their loudness (a constant gain per file) and re-encodes them.",
    "",
  ].join("\n"),
);
fs.mkdirSync(path.join(OUT, "s"), { recursive: true });
fs.mkdirSync(path.join(OUT, "w"), { recursive: true });

// 1) 음절: 표준 음절만 (밑줄로 시작하는 비표준 음절은 제외), 성조 1~4
const syllables: string[] = [];
for (const f of fs.readdirSync(path.join(SRC, "syllabs"))) {
  const m = /^cmn-([a-z]+[1-4])\.mp3$/.exec(f);
  if (!m) continue;
  copyFile(path.join(SRC, "syllabs", f), path.join(OUT, "s", `${m[1]}.mp3`));
  syllables.push(m[1]);
}
const sylSet = new Set(syllables);

// 2) 단어·글자 녹음
const hsk = new Set(
  fs
    .readdirSync(path.join(SRC, "hsk"))
    .filter((f) => f.startsWith("cmn-") && f.endsWith(".mp3"))
    .map((f) => f.slice(4, -4)),
);
const wordRec: string[] = [];
const copyWord = (s: string) => {
  if (!hsk.has(s) || wordRec.includes(s)) return false;
  copyFile(path.join(SRC, "hsk", `cmn-${s}.mp3`), path.join(OUT, "w", `${s}.mp3`));
  wordRec.push(s);
  return true;
};

// 글자: 성조가 있으면 음절 녹음(성조가 가장 또렷함), 경성이면 글자 녹음
const charRec: Record<string, string> = {};
for (const c of chars) {
  const syl = parseSyllable(c.py);
  const key = syl.plain.replace("ü", "v") + syl.tone;
  if (syl.tone !== 0 && !syl.erhua && sylSet.has(key)) charRec[c.s] = key;
  else if (copyWord(c.s)) charRec[c.s] = "";
}
for (const w of words) if ([...w.s].length > 1) copyWord(w.s);

// 3) 음량 맞춰 인코딩 (여러 개 동시에)
const gains: number[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: Math.max(2, os.cpus().length) }, async () => {
    while (next < jobs.length) {
      const [src, dst] = jobs[next++];
      gains.push(await normalize(src, dst));
      if (gains.length % 500 === 0) console.log(`${gains.length}/${jobs.length}`);
    }
  }),
);
gains.sort((a, b) => a - b);
console.log(`음량 배율 dB: 최소 ${gains[0]}, 중앙 ${gains[gains.length >> 1]}, 최대 ${gains[gains.length - 1]}`);

fs.writeFileSync(path.join(ROOT, "public/data/audio.json"), JSON.stringify({ s: syllables, c: charRec, w: wordRec }));
const charBySyl = Object.values(charRec).filter(Boolean).length;
console.log(`음절 ${syllables.length}개, 글자 ${Object.keys(charRec).length}/${chars.length} (음절 녹음 ${charBySyl}), 단어 ${wordRec.length}/${words.length}`);
