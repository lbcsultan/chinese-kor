/**
 * data/words.json 에 직접 작성한 내용을 더하고, 브라우저용 단어 목록을 다시 만든다 (raw/ 필요 없음).
 *   node scripts/build-extra.ts
 * - content/meanings/*.json   : 한국어 뜻
 * - content/words/phrases.txt : HSK 목록에 없는 사자성어·긴 표현
 * - content/words/places.txt  : 지명·나라
 * - content/words/topics.txt  : 인명·기관·상품·브랜드·가게·간판·표지판 → 지명과 함께 data/topics.json 으로
 * - content/words/tech.txt    : IT·보안·인공지능 같은 전문분야 용어 → data/topics.json 으로
 * build-data.ts 를 다시 돌린 뒤에도 이어서 돌려야 한다 (npm run data 가 둘 다 실행).
 */
import fs from "node:fs";
import path from "node:path";
import { pinyin as pinyinPro } from "pinyin-pro";
import { applySandhi, parseSyllable } from "../lib/pinyin.ts";
import type { CharEntry, CharLite, Topic, WordEntry } from "../lib/types.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const file = (p: string) => path.join(ROOT, p);
const json = <T>(p: string): T => JSON.parse(fs.readFileSync(file(p), "utf8"));

/** HSK 목록 밖의 단어에 붙이는 급수 값 */
const LV_EXTRA = 9;

const chars = json<CharEntry[]>("data/chars.json");
const charMap = new Map(chars.map((c) => [c.s, c]));
// ---------- 글자 바로잡기 (사전에서 자동으로 고른 값이 틀린 것) ----------
const CHAR_FIX: Record<string, Partial<CharEntry>> = {
  李: { py: ["lǐ"], tones: [3] }, // 行李(xíngli)의 경성이 대표 발음이 되어 있었음
  刘: { t: ["劉"], hun: [{ t: "劉", eum: "류", hun: "묘금도" }] },
};
const charsLite = json<CharLite[]>("public/data/chars-lite.json");
for (const [s, fix] of Object.entries(CHAR_FIX)) {
  const c = Object.assign(charMap.get(s)!, fix);
  Object.assign(charsLite.find((x) => x.s === s)!, {
    t: c.t[0] === s ? "" : c.t[0], eum: c.hun[0].eum, hun: c.hun[0].hun, py: c.py[0], tone: c.tones[0],
  });
}
fs.writeFileSync(file("data/chars.json"), JSON.stringify(chars));
fs.writeFileSync(file("public/data/chars-lite.json"), JSON.stringify(charsLite));

// 전에 더한 단어는 빼고 다시 시작 (여러 번 돌려도 같은 결과)
const words = json<WordEntry[]>("data/words.json").filter((w) => w.lv !== LV_EXTRA);
const wordMap = new Map(words.map((w) => [w.s, w]));

// ---------- 한국어 뜻 ----------
for (const f of fs.readdirSync(file("content/meanings")).filter((x) => x.endsWith(".json")).sort())
  for (const [s, ko] of Object.entries(json<Record<string, string>>(`content/meanings/${f}`))) {
    const w = wordMap.get(s);
    if (w) w.ko = ko;
    else console.warn(`단어 목록에 없음: ${s} (${f})`);
  }

// ---------- 더하는 단어 ----------
let fr = words.length;
const problems: string[] = [];

/** 병음을 사전 성조로 바꾸기: 一·不 는 변조를 적었더라도 원래 성조로 */
const citation = (ch: string, p: string) => (ch === "一" ? "yī" : ch === "不" ? "bù" : p);

/** names: 이름·상표 줄. 같은 글자의 보통 단어가 이미 있으면 그 뜻 뒤에 이름을 덧붙인다 (小米 좁쌀; 샤오미) */
function add(line: string, names = false): { s: string; note: string } {
  const [s, t, pyText, ko, sk, note = ""] = line.split("|").map((x) => x.trim());
  const hz = [...s];
  const py = pyText.split(" ").map((p, i) => citation(hz[i], p));
  if (py.length !== hz.length || [...t].length !== hz.length || [...sk].length !== hz.length) throw new Error(`글자 수가 안 맞음: ${line}`);
  // 검산: 병음은 pinyin-pro, 정자는 글자 목록과 비교해 다르면 알려 준다
  const auto = pinyinPro(s, { type: "array", toneSandhi: false });
  hz.forEach((ch, i) => {
    if (auto[i] !== py[i]) problems.push(`${s} ${ch}: ${py[i]} / pinyin-pro ${auto[i]}`);
    const c = charMap.get(ch);
    const tr = [...t][i];
    if (c && !c.t.includes(tr) && !c.hun.some((h) => h.t === tr)) problems.push(`${s} ${ch}: 정자 ${tr} / 목록 ${c.t.join("")}`);
    const eum = [...sk][i];
    if (c && c.hun.length && !c.hun.some((h) => h.eum === eum)) problems.push(`${s} ${ch}: 한자음 ${eum} / 목록 ${c.hun.map((h) => h.eum).join("")}`);
  });
  const old = wordMap.get(s);
  if (old) {
    if (!old.ko) old.ko = ko;
    else if (names && !old.ko.includes(ko.split(" (")[0])) old.ko += `; ${ko}`;
    if (process.argv.includes("--diff") && old.ko !== ko) console.log(`${s}: ${old.ko} / ${ko}`);
    if (old.py.join(" ") !== py.join(" ")) problems.push(`${s}: ${py.join(" ")} / 단어 목록 ${old.py.join(" ")}`);
    return { s, note };
  }
  const tones = py.map((p) => parseSyllable(p).tone);
  const w: WordEntry = { id: s, s, t, py, tones, spoken: applySandhi(hz, tones), ko, en: "", sk, pos: "", lv: LV_EXTRA, fr: ++fr };
  words.push(w);
  wordMap.set(s, w);
  return { s, note };
}

const lines = (p: string) => fs.readFileSync(file(p), "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));

for (const l of lines("content/words/phrases.txt")) add(l);

/** 전문분야: 이미 있는 단어에 전문 용어로서의 뜻을 덧붙인다 */
const TECH = new Set(lines("content/words/tech.txt").filter((l) => l.startsWith("==")).map((l) => l.slice(2).split("|")[0].trim()));

const topics: Topic[] = [{ id: "place", title: "지명·나라", desc: "중국의 성과 도시, 명소, 세계 나라 이름", sample: "北京", groups: [] }];
for (const l of [...lines("content/words/places.txt"), ...lines("content/words/topics.txt"), ...lines("content/words/tech.txt")]) {
  const cells = l.replace(/^=+/, "").split("|").map((x) => x.trim());
  if (l.startsWith("==")) topics.push({ id: cells[0], title: cells[1], desc: cells[2], sample: cells[3], groups: [] });
  else if (l.startsWith("=")) topics[topics.length - 1].groups.push({ id: cells[0], title: cells[1], desc: cells[2], items: [] });
  else {
    // 한 글자 항목은 글자 목록에 이미 있으므로 메모만
    const one = [...cells[0]].length === 1;
    if (one && !charMap.has(cells[0])) throw new Error(`글자 목록에 없음: ${l}`);
    topics[topics.length - 1].groups.at(-1)!.items.push(one ? { s: cells[0], note: cells[1] } : add(l, TECH.has(topics.at(-1)!.id) || topics.at(-1)!.id === "brand" || (topics.at(-1)!.id === "person" && topics.at(-1)!.groups.at(-1)!.id !== "title")));
  }
}
/** 단어 → 들어 있는 분류 */
const topicsOf = new Map<string, string[]>();
for (const t of topics)
  for (const { s } of t.groups.flatMap((g) => g.items)) {
    if ([...s].length === 1) continue;
    const at = topicsOf.get(s) ?? [];
    if (at.includes(t.id)) problems.push(`${s}: ${t.title} 안에 두 번`);
    else topicsOf.set(s, [...at, t.id]);
  }

fs.writeFileSync(file("data/words.json"), JSON.stringify(words));
fs.writeFileSync(file("data/topics.json"), JSON.stringify(topics));

// ---------- 브라우저용 단어 목록 ----------
const exIds = new Set(chars.flatMap((c) => c.words.slice(0, 3)));
const shortEn = (en: string) => (en ? `(영) ${en.split(";").slice(0, 2).join(";")}` : "");
const lite = words
  .filter((w) => w.lv <= 6 || w.lv === LV_EXTRA || exIds.has(w.id) || [...w.s].length >= 4 || topicsOf.has(w.s))
  .map((w) => ({
    s: w.s, t: w.t, py: w.py, spoken: w.spoken, ko: w.ko || shortEn(w.en), sk: w.sk, lv: w.lv, fr: w.fr,
    ...(w.pos?.startsWith("Adj") ? { a: 1 } : {}),
    ...(topicsOf.has(w.s) ? { tp: topicsOf.get(w.s) } : {}),
  }));
fs.writeFileSync(file("public/data/words-lite.json"), JSON.stringify(lite));

console.log({ words: words.length, extra: words.filter((w) => w.lv === LV_EXTRA).length, topics: topicsOf.size, lite: lite.length });
if (problems.length) console.log(`확인할 것 ${problems.length}개\n` + problems.join("\n"));
