/**
 * 자유 입력 사전 public/data/ime.json 을 만든다 (raw/ 필요 없음, data/ 의 파일로).
 *   node scripts/build-ime-dict.ts
 * 형식: [글자, 숫자 병음, log10 빈도, 한국어 뜻?][] — lib/ime.ts 의 makeImeTuples / buildImeDict
 */
import fs from "node:fs";
import path from "node:path";
import { makeImeTuples } from "../lib/ime.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const tuples = makeImeTuples(read("data/seg-dict.json"), read("data/words.json"), read("data/chars.json"));
const out = path.join(ROOT, "public/data/ime.json");
fs.writeFileSync(out, JSON.stringify(tuples));
console.log(`ime: ${tuples.length}줄, ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
