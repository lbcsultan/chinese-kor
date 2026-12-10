/**
 * 원천 데이터를 raw/ 에 내려받는다. 출처와 라이선스는 docs/DATA-SOURCES.md 참고.
 *   node scripts/fetch-raw.ts
 * Unihan.zip 은 내려받은 뒤 raw/unihan/ 에 압축을 풀어야 한다.
 */
import fs from "node:fs";
import path from "node:path";

const RAW = path.resolve(import.meta.dirname, "..", "raw");
fs.mkdirSync(RAW, { recursive: true });

const GH = "https://raw.githubusercontent.com";
const files: [string, string][] = [
  ["hsk30-expanded.csv", `${GH}/ivankra/hsk30/HEAD/hsk30-expanded.csv`],
  ["hsk30-chars.csv", `${GH}/ivankra/hsk30/HEAD/hsk30-chars.csv`],
  ["hanja.txt", `${GH}/libhangul/libhangul/HEAD/data/hanja/hanja.txt`],
  ["large_zh.msgpack.gz", `${GH}/rspeer/wordfreq/master/wordfreq/data/large_zh.msgpack.gz`],
  ["cedict.txt.gz", "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz"],
  ["Unihan.zip", "https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip"],
];

for (const [name, url] of files) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  fs.writeFileSync(path.join(RAW, name), Buffer.from(await res.arrayBuffer()));
  console.log("saved", name);
}
console.log("Unihan.zip 을 raw/unihan/ 에 압축 해제하세요.");
