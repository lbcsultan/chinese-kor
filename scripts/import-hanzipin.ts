/**
 * hanzipin 프로젝트의 예문(JSON으로 뽑은 것)을 이 앱의 문장 원본 형식으로 옮긴다. 한 번만 쓰는 스크립트.
 *   node scripts/import-hanzipin.ts <hanzipin.json> > content/sentences/hanzipin.json
 * hanzipin.json: hanzipin src/lib/mock-data.ts 의 contents 배열을 JSON으로 저장한 것.
 *
 * - 한자별 병음은 hanzipin 토큰의 숫자 병음을 쓰고, 토큰에서 빠진 글자는 글자의 첫 음으로 채운다
 * - hanzipin은 一·不를 변조된 성조로 적었으므로 사전 성조(yī, bù)로 되돌린다
 * - 단어 사전에 있고 발음이 같은 단어는 사전 병음을 쓴다 (경성 표기 통일)
 * - hanzipin 토큰과 이 앱 토큰이 같으면 hanzipin의 문맥 뜻을 gloss로 남긴다
 */
import fs from "node:fs";
import path from "node:path";
import { parseSyllable, withToneMark } from "../lib/pinyin.ts";
import { isHanzi, makeSegDict, segment, type SentenceSource, type WordInfo } from "../lib/sentences.ts";

interface HzToken { surface: string; pinyin: string; definition: string }
interface HzContent { id: string; title: string; source: string; full_text: string; full_translation: string; tokens: HzToken[] }

const ROOT = path.resolve(import.meta.dirname, "..");
const contents: HzContent[] = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const wordsJson: { s: string; py: string[]; fr: number }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/words.json"), "utf8"));
const charsJson: { s: string; py: string[] }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/chars.json"), "utf8"));
const words = new Map<string, WordInfo>(wordsJson.map((w) => [w.s, { py: w.py }]));
const seg = makeSegDict(JSON.parse(fs.readFileSync(path.join(ROOT, "data/seg-dict.json"), "utf8")), words);
const charPy = new Map(charsJson.map((c) => [c.s, c.py[0]]));

const THEME: Record<string, string> = {
  "예제 문장": "인사", "일상 습관": "일상", "일상 계획": "일상", "일상 대화": "일상", "일상 취향": "일상", "일상": "일상",
  "학습 소감": "학습", "가족": "가족", "음식": "음식", "날씨": "날씨", "여행": "여행", "쇼핑": "쇼핑",
  "학교·직장": "학교·직장", "취미": "취미", "건강": "건강", "기술": "기술",
};

const marked = (numbered: string) => {
  const s = parseSyllable(numbered);
  return withToneMark(s.plain, s.tone);
};

const out: SentenceSource[] = [];
for (const c of contents) {
  const hanzi = [...c.full_text].filter(isHanzi);
  // hanzipin 토큰 글자·병음을 원문 한자에 맞춰 놓기
  const tokChars: [string, string][] = c.tokens.flatMap((t) => {
    const ps = t.pinyin.split(" ");
    return [...t.surface].map((ch, i) => [ch, ps[i]] as [string, string]);
  });
  const py: string[] = [];
  let k = 0;
  for (const h of hanzi) {
    if (tokChars[k]?.[0] === h) {
      py.push(tokChars[k++][1]);
    } else {
      const fill = charPy.get(h)!;
      console.error(`${c.id}: 토큰에 없는 글자 ${h} → ${fill}`);
      py.push(fill);
    }
  }
  if (k !== tokChars.length) throw new Error(`${c.id}: 토큰 글자가 남음`);

  let pys = py.map((p, i) => {
    if (/[a-zü]/.test(p) && /\d$/.test(p)) {
      if (hanzi[i] === "一" && /^yi[24]$/.test(p)) return "yī";
      if (hanzi[i] === "不" && p === "bu2") return "bù";
      return marked(p);
    }
    return p; // 이미 부호 표기 (글자 첫 음으로 채운 것)
  });

  // 사전 단어의 병음으로 맞추기
  const runs = c.full_text.split(/[^\p{Script=Han}]+/u).filter(Boolean);
  let start = 0;
  const segWords: string[] = [];
  for (const run of runs) {
    const len = [...run].length;
    const lens = segment(hanzi.slice(start, start + len), pys.slice(start, start + len), seg);
    let p = start;
    for (const l of lens) {
      const s = hanzi.slice(p, p + l).join("");
      const w = words.get(s);
      if (w && l > 1) pys = [...pys.slice(0, p), ...w.py, ...pys.slice(p + l)];
      segWords.push(s);
      p += l;
    }
    start += len;
  }

  const gloss: Record<string, string> = {};
  for (const t of c.tokens) if (segWords.includes(t.surface)) gloss[t.surface] = t.definition;

  const theme = THEME[c.source.replace(/ ?\(긴 문장\)/, "").replace(/ 예문$/, "")];
  if (!theme) throw new Error(`${c.id}: 테마 없음 ${c.source}`);
  out.push({ id: c.id, title: c.title, theme, zh: c.full_text, py: pys.join(" "), ko: c.full_translation, gloss, src: "hanzipin" });
}

process.stdout.write("[\n" + out.map((s) => "  " + JSON.stringify(s)).join(",\n") + "\n]\n");
