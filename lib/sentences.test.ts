import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSentence, makeSegDict, segment, type CharInfo, type SentenceSource, type WordInfo } from "./sentences.ts";

const words = new Map<string, WordInfo>([
  ["高兴", { py: ["gāo", "xìng"], ko: "기쁘다" }],
  ["还是", { py: ["hái", "shì"], ko: "아니면" }],
]);
const seg = makeSegDict(
  {
    你: [-2.5, []], 好: [-2.6, []], 我: [-2, []], 很: [-2.6, []], 高: [-3, []], 兴: [-4, []], 还: [-2.8, []], 是: [-1.8, []],
    你好: [-4.3, ["ni3 hao3"]],
    很高: [-4.5, ["hen3 gao1"]],
    高兴: [-3.8, ["gao1 xing4"]],
    还是: [-3, []], // 읽기는 HSK 단어에서 (hái shì)
  },
  words,
);
const chars = new Map<string, CharInfo>(
  [
    ["你", ["nǐ"], 10], ["好", ["hǎo", "hào"], 20], ["我", ["wǒ"], 5], ["很", ["hěn"], 30], ["高", ["gāo"], 40],
    ["兴", ["xìng", "xīng"], 300], ["还", ["hái", "huán"], 50], ["是", ["shì"], 2],
  ].map(([s, py, rank]) => [s as string, { py: py as string[], rank: rank as number }]),
);

const src = (over: Partial<SentenceSource>): SentenceSource => ({
  id: "t", title: "t", theme: "t", zh: "你好，我很高兴。", py: "nǐ hǎo wǒ hěn gāo xìng", ko: "안녕, 나는 기뻐.", src: "test", ...over,
});

describe("segment", () => {
  it("빈도가 높은 나누기", () => {
    // 很高(-4.5)+兴(-4) = 8.5 보다 很(-2.6)+高兴(-3.8) = 6.4 가 낫다
    assert.deepEqual(segment([..."你好我很高兴"], ["nǐ", "hǎo", "wǒ", "hěn", "gāo", "xìng"], seg), [2, 1, 1, 2]);
  });
  it("儿(r)은 따로 떨어지지 않고 앞 단어에 붙음", () => {
    const lens = segment([..."画画儿"], ["huà", "huà", "r"], seg);
    assert.equal(lens[lens.length - 1] >= 2, true);
  });
  it("읽기가 다르면 그 단어를 쓰지 않음", () => {
    assert.deepEqual(segment([..."还是"], ["hái", "shì"], seg), [2]);
    assert.deepEqual(segment([..."还是"], ["huán", "shì"], seg), [1, 1]);
  });
});

describe("buildSentence", () => {
  it("토큰·문장부호·뜻·순위", () => {
    const { sentence, issues } = buildSentence(src({}), words, chars, seg);
    assert.deepEqual(issues, []);
    assert.deepEqual(
      sentence!.tokens.map((t) => t.s),
      ["你好", "，", "我", "很", "高兴", "。"],
    );
    assert.deepEqual(sentence!.tokens[4], { s: "高兴", py: ["gāo", "xìng"], ko: "기쁘다" });
    assert.equal(sentence!.rank, 300);
  });
  it("숫자 병음도 받음", () => {
    const { sentence } = buildSentence(src({ py: "ni3 hao3 wo3 hen3 gao1 xing4" }), words, chars, seg);
    assert.deepEqual(sentence!.tokens[0].py, ["ni3", "hao3"]);
  });
  it("gloss가 사전 뜻보다 우선", () => {
    const { sentence } = buildSentence(src({ gloss: { 高兴: "반갑다" } }), words, chars, seg);
    assert.equal(sentence!.tokens[4].ko, "반갑다");
  });
  it("seg로 직접 나누기", () => {
    const { sentence } = buildSentence(src({ seg: "你|好|我|很|高|兴" }), words, chars, seg);
    assert.deepEqual(sentence!.tokens.filter((t) => t.py).map((t) => t.s), ["你", "好", "我", "很", "高", "兴"]);
    const bad = buildSentence(src({ seg: "你好|我" }), words, chars, seg);
    assert.equal(bad.sentence, null);
  });
  it("오류: 병음 수, 3,000자 밖, 읽을 수 없는 병음", () => {
    assert.match(buildSentence(src({ py: "nǐ hǎo" }), words, chars, seg).issues[0].msg, /병음 2개/);
    assert.match(buildSentence(src({ zh: "你好鑫", py: "nǐ hǎo xīn" }), words, chars, seg).issues[0].msg, /3,000자 밖/);
    assert.match(buildSentence(src({ py: "nǐ hǎo wǒ hěn gāo xxx" }), words, chars, seg).issues[0].msg, /읽을 수 없는/);
  });
  it("경고: 글자에 없는 음, 다른 성조", () => {
    const r1 = buildSentence(src({ py: "nǐ hǎo wǒ hěn gāo shì" }), words, chars, seg);
    assert.ok(r1.issues.some((x) => x.level === "warn" && /글자 음/.test(x.msg)));
    const r2 = buildSentence(src({ py: "ní hǎo wǒ hěn gāo xìng" }), words, chars, seg);
    assert.ok(r2.issues.some((x) => x.level === "warn" && /성조/.test(x.msg)));
    // 경성은 경고 없음
    const r3 = buildSentence(src({ py: "nǐ hao wǒ hěn gāo xìng" }), words, chars, seg);
    assert.deepEqual(r3.issues, []);
  });
});
