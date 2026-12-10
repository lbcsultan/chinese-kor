/**
 * content/sentences/*.json (문장 원본)을 검사하고 단어 단위로 나눠 data/sentences.json 을 만든다.
 *   node scripts/build-sentences.ts          검사 + 생성 (오류가 있으면 생성하지 않음)
 *   node scripts/build-sentences.ts --quiet  경고는 개수만
 */
import fs from "node:fs";
import path from "node:path";
import { buildSentence, makeSegDict, type BuildIssue, type CharInfo, type Sentence, type SentenceSource, type WordInfo } from "../lib/sentences.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "content", "sentences");
const quiet = process.argv.includes("--quiet");

const wordsJson: { s: string; py: string[]; fr: number; ko: string }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/words.json"), "utf8"));
const charsJson: { s: string; py: string[]; rank: number }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/chars.json"), "utf8"));
const words = new Map<string, WordInfo>(wordsJson.map((w) => [w.s, { py: w.py, ko: w.ko || undefined }]));
const seg = makeSegDict(JSON.parse(fs.readFileSync(path.join(ROOT, "data/seg-dict.json"), "utf8")), words);
const chars = new Map<string, CharInfo>(charsJson.map((c) => [c.s, { py: c.py, rank: c.rank }]));

const sentences: Sentence[] = [];
const issues: BuildIssue[] = [];
const ids = new Set<string>();

for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith(".json")).sort()) {
  const list: SentenceSource[] = JSON.parse(fs.readFileSync(path.join(SRC, file), "utf8"));
  for (const src of list) {
    if (ids.has(src.id)) {
      issues.push({ id: src.id, level: "error", msg: `id 중복 (${file})` });
      continue;
    }
    ids.add(src.id);
    const r = buildSentence(src, words, chars, seg);
    issues.push(...r.issues);
    if (r.sentence) sentences.push(r.sentence);
  }
}

const errors = issues.filter((x) => x.level === "error");
const warns = issues.filter((x) => x.level === "warn");
for (const x of errors) console.error(`오류 ${x.id}: ${x.msg}`);
if (!quiet) for (const x of warns) console.warn(`경고 ${x.id}: ${x.msg}`);

const tokenCount = sentences.reduce((n, s) => n + s.tokens.filter((t) => t.py).length, 0);
const inDict = sentences.reduce((n, s) => n + s.tokens.filter((t) => t.py && t.ko).length, 0);
console.log(`문장 ${sentences.length}개, 단어 토큰 ${tokenCount}개 (뜻 있음 ${inDict}), 오류 ${errors.length}, 경고 ${warns.length}`);

if (errors.length) {
  console.error("오류가 있어 data/sentences.json 을 만들지 않았습니다.");
  process.exit(1);
}
sentences.sort((a, b) => a.rank - b.rank);
fs.writeFileSync(path.join(ROOT, "data", "sentences.json"), JSON.stringify(sentences));
console.log("data/sentences.json 저장");
