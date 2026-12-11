import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pinyin } from "pinyin-pro";
import type { ImeTuple } from "./ime.ts";
import { analyze, makeReaderDict, type ReaderChar, type ReaderWord } from "./reader.ts";

const dict = makeReaderDict([
  ["我", "wo3", -2, "나"],
  ["们", "men5", -3, "~들"],
  ["我们", "wo3 men5", -2.5, "우리"],
  ["去", "qu4", -2.5, "가다"],
  ["银", "yin2", -4, "은"],
  ["行", "xing2", -3, "가다; 좋다"],
  ["行", "hang2", -4, "가다; 좋다"],
  ["银行", "yin2 hang2", -3.5, "은행"],
  ["电", "dian4", -3.5],
  ["脑", "nao3", -4],
] as ImeTuple[]);
const words = new Map<string, ReaderWord>([["我们", { py: ["wǒ", "men"], ko: "우리" }]]);
const chars = new Map<string, ReaderChar>([
  ["电", { hunEum: "번개 전" }],
  ["脑", { hunEum: "뇌 뇌" }],
]);

describe("analyze", () => {
  it("단어로 나누고 뜻을 붙인다", () => {
    const t = analyze("我们去银行。", ["wǒ", "mén", "qù", "yín", "háng"], dict, words, chars);
    assert.deepEqual(
      t.map((x) => [x.s, x.py?.join(" "), x.ko]),
      [
        ["我们", "wǒ men", "우리"], // 단어 목록 병음(경성)으로
        ["去", "qù", "가다"],
        ["银行", "yín háng", "은행"],
        ["。", undefined, undefined],
      ],
    );
  });

  it("뜻 없는 여러 글자 단어는 글자마다 훈음", () => {
    const d = makeReaderDict([["电脑", "dian4 nao3", -3.5], ["电", "dian4", -3.5], ["脑", "nao3", -4]] as ImeTuple[]);
    const [t] = analyze("电脑", ["diàn", "nǎo"], d, words, chars);
    assert.equal(t.ko, undefined);
    assert.deepEqual(t.parts, [
      { s: "电", ko: "번개 전" },
      { s: "脑", ko: "뇌 뇌" },
    ]);
  });

  it("병음 수가 다르면 오류", () => {
    assert.throws(() => analyze("我们", ["wǒ"], dict, words, chars));
  });
});

describe("analyze (실제 사전)", () => {
  const path = new URL("../public/data/ime.json", import.meta.url);
  const real = fs.existsSync(path) ? makeReaderDict(JSON.parse(fs.readFileSync(path, "utf8"))) : null;
  const run = (zh: string) => {
    const all = pinyin(zh, { type: "all", toneSandhi: false }) as { pinyin: string; isZh: boolean }[];
    return analyze(zh, all.filter((x) => x.isZh).map((x) => x.pinyin), real!, new Map(), new Map());
  };

  it("다음자를 문맥으로 고른다", { skip: !real }, () => {
    const t = run("我想去银行。");
    assert.deepEqual(t.map((x) => x.s), ["我", "想", "去", "银行", "。"]);
    assert.deepEqual(t.find((x) => x.s === "银行")?.py, ["yín", "háng"]);
  });

  it("大·得 다음자 고치기", { skip: !real }, () => {
    const pyOf = (zh: string, ch: string) => run(zh).find((x) => x.s.includes(ch))?.py;
    assert.equal(pyOf("年轻人在大城市工作", "大")?.[0], "dà");
    assert.deepEqual(pyOf("我得提前准备", "得"), ["děi"]);
    assert.deepEqual(pyOf("我得到了礼物", "得")?.[1], "dào");
  });

  it("儿化는 앞 단어에 붙인다", { skip: !real }, () => {
    const t = run("有点儿辣");
    assert.deepEqual(t[0], { s: "有点儿", py: ["yǒu", "diǎn", "r"], ko: "조금, 약간 (부정적)" });
    // 儿子의 儿은 그대로
    assert.equal(run("我儿子")[1].py?.[0], "ér");
  });
});
