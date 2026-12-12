import { test } from "node:test";
import assert from "node:assert/strict";
import { charQuestion, randomCharQuestion, wordQuestion } from "./quiz.ts";
import { gradeTyping } from "./typing.ts";
import type { CharLite, WordLite } from "./types.ts";

const ch = (s: string, py: string, tone: 0 | 1 | 2 | 3 | 4, rank: number): CharLite => ({
  s, t: "", eum: "", hun: "", py, tone, rank, tier: 1, st: "same", kw: 0,
});

const pool: CharLite[] = [
  ch("妈", "mā", 1, 10), ch("麻", "má", 2, 20), ch("马", "mǎ", 3, 30), ch("骂", "mà", 4, 40),
  ch("吗", "ma", 0, 5), ch("码", "mǎ", 3, 50), ch("学", "xué", 2, 15), ch("你", "nǐ", 3, 3),
  ch("好", "hǎo", 3, 4), ch("大", "dà", 4, 6), ch("小", "xiǎo", 3, 7), ch("中", "zhōng", 1, 8),
];

test("pinyin-to-char: 같은 발음·성조 글자는 보기에 넣지 않음", () => {
  const ma3 = pool[2];
  for (let n = 0; n < 50; n++) {
    const q = charQuestion(ma3, pool, "pinyin-to-char", "learner")!;
    assert.equal(q.promptKind, "pron");
    assert.deepEqual(q.promptPy, ["mǎ"]);
    assert.equal(q.choices.length, 4);
    assert.ok(q.choices.some((c) => c.id === "马"));
    assert.ok(!q.choices.some((c) => c.id === "码"), "码 mǎ는 정답과 발음이 같음");
    assert.equal(new Set(q.choices.map((c) => c.id)).size, 4);
  }
});

test("char-to-type: 한글·병음 어느 쪽으로 쳐도 채점", () => {
  const q = charQuestion(pool[6], pool, "char-to-type", "learner")!;
  assert.equal(q.choices.length, 0);
  assert.ok(q.typing);
  assert.equal(gradeTyping("xue2", q.typing).correct, true);
  assert.equal(gradeTyping("xué", q.typing).correct, true);
  assert.equal(gradeTyping("쉐2", q.typing).correct, true);
  assert.equal(gradeTyping("xue3", q.typing).kind, "tone");
  assert.equal(gradeTyping("xue", q.typing).kind, "no-tone");
});

test("word-to-type: 변조된 성조도 맞음", () => {
  const w: WordLite = { s: "你好", t: "", py: ["nǐ", "hǎo"], spoken: [2, 3], ko: "안녕하세요", sk: null, lv: 1, fr: 1 };
  const q = wordQuestion(w, [w], "word-to-type")!;
  assert.equal(gradeTyping("ni3hao3", q.typing!).kind, "correct");
  assert.equal(gradeTyping("ni2hao3", q.typing!).kind, "sandhi");
});

test("직접 입력 문제는 옵션을 켰을 때만", () => {
  const c = pool[6];
  for (let n = 0; n < 40; n++) {
    assert.notEqual(randomCharQuestion(c, pool, "learner")!.kind, "char-to-type");
  }
  const others = ["char-to-hun", "char-to-pron", "char-to-hanja", "hun-to-char", "pinyin-to-char"] as const;
  assert.equal(randomCharQuestion(c, pool, "learner", [...others], { typing: true })!.kind, "char-to-type");
});
