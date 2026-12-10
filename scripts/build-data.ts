/**
 * raw/ 의 원천 데이터를 가공해 data/*.json 을 만든다.
 *   node scripts/build-data.ts
 * 원천 데이터 내려받기: node scripts/fetch-raw.ts
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { decode } from "@msgpack/msgpack";
import { applySandhi, parseSyllable, splitPinyin, type Tone } from "../lib/pinyin.ts";
import { PHONETIC_SWAP, NOTES } from "./simplification.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const RAW = path.join(ROOT, "raw");
const OUT = path.join(ROOT, "data");

// ---------- CSV ----------
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// ---------- wordfreq ----------
console.log("wordfreq 읽는 중...");
const wf = decode(zlib.gunzipSync(fs.readFileSync(path.join(RAW, "large_zh.msgpack.gz")))) as unknown[];
const wordFreq = new Map<string, number>();
for (let i = 1; i < wf.length; i++) {
  const f = Math.pow(10, -(i - 1) / 100);
  for (const w of wf[i] as string[]) wordFreq.set(w, f);
}
const charFreq = new Map<string, number>();
for (const [w, f] of wordFreq) for (const ch of w) charFreq.set(ch, (charFreq.get(ch) ?? 0) + f);

// ---------- Unihan ----------
console.log("Unihan 읽는 중...");
type UH = Record<string, string>;
const unihan = new Map<string, UH>();
for (const file of ["Unihan_Readings.txt", "Unihan_Variants.txt", "Unihan_IRGSources.txt", "Unihan_DictionaryLikeData.txt"]) {
  const text = fs.readFileSync(path.join(RAW, "unihan", file), "utf8");
  for (const line of text.split("\n")) {
    if (!line.startsWith("U+")) continue;
    const [cp, key, value] = line.split("\t");
    if (!["kHangul", "kMandarin", "kTraditionalVariant", "kSimplifiedVariant", "kRSUnicode", "kTotalStrokes", "kDefinition", "kZVariant", "kSemanticVariant", "kSpecializedSemanticVariant", "kCompatibilityVariant"].includes(key)) continue;
    const ch = String.fromCodePoint(parseInt(cp.slice(2), 16));
    const e = unihan.get(ch) ?? {};
    e[key] = value.trim();
    unihan.set(ch, e);
  }
}
const cpToChar = (s: string) => s.split(/\s+/).filter(Boolean).map((u) => String.fromCodePoint(parseInt(u.replace(/^U\+/, "").split("<")[0], 16)));

// 이체자 관계 (양방향)
const variantsOf = new Map<string, Set<string>>();
for (const [ch, e] of unihan) {
  for (const key of ["kZVariant", "kSemanticVariant", "kSpecializedSemanticVariant", "kCompatibilityVariant"]) {
    if (!e[key]) continue;
    for (const v of cpToChar(e[key])) {
      if (!variantsOf.has(ch)) variantsOf.set(ch, new Set());
      if (!variantsOf.has(v)) variantsOf.set(v, new Set());
      variantsOf.get(ch)!.add(v);
      variantsOf.get(v)!.add(ch);
    }
  }
}

// 한국에서 쓰는 이체자 (Unihan에 관계가 없는 것)
const KOREAN_FORM: Record<string, string> = {
  豐: "豊",
  青: "靑", 清: "淸", 產: "産", 产: "産", 卻: "卻", 却: "卻", 即: "卽", 眾: "衆", 众: "衆", 概: "槪", 既: "旣",
  沉: "沈", 恆: "恆", 恒: "恆", 顏: "顔", 颜: "顔", 污: "汚", 偽: "僞", 伪: "僞", 尚: "尙", 冰: "氷", 貓: "貓", 猫: "貓",
  拋: "拋", 抛: "拋", 噸: "噸", 吨: "噸", 臉: "臉", 脸: "臉",
};

// ---------- libhangul 훈음 ----------
console.log("한자 훈음 읽는 중...");
const hunEum = new Map<string, { eum: string; hun: string }[]>(); // 정자 → [{음, 훈음}]
const koWords = new Map<string, string[]>(); // 한자어 → [한글]
for (const line of fs.readFileSync(path.join(RAW, "hanja.txt"), "utf8").split("\n")) {
  if (!line || line.startsWith("#")) continue;
  const [eum, hanja, meaning] = line.split(":");
  if (!hanja) continue;
  if ([...hanja].length === 1) {
    if (!meaning) continue;
    const arr = hunEum.get(hanja) ?? [];
    arr.push({ eum, hun: meaning.trim() });
    hunEum.set(hanja, arr);
  } else {
    const arr = koWords.get(hanja) ?? [];
    arr.push(eum);
    koWords.set(hanja, arr);
  }
}

/** 한국 한자음 후보 (Unihan kHangul 순서 우선) */
function koReadings(trad: string): string[] {
  const k = unihan.get(trad)?.kHangul;
  const fromUnihan = k ? k.split(/\s+/).map((x) => x.split(":")[0]) : [];
  const fromLib = (hunEum.get(trad) ?? []).map((x) => x.eum);
  return [...new Set([...fromUnihan, ...fromLib])];
}

// 한자어 사전에서 글자별 독음 사용 횟수 (대표음 고르기용)
const readingUse = new Map<string, Map<string, number>>();
for (const [hanja, hanguls] of koWords) {
  const chars = [...hanja];
  for (const h of hanguls) {
    const syls = [...h];
    if (syls.length !== chars.length) continue;
    chars.forEach((c, i) => {
      const m = readingUse.get(c) ?? new Map<string, number>();
      m.set(syls[i], (m.get(syls[i]) ?? 0) + 1);
      readingUse.set(c, m);
    });
  }
}
/** 한국 한자어 사전에서 이 글자(한국식 자형·이체자 포함)가 들어간 단어 수 */
function koWordCount(forms: string[]): number {
  let best = 0;
  for (const f of forms) {
    const cands = [f, KOREAN_FORM[f], ...(variantsOf.get(f) ?? [])].filter(Boolean) as string[];
    for (const c of cands) best = Math.max(best, [...(readingUse.get(c)?.values() ?? [])].reduce((a, b) => a + b, 0));
  }
  return best;
}

function useCount(trad: string, eum: string): number {
  let n = 0;
  for (const [syl, c] of readingUse.get(trad) ?? []) if (sameKoSyllable(syl, eum)) n += c;
  // 두음법칙 형태(낙, 역)보다 본음(락, 력)을 약간 우선
  return n + (jamo(eum).cho === 5 ? 0.5 : 0);
}

/** 대표 훈음 하나: "배울 학" (한자어에서 가장 많이 쓰이는 독음 기준). 없으면 이체자(爲/為 등)에서 찾음 */
function mainHunEum(trad: string, extra: string[] = []): { eum: string; hun: string } | null {
  const cands = [trad, KOREAN_FORM[trad], ...(variantsOf.get(trad) ?? []), ...extra].filter(Boolean) as string[];
  let fallback: { eum: string; hun: string } | null = null;
  for (const c of cands) {
    const entries = (hunEum.get(c) ?? []).filter((e) => shortHun(e.hun));
    if (entries.length) return [...entries].sort((x, y) => useCount(c, y.eum) - useCount(c, x.eum))[0];
    if (!fallback && koReadings(c)[0]) fallback = { eum: koReadings(c)[0], hun: "" };
  }
  return fallback;
}

const jamo = (syl: string) => {
  const c = syl.charCodeAt(0) - 0xac00;
  return { cho: Math.floor(c / 588), rest: c % 588 };
};
/** 두음법칙 등 초성 ㄹ/ㄴ/ㅇ 차이 허용 */
function sameKoSyllable(a: string, b: string): boolean {
  if (a === b) return true;
  const x = jamo(a), y = jamo(b);
  const soft = [5, 2, 11]; // ㄹ ㄴ ㅇ
  // ㄹ+ㅑ → ㅇ+ㅑ 처럼 중성은 같아야 함
  return x.rest === y.rest && soft.includes(x.cho) && soft.includes(y.cho);
}

/** 정자 단어의 한국 한자음 읽기 (學生 → 학생). 한자어 사전에 있으면 그 독음, 없으면 글자별 대표음 */
function sinoKorean(trad: string): string | null {
  const chars = [...trad];
  for (const c of koWords.get(trad) ?? []) {
    const syls = [...c];
    if (syls.length !== chars.length) continue;
    if (syls.every((s, i) => koReadings(chars[i]).some((r) => sameKoSyllable(r, s)))) return c;
  }
  const each = chars.map((ch) => mainHunEum(ch)?.eum);
  return each.every(Boolean) ? each.join("") : null;
}

// ---------- CC-CEDICT (영어 뜻, 한국어 뜻 초안이 없을 때 참고용) ----------
console.log("CC-CEDICT 읽는 중...");
const cedict = new Map<string, string>();
for (const line of zlib.gunzipSync(fs.readFileSync(path.join(RAW, "cedict.txt.gz"))).toString("utf8").split("\n")) {
  if (line.startsWith("#")) continue;
  const m = line.match(/^(\S+) (\S+) \[([^\]]+)\] \/(.*)\/\s*$/);
  if (!m) continue;
  const key = `${m[1]}|${m[2]}[${m[3]}]`;
  cedict.set(key, m[4].split("/").filter((d) => !d.startsWith("CL:")).slice(0, 3).join("; "));
}

// ---------- 한국어 뜻 초안 ----------
const meaningsDir = path.join(ROOT, "content", "meanings");
const meaningsKo: Record<string, string> = {};
for (const f of fs.readdirSync(meaningsDir).filter((f) => f.endsWith(".json")).sort()) {
  Object.assign(meaningsKo, JSON.parse(fs.readFileSync(path.join(meaningsDir, f), "utf8")));
}

const charKo: Record<string, { eum: string; hun: string }> = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "char-ko.json"), "utf8"));

// ---------- HSK 단어 ----------
console.log("HSK 단어 가공 중...");
const hskWords = parseCsv(fs.readFileSync(path.join(RAW, "hsk30-expanded.csv"), "utf8"));
const levelNum = (l: string) => (l === "7-9" ? 7 : Number(l));

/** 儿化 단어: 哪儿 "nǎr" → ["nǎ", "r"] */
function splitErhua(pinyin: string, chars: string[]): string[] | null {
  const k = chars.filter((c) => c === "儿").length;
  if (!k) return null;
  const base = splitPinyin(pinyin, chars.length - k);
  if (!base) return null;
  const out: string[] = [];
  let j = 0;
  for (const c of chars) {
    if (c === "儿") {
      const prev = out[out.length - 1];
      if (!prev || !prev.endsWith("r")) return null;
      out[out.length - 1] = prev.slice(0, -1);
      out.push("r");
    } else out.push(base[j++]);
  }
  return out;
}

export interface WordEntry {
  id: string;
  s: string; // 간체
  t: string; // 정자
  py: string[]; // 음절별 병음 (성조 부호)
  tones: Tone[];
  spoken: Tone[]; // 실제 성조 (변조 반영)
  ko: string; // 한국어 뜻 (초안)
  en: string; // 영어 뜻 (CC-CEDICT)
  sk: string | null; // 한국 한자어 독음 (學生 → 학생)
  pos: string;
  lv: number;
  fr: number; // 빈도 순위
}

const words: WordEntry[] = [];
const seenWord = new Set<string>();
let splitFail = 0;
for (const r of hskWords) {
  const s = r.Simplified.trim();
  if (!s || /[^㐀-鿿]/.test(s)) continue;
  if (seenWord.has(s)) continue;
  const chars = [...s];
  const py = splitPinyin(r.Pinyin.trim(), chars.length) ?? splitErhua(r.Pinyin.trim(), chars);
  if (!py) { splitFail++; continue; }
  seenWord.add(s);
  const tones = py.map((p) => parseSyllable(p).tone);
  const t = r.Traditional.split("|")[0].trim() || s;
  const cedictKey = r.CEDICT.split("/")[0];
  words.push({
    id: s,
    s,
    t,
    py: py.map((p) => p.toLowerCase()),
    tones,
    spoken: applySandhi(chars, tones),
    ko: meaningsKo[s] ?? "",
    en: cedict.get(cedictKey) ?? "",
    sk: py.includes("r") ? null : sinoKorean(t),
    pos: r.POS,
    lv: levelNum(r.Level),
    fr: 0,
  });
}
words.sort((a, b) => (wordFreq.get(b.s) ?? 0) - (wordFreq.get(a.s) ?? 0));
words.forEach((w, i) => (w.fr = i + 1));
console.log(`  단어 ${words.length}개 (병음 분리 실패 ${splitFail})`);

// ---------- 글자 ----------
console.log("글자 가공 중...");
const hskChars = parseCsv(fs.readFileSync(path.join(RAW, "hsk30-chars.csv"), "utf8"));

export interface CharEntry {
  id: string;
  s: string;
  t: string[]; // 정자 (여러 개 가능)
  hun: { t: string; eum: string; hun: string }[]; // 정자별 훈음
  py: string[]; // 병음 (대표 먼저)
  tones: Tone[];
  st: "same" | "radical" | "phonetic-swap" | "homophone-merge" | "other";
  note: string;
  strokes: number;
  lv: number;
  rank: number; // 빈도 순위
  tier: 1 | 2 | 3; // 1: ~1000, 2: ~2500, 3: 그 밖
  words: string[]; // 예시 단어 id
  def: string; // 영어 정의 (Unihan, 참고용)
  kw: number; // 한국 한자어 사전에서 이 글자가 들어간 단어 수
}

// 한 글자 단어의 병음 (HSK 기준)
const singlePinyin = new Map<string, string[]>();
for (const r of hskWords) {
  const s = r.Simplified.trim();
  if ([...s].length === 1) {
    const arr = singlePinyin.get(s) ?? [];
    for (const p of r.Pinyin.split("|")) if (!arr.includes(p.trim().toLowerCase())) arr.push(p.trim().toLowerCase());
    singlePinyin.set(s, arr);
  }
}
// 단어 속 글자 병음 (빈도 가중)
const charPinyinInWords = new Map<string, Map<string, number>>();
for (const w of words) {
  [...w.s].forEach((ch, i) => {
    const m = charPinyinInWords.get(ch) ?? new Map();
    const key = w.py[i];
    // 경성은 가중치를 낮춰 대표음에서 밀리게 함 (的·们처럼 경성뿐이면 그대로 대표음)
    const weight = (wordFreq.get(w.s) ?? 1e-9) * (parseSyllable(key).tone === 0 ? 0.3 : 1);
    m.set(key, (m.get(key) ?? 0) + weight);
    charPinyinInWords.set(ch, m);
  });
}

/** "할 위, 다스릴 위, 하여금 위" → "할 위, 다스릴 위" (한자가 섞인 설명은 빼고 앞의 두 개) */
function shortHun(hun: string): string {
  const senses = hun.split(/[,;]/).map((x) => x.trim()).filter((x) => x && !/[㐀-鿿]/.test(x));
  // "배울 학" → "배울" (음은 따로 보여 줌)
  return (senses[0] ?? "").replace(/\s+[가-힣]$/, "");
}

// 한국에서 더 널리 쓰는 훈 (사전 첫 훈이 낯선 경우)
const HUN_OVERRIDE: Record<string, string> = {
  發: "필", 乾: "마를", 行: "다닐", 的: "과녁", 了: "마칠", 着: "붙을", 著: "나타날", 爲: "할", 為: "할", 會: "모일", 說: "말씀",
  來: "올", 對: "대할", 時: "때", 後: "뒤", 這: "이", 個: "낱", 們: "들", 國: "나라", 學: "배울", 長: "길",
};

const RADICAL_SIMPLIFIED = /'/; // kRSUnicode 에서 간화 부수는 ' 표시

const chars: CharEntry[] = [];
for (const r of hskChars) {
  const s = r.Hanzi.trim();
  const u = unihan.get(s) ?? {};
  let trads = r.Traditional.split("/").map((x) => x.trim()).filter(Boolean);
  if (!trads.length) trads = u.kTraditionalVariant ? cpToChar(u.kTraditionalVariant) : [s];
  // 한국에서 쓰는 정자를 우선, 훈음 없는 이체자는 뒤로
  trads = [...new Set(trads)];

  const hun = trads
    .map((t) => {
      const h = mainHunEum(t, [s]);
      return h ? { t, eum: h.eum, hun: HUN_OVERRIDE[t] ?? shortHun(h.hun) } : null;
    })
    .filter((x): x is { t: string; eum: string; hun: string } => !!x);
  const manual = charKo[s];
  if (manual) {
    const target = hun.find((h) => h.t === trads[0]);
    const eum = manual.eum || target?.eum || "";
    if (target) Object.assign(target, { eum, hun: manual.hun });
    else hun.unshift({ t: trads[0], eum, hun: manual.hun });
  }
  // 정자가 여럿인데 일부만 한국 훈음이 있으면, 훈음 있는 것만 남김 (단 원래 글자는 유지)
  const tradsKept = trads.filter((t) => t === s || hun.some((h) => h.t === t) || trads.length === 1);

  // 병음
  const single = singlePinyin.get(s) ?? [];
  const inWords = [...(charPinyinInWords.get(s) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  let py = [...new Set([...single, ...inWords])];
  if (!py.length && u.kMandarin) py = u.kMandarin.split(/\s+/);
  // 경성 읽기는 같은 소리의 성조 있는 읽기가 있으면 뺀다 (头发 tóufa 의 fa 등)
  py = py.filter((p, _, all) => {
    const x = parseSyllable(p);
    return x.tone !== 0 || single.includes(p) || !all.some((q) => q !== p && parseSyllable(q).plain === x.plain);
  });

  let st: CharEntry["st"] = "other";
  const nonSelf = tradsKept.filter((t) => t !== s);
  if (nonSelf.length === 0) st = "same";
  else if (new Set(hun.filter((h) => tradsKept.includes(h.t)).map((h) => h.hun.split(",")[0].trim())).size > 1) st = "homophone-merge";
  else if (PHONETIC_SWAP.has(s)) st = "phonetic-swap";
  else if (RADICAL_SIMPLIFIED.test(u.kRSUnicode ?? "")) st = "radical";

  chars.push({
    id: s,
    s,
    t: tradsKept,
    hun,
    py,
    tones: py.map((p) => parseSyllable(p).tone),
    st,
    note: NOTES[s] ?? "",
    strokes: Number((u.kTotalStrokes ?? "0").split(" ")[0]),
    lv: levelNum(r.Level),
    rank: 0,
    tier: 3,
    words: [],
    def: u.kDefinition ?? "",
    kw: koWordCount([s, ...trads]),
  });
}
chars.sort((a, b) => (charFreq.get(b.s) ?? 0) - (charFreq.get(a.s) ?? 0));
chars.forEach((c, i) => {
  c.rank = i + 1;
  c.tier = i < 1000 ? 1 : i < 2500 ? 2 : 3;
});
const charSet = new Set(chars.map((c) => c.s));

// 예시 단어: 그 글자가 들어간 단어를 빈도순으로 (자기 자신 한 글자 단어 제외), 최대 6개
const byChar = new Map<string, string[]>();
for (const w of words) {
  if ([...w.s].length < 2) continue;
  for (const ch of new Set(w.s)) {
    const arr = byChar.get(ch) ?? [];
    if (arr.length < 6) arr.push(w.id);
    byChar.set(ch, arr);
  }
}
for (const c of chars) c.words = byChar.get(c.s) ?? [];

const outOfSet = words.filter((w) => [...w.s].some((ch) => !charSet.has(ch))).length;
console.log(`  글자 ${chars.length}개, 범위 밖 글자를 포함한 단어 ${outOfSet}개`);

// ---------- 저장 ----------
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "chars.json"), JSON.stringify(chars));
fs.writeFileSync(path.join(OUT, "words.json"), JSON.stringify(words));

// 한국어 뜻이 필요한 단어 목록 (초안 작성용)
const todo = words
  .filter((w) => !meaningsKo[w.s])
  .map((w) => `${w.s}\t${w.py.join(" ")}\t${w.lv}\t${w.en}`);
fs.writeFileSync(path.join(RAW, "meanings-todo.tsv"), todo.join("\n"));

const stats = {
  chars: chars.length,
  words: words.length,
  noHun: chars.filter((c) => !c.hun.some((h) => h.hun)).map((c) => c.s).join(""),
  byType: Object.fromEntries(["same", "radical", "phonetic-swap", "homophone-merge", "other"].map((t) => [t, chars.filter((c) => c.st === t).length])),
  sinoKorean: words.filter((w) => w.sk).length,
  koMeaning: words.filter((w) => w.ko).length,
};
console.log(stats);

// ---------- 브라우저용 가벼운 데이터 (public/data) ----------
const PUB = path.join(ROOT, "public", "data");
fs.mkdirSync(PUB, { recursive: true });
const charsLite = chars.map((c) => ({
  s: c.s,
  t: c.t[0] && c.t[0] !== c.s ? c.t[0] : "",
  eum: c.hun[0]?.eum ?? "",
  hun: c.hun[0]?.hun ?? "",
  py: c.py[0] ?? "",
  tone: c.tones[0] ?? 0,
  rank: c.rank,
  tier: c.tier,
  st: c.st,
  ex: c.words.slice(0, 3),
  kw: c.kw,
}));
const exIds = new Set(charsLite.flatMap((c) => c.ex));
const shortEn = (en: string) => (en ? `(영) ${en.split(";").slice(0, 2).join(";")}` : "");
const wordsLite = words
  .filter((w) => w.lv <= 6 || exIds.has(w.id))
  .map((w) => ({ s: w.s, t: w.t, py: w.py, spoken: w.spoken, ko: w.ko || shortEn(w.en), sk: w.sk, lv: w.lv, fr: w.fr }));
fs.writeFileSync(path.join(PUB, "chars-lite.json"), JSON.stringify(charsLite));
fs.writeFileSync(path.join(PUB, "words-lite.json"), JSON.stringify(wordsLite));
// 가벼운 목록에 없는 단어의 발음 (녹음 없는 단어를 음절 녹음으로 읽을 때 사용): { 단어: "he2 jie3" } (실제 읽는 성조)
const liteSet = new Set(wordsLite.map((w) => w.s));
const extraPy: Record<string, string> = {};
for (const w of words) {
  if (liteSet.has(w.s)) continue;
  extraPy[w.s] = w.py.map((p, i) => (p === "r" ? "r" : parseSyllable(p).plain.replace("ü", "v") + (w.spoken[i] ?? 0))).join(" ");
}
fs.writeFileSync(path.join(PUB, "words-py.json"), JSON.stringify(extraPy));
console.log(`  public/data: 글자 ${charsLite.length}, 단어 ${wordsLite.length}`);
