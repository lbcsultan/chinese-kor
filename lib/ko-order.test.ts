import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pinyin } from "pinyin-pro";
import { adnominal, conditional, eo, josa, past, polite } from "./ko-conj.ts";
import { koreanOrder, unknownWords } from "./ko-order.ts";
import { analyze, makeReaderDict, type ReaderWord } from "./reader.ts";

describe("한국어 활용", () => {
  it("해요체", () => {
    const cases: [string, string][] = [["가다", "가요"], ["먹다", "먹어요"], ["하다", "해요"], ["춥다", "추워요"], ["모르다", "몰라요"], ["듣다", "들어요"], ["마시다", "마셔요"], ["바쁘다", "바빠요"], ["쓰다", "써요"], ["입다", "입어요"], ["돕다", "도와요"], ["어떻다", "어때요"]];
    for (const [ko, want] of cases) assert.equal(polite({ ko }), want);
  });
  it("지난 일·꾸밈·조건", () => {
    assert.equal(past("가다"), "갔다");
    assert.equal(eo("비가 오다"), "비가 와");
    assert.equal(adnominal({ ko: "만들다" }), "만드는");
    assert.equal(adnominal({ ko: "비싸다", adj: true }), "비싼");
    assert.equal(conditional({ ko: "만들다" }), "만들면");
    assert.equal(conditional({ ko: "춥다" }), "추우면");
  });
  it("조사", () => {
    assert.equal(josa("책", "을", "를"), "책을");
    assert.equal(josa("커피", "을", "를"), "커피를");
  });
});

describe("koreanOrder (실제 사전)", () => {
  const read = (p: string) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
  const dict = makeReaderDict(read("../public/data/ime.json"));
  const lite: { s: string; py: string[]; ko: string; a?: 1 }[] = read("../public/data/words-lite.json");
  const words = new Map<string, ReaderWord>(lite.map((w) => [w.s, { py: w.py, ko: w.ko }]));
  const adj = new Set(lite.filter((w) => w.a).map((w) => w.s));
  const look = (s: string) => {
    const ko = words.get(s)?.ko || dict.ko.get(s);
    return { ko, adj: adj.has(s), known: words.has(s) || ([...s].length > 1 && !!ko && !ko.startsWith("(영)")) };
  };
  const read1 = (zh: string) => {
    const all = pinyin(zh, { type: "all", toneSandhi: false }) as { pinyin: string; isZh: boolean }[];
    const tokens = analyze(zh, all.filter((x) => x.isZh).map((x) => x.pinyin), dict, words, new Map());
    return tokens.map((t) => ({ s: t.s, ko: t.ko, punct: !t.py }));
  };
  const run = (zh: string) => koreanOrder(read1(zh), look);
  const cases: [string, string][] = [
    ["我在学校学习汉语。", "나는 학교에서 중국어를 공부해요."],
    ["我想去银行取钱。", "나는 은행에 가서 돈을 찾고 싶어요."],
    ["我还没看邮件。", "나는 아직 우편물을 보지 않았어요."],
    ["别迟到。", "지각하지 마세요."],
    ["我哥哥比我大三岁。", "내 형은 나보다 세 살 커요."],
    ["我的生日是十月九号。", "내 생일은 10월 9일이에요."],
    ["请给我一张发票。", "나에게 영수증 한 장을 주세요."],
    ["我们去餐厅点了三个菜和一个汤。", "우리는 식당에 가서 요리 세 개와 국 하나를 주문했어요."],
    ["虽然很累，但是我很开心。", "아주 피곤하지만, 나는 아주 즐거워요."],
    ["我从来没去过日本。", "나는 지금까지 일본에 간 적이 없어요."],
  ];
  for (const [zh, ko] of cases) it(zh, () => assert.equal(run(zh), ko));

  it("뜻을 모르는 단어를 알려 준다", () => {
    assert.deepEqual(unknownWords(read1("我每天去学校，看了一个电影。"), look), []);
    assert.deepEqual(unknownWords(read1("我昨天吃了螺蛳粉。"), look), ["螺蛳粉"]);
  });

  it("어떤 순서로 섞여 있어도 오류 없이 글자를 돌려준다", () => {
    const all = (read("../data/sentences.json") as { tokens: { s: string; py: string[] }[] }[]).flatMap((s) => s.tokens);
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
    for (let i = 0; i < 3000; i++) {
      const t = Array.from({ length: 1 + (i % 12) }, () => all[next() % all.length]);
      const ko = koreanOrder(t.map((x) => ({ s: x.s, ko: look(x.s).ko, punct: !x.py })), look);
      assert.doesNotMatch(ko, /undefined|NaN|\u0000/);
    }
  });
});
