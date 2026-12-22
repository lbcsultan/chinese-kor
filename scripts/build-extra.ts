/**
 * data/words.json 에 직접 작성한 내용을 더하고, 브라우저용 단어 목록을 다시 만든다 (raw/ 필요 없음).
 *   node scripts/build-extra.ts
 * - content/meanings/*.json   : 한국어 뜻
 * - content/words/phrases.txt : HSK 목록에 없는 사자성어·긴 표현
 * - content/words/places.txt  : 도시·성·나라 이름 → data/places.json 도 만든다
 * build-data.ts 를 다시 돌린 뒤에도 이어서 돌려야 한다 (npm run data 가 둘 다 실행).
 */
import fs from "node:fs";
import path from "node:path";
import { pinyin as pinyinPro } from "pinyin-pro";
import { applySandhi, parseSyllable } from "../lib/pinyin.ts";
import type { CharEntry, PlaceGroup, WordEntry } from "../lib/types.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const file = (p: string) => path.join(ROOT, p);
const json = <T>(p: string): T => JSON.parse(fs.readFileSync(file(p), "utf8"));

/** HSK 목록 밖의 단어에 붙이는 급수 값 */
const LV_EXTRA = 9;

const chars = json<CharEntry[]>("data/chars.json");
const charMap = new Map(chars.map((c) => [c.s, c]));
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

function add(line: string): { s: string; note: string } {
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

const places: PlaceGroup[] = [];
for (const l of lines("content/words/places.txt")) {
  if (l.startsWith("=")) {
    const [id, title, desc] = l.slice(1).split("|").map((x) => x.trim());
    places.push({ id, title, desc, items: [] });
  } else places[places.length - 1].items.push(add(l));
}
const placeSet = new Set(places.flatMap((g) => g.items.map((i) => i.s)));

fs.writeFileSync(file("data/words.json"), JSON.stringify(words));
fs.writeFileSync(file("data/places.json"), JSON.stringify(places));

// ---------- 브라우저용 단어 목록 ----------
const exIds = new Set(chars.flatMap((c) => c.words.slice(0, 3)));
const shortEn = (en: string) => (en ? `(영) ${en.split(";").slice(0, 2).join(";")}` : "");
const lite = words
  .filter((w) => w.lv <= 6 || w.lv === LV_EXTRA || exIds.has(w.id) || [...w.s].length >= 4)
  .map((w) => ({
    s: w.s, t: w.t, py: w.py, spoken: w.spoken, ko: w.ko || shortEn(w.en), sk: w.sk, lv: w.lv, fr: w.fr,
    ...(placeSet.has(w.s) ? { pl: 1 } : {}),
  }));
fs.writeFileSync(file("public/data/words-lite.json"), JSON.stringify(lite));

console.log({ words: words.length, extra: words.filter((w) => w.lv === LV_EXTRA).length, places: placeSet.size, lite: lite.length });
if (problems.length) console.log(`확인할 것 ${problems.length}개\n` + problems.join("\n"));
