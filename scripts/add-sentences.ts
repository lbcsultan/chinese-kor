/**
 * 새 문장 초안(TSV)에 병음을 붙여 문장 원본(JSON)으로 만든다.
 *   node scripts/add-sentences.ts <초안.tsv> <content/sentences/이름.json>
 *
 * 초안 한 줄: id <TAB> 주제 <TAB> 제목 <TAB> 중국어 <TAB> 한국어 [<TAB> 고칠 병음 [<TAB> 단어 나누기]]
 * 단어 나누기: "我|请|你|再|说" 처럼 직접 정할 때 (원본의 seg)
 * 고칠 병음: "长得=zhǎng de; 还=huán" 처럼 글자(단어)=병음. 문장 안의 모든 같은 글자(단어)에 적용
 *
 * 병음 정하기
 * 1. pinyin-pro(문맥으로 다음자를 고름, 변조는 끔)로 한자마다 병음
 * 2. 단어로 나눈 뒤 HSK 단어 목록에 있는 단어는 그 병음으로 (朋友 péng you 처럼 경성 표기를 맞춤)
 * 3. 초안의 "고칠 병음"을 덮어씀
 * 마지막으로 다음자의 읽기를 표로 찍어 사람이 확인하게 한다. 검사는 npm run sentences.
 */
import fs from "node:fs";
import path from "node:path";
import { pinyin } from "pinyin-pro";
import { isHanzi, makeSegDict, segment, type SentenceSource, type WordInfo } from "../lib/sentences.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const [inFile, outFile] = process.argv.slice(2);
if (!inFile || !outFile) {
  console.error("사용법: node scripts/add-sentences.ts <초안.tsv> <출력.json>");
  process.exit(1);
}

const wordsJson: { s: string; py: string[] }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/words.json"), "utf8"));
const charsJson: { s: string; py: string[] }[] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/chars.json"), "utf8"));
const words = new Map<string, WordInfo>(wordsJson.map((w) => [w.s, { py: w.py }]));
const seg = makeSegDict(JSON.parse(fs.readFileSync(path.join(ROOT, "data/seg-dict.json"), "utf8")), words);
const poly = new Set(charsJson.filter((c) => c.py.length > 1).map((c) => c.s));

const out: SentenceSource[] = [];
const report: string[] = [];
for (const [n, line] of fs.readFileSync(inFile, "utf8").split(/\r?\n/).entries()) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [id, theme, title, zh, ko, fix, segFix] = line.split("\t").map((x) => x?.trim());
  if (!ko) throw new Error(`${n + 1}행: 칸이 모자람: ${line}`);
  const hanzi = [...zh].filter(isHanzi);

  // 1. pinyin-pro
  const all = pinyin(zh, { type: "all", toneSandhi: false }) as { origin: string; pinyin: string; isZh: boolean }[];
  let py = all.filter((x) => x.isZh).map((x) => x.pinyin);
  if (py.length !== hanzi.length) throw new Error(`${id}: 병음 수가 맞지 않음`);

  // 2. 단어 목록의 병음으로
  let start = 0;
  for (const run of zh.split(/[^\p{Script=Han}]+/u).filter(Boolean)) {
    const len = [...run].length;
    let p = start;
    for (const l of segment(hanzi.slice(start, start + len), py.slice(start, start + len), seg)) {
      const w = words.get(hanzi.slice(p, p + l).join(""));
      if (w && l > 1 && w.py.length === l && !w.py.includes("r")) py = [...py.slice(0, p), ...w.py, ...py.slice(p + l)];
      p += l;
    }
    start += len;
  }

  // 3. 고칠 병음
  for (const f of (fix ?? "").split(";").map((x) => x.trim()).filter(Boolean)) {
    const [k, v] = f.split("=").map((x) => x.trim());
    const kh = [...k];
    const vs = v.split(/\s+/);
    if (kh.length !== vs.length) throw new Error(`${id}: 고칠 병음 글자 수가 다름: ${f}`);
    let found = false;
    for (let i = 0; i + kh.length <= hanzi.length; i++) {
      if (hanzi.slice(i, i + kh.length).join("") === k) {
        py = [...py.slice(0, i), ...vs, ...py.slice(i + kh.length)];
        found = true;
      }
    }
    if (!found) throw new Error(`${id}: 고칠 병음의 "${k}"가 문장에 없음`);
  }

  const polys = hanzi.map((h, i) => (poly.has(h) ? `${h}${py[i]}` : "")).filter(Boolean);
  if (polys.length) report.push(`${id}\t${zh}\t${polys.join(" ")}`);
  out.push({ id, title, theme, zh, py: py.join(" "), ko, ...(segFix ? { seg: segFix } : {}), src: "claude" });
}

fs.writeFileSync(outFile, "[\n" + out.map((s) => "  " + JSON.stringify(s)).join(",\n") + "\n]\n");
console.log(report.join("\n"));
console.error(`${out.length}문장 → ${outFile}`);
