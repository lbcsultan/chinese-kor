import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildImeDict, candidates, convert, makeImeTuples } from "./ime.ts";
import { parseSyllable, syllableToHangul, type HangulStyle } from "./pinyin.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const seg = read("data/seg-dict.json");
const words: { s: string; py: string[]; ko?: string }[] = read("data/words.json");
const chars: { s: string; py: string[] }[] = read("data/chars.json");
const dict = buildImeDict(makeImeTuples(seg, words, chars));

const text = (q: string) => convert(q, dict).segments.map((s) => s.text).join("");
const first = (q: string) => candidates(q, dict)[0]?.text;
const has = (q: string, w: string) => candidates(q, dict).some((c) => c.text === w);

describe("한글 입력", () => {
  it("성조 숫자 있음·없음", () => {
    assert.equal(first("니3하오3"), "你好");
    assert.equal(first("니하오"), "你好");
    assert.equal(first("워3먼5"), "我们");
    assert.equal(first("쩌4거5"), "这个");
  });
  it("학습용·표준 표기", () => {
    assert.equal(first("쭝1꿔2"), "中国");
    assert.equal(first("중1궈2"), "中国");
  });
  it("실제로 읽는 성조, 경성 자리의 본래 성조", () => {
    assert.equal(first("니2하오3"), "你好");
    assert.equal(first("런4스2"), "认识");
  });
  it("동음이의어는 후보로", () => {
    for (const w of ["他们", "她们", "它们"]) assert.ok(has("타1먼5", w), w);
  });
  it("성조 숫자가 음절 끝을 정함: 짜이4 = zai4, 짜4이4 = za4 yi4", () => {
    assert.equal(first("짜이4"), "在");
    assert.ok(candidates("짜4이4", dict).every((c) => !c.py[0]?.startsWith("zài")));
  });
  it("儿化: 붙여서·나눠서", () => {
    assert.equal(first("날3"), "哪儿");
    assert.equal(first("나3얼"), "哪儿");
  });
  it("성조가 다르면 그 단어는 후보에서 빠짐", () => {
    assert.ok(!has("니4하오4", "你好"));
  });
});

describe("병음 입력", () => {
  it("숫자·부호·없음", () => {
    assert.equal(first("zhong1guo2"), "中国");
    assert.equal(first("zhōngguó"), "中国");
    assert.equal(first("nihao"), "你好");
  });
  it("儿化 nar3 / na3r", () => {
    assert.equal(first("nar3"), "哪儿");
    assert.equal(first("na3r"), "哪儿");
  });
  it("아포스트로피로 음절 나누기", () => {
    assert.equal(first("xi'an"), "西安");
    assert.equal(first("xian1"), "先");
  });
});

describe("문장", () => {
  it("이어 친 단어를 한꺼번에", () => {
    assert.equal(text("워3샹3취4베이3징1"), "我想去北京");
    assert.equal(text("워샹취베이징"), "我想去北京");
    assert.equal(text("워 아이 니"), "我爱你");
  });
  it("문장 부호", () => {
    assert.equal(text("니3하오3,워3헌3하오3."), "你好，我很好。");
  });
  it("못 바꾼 나머지", () => {
    const r = convert("니3하오3ㅋㅋ", dict);
    assert.equal(r.segments.map((s) => s.text).join(""), "你好");
    assert.equal(r.rest, "ㅋㅋ");
  });
  it("후보를 고르면 바뀌는 범위", () => {
    const q = "니3하오3 워3";
    const cs = candidates(q, dict);
    assert.equal(cs[0].text, "你好我");
    assert.equal(cs[0].consumed, q.length);
    assert.equal(cs.find((c) => c.text === "你好")?.consumed, "니3하오3 ".length); // 뒤 띄어쓰기까지
  });
  it("배운 글자 올리기 (boost)", () => {
    const base = candidates("타1", dict)[0].text;
    const other = candidates("타1", dict).find((c) => c.text !== base)!.text;
    assert.equal(candidates("타1", dict, { boost: (w) => (w === other ? 5 : 0) })[0].text, other);
  });
});

describe("정확도 (HSK 2자 이상 단어, 자주 쓰는 말일수록 크게)", () => {
  const known = new Set(chars.map((c) => c.s));
  const list = words.filter((w) => [...w.s].length >= 2 && !w.py.includes("r") && [...w.s].every((h) => known.has(h)));
  const measure = (style: HangulStyle, tone: boolean) => {
    let tot = 0;
    let hit = 0;
    for (const w of list) {
      const q = w.py
        .map((p) => {
          const s = parseSyllable(p);
          return syllableToHangul(s.plain, style) + (tone ? (s.tone === 0 ? 5 : s.tone) : "");
        })
        .join("");
      const f = Math.pow(10, seg[w.s]?.[0] ?? -6.5);
      tot += f;
      if (candidates(q, dict, { limit: 1 })[0]?.text === w.s) hit += f;
    }
    return hit / tot;
  };
  for (const style of ["learner", "standard"] as const) {
    it(`${style}: 성조 있음 1순위 97% 이상, 없음 88% 이상`, (t) => {
      const withTone = measure(style, true);
      const noTone = measure(style, false);
      t.diagnostic(`${style} 성조 있음 ${(withTone * 100).toFixed(1)}%, 없음 ${(noTone * 100).toFixed(1)}%`);
      assert.ok(withTone >= 0.97, String(withTone));
      assert.ok(noTone >= 0.88, String(noTone));
    });
  }
});
