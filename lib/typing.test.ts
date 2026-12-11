import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { endsWithHangul, expectedAnswer, gradeTyping, type TypingTarget } from "./typing.ts";

const nihao: TypingTarget = { chars: "你好", py: ["nǐ", "hǎo"] };
const zhongguo: TypingTarget = { chars: "中国", py: ["zhōng", "guó"] };
const renshi: TypingTarget = { chars: "认识", py: ["rèn", "shi"], citation: [[4], [2]] };
const yuan: TypingTarget = { chars: "元", py: ["yuán"] };
const xiexie: TypingTarget = { chars: "谢谢", py: ["xiè", "xie"] };
const de: TypingTarget = { chars: "的", py: ["de"] };
const lv: TypingTarget = { chars: "绿", py: ["lǜ"] };
const buyao: TypingTarget = { chars: "不要", py: ["bù", "yào"] };

const kind = (input: string, t: TypingTarget) => gradeTyping(input, t).kind;

describe("expectedAnswer", () => {
  it("한글+숫자, 경성은 5", () => {
    assert.equal(expectedAnswer(nihao), "니3하오3");
    assert.equal(expectedAnswer(renshi), "런4스5");
    assert.equal(expectedAnswer(zhongguo, "learner"), "쭝1꿔2");
    assert.equal(expectedAnswer(zhongguo, "standard"), "중1궈2");
  });
  it("병음+숫자 (ü는 v, 儿化는 붙여서)", () => {
    assert.equal(expectedAnswer(nihao, "learner", "pinyin"), "ni3hao3");
    assert.equal(expectedAnswer(renshi, "learner", "pinyin"), "ren4shi5");
    assert.equal(expectedAnswer({ chars: "绿", py: ["lǜ"] }, "learner", "pinyin"), "lv4");
    assert.equal(expectedAnswer({ chars: "哪儿", py: ["nǎ", "r"] }, "learner", "pinyin"), "nar3");
    // 병음 예시는 그대로 쳐도 정답
    assert.equal(kind(expectedAnswer(renshi, "learner", "pinyin"), renshi), "correct");
    assert.equal(kind("lv4", { chars: "绿", py: ["lǜ"] }), "correct");
  });
});

describe("endsWithHangul", () => {
  it("끝이 한글이면 조합 중일 수 있음", () => {
    assert.equal(endsWithHangul("더"), true);
    assert.equal(endsWithHangul("니하ㅇ"), true);
    assert.equal(endsWithHangul("더5"), false);
    assert.equal(endsWithHangul("ni3"), false);
    assert.equal(endsWithHangul(""), false);
  });
});

describe("한글 입력", () => {
  it("정답", () => {
    assert.equal(kind("니3하오3", nihao), "correct");
    assert.equal(kind(" 니3 하오3 ", nihao), "correct");
    assert.equal(kind("니 3 하오 3", nihao), "correct");
    assert.equal(kind("니３하오３", nihao), "correct"); // 전각 숫자
    assert.equal(gradeTyping("니3하오3", nihao).correct, true);
  });
  it("학습용·표준 표기 둘 다", () => {
    const learner = expectedAnswer(zhongguo, "learner");
    const standard = expectedAnswer(zhongguo, "standard");
    assert.notEqual(learner, standard);
    assert.equal(kind(learner, zhongguo), "correct");
    assert.equal(kind(standard, zhongguo), "correct");
  });
  it("변조된 성조는 맞음(sandhi)", () => {
    const r = gradeTyping("니2하오3", nihao);
    assert.equal(r.kind, "sandhi");
    assert.equal(r.correct, true);
    assert.equal(r.syllables[0].verdict, "sandhi");
    assert.equal(kind("부2야오4", buyao), "sandhi");
    assert.equal(kind("뿌2야오4", buyao), "sandhi");
  });
  it("경성: 5, 0, 생략", () => {
    assert.equal(kind("런4스5", renshi), "correct");
    assert.equal(kind("런4스0", renshi), "correct");
    assert.equal(kind("런4스", renshi), "correct");
    assert.equal(kind("셰4셰", xiexie), "correct");
    assert.equal(kind("떠", de), "correct");
  });
  it("경성 자리에 본래 성조(citation)", () => {
    const r = gradeTyping("런4스2", renshi);
    assert.equal(r.kind, "citation");
    assert.equal(r.correct, true);
    assert.equal(kind("런4스3", renshi), "tone");
  });
  it("성조만 틀림", () => {
    const r = gradeTyping("니3하오4", nihao);
    assert.equal(r.kind, "tone");
    assert.equal(r.correct, false);
    assert.deepEqual(r.syllables.map((s) => s.verdict), ["ok", "wrong-tone"]);
    assert.equal(r.syllables[1].typed, 4);
  });
  it("성조를 안 침", () => {
    const r = gradeTyping("니하오", nihao);
    assert.equal(r.kind, "no-tone");
    assert.equal(r.correct, false);
  });
  it("발음 틀림: 음절 수가 맞으면 어느 음절인지", () => {
    const r = gradeTyping("니3하3", nihao);
    assert.equal(r.kind, "sound");
    assert.deepEqual(r.syllables.map((s) => s.verdict), ["ok", "wrong-sound"]);
  });
  it("발음 틀림: 음절 수가 다르면 판정 없음", () => {
    const r = gradeTyping("니3", nihao);
    assert.equal(r.kind, "sound");
    assert.deepEqual(r.syllables.map((s) => s.verdict), [null, null]);
  });
  it("여러 블록 음절 (위안)", () => {
    assert.equal(kind("위안2", yuan), "correct");
  });
  it("빈 입력", () => {
    assert.equal(kind("  ", nihao), "empty");
    assert.equal(kind("3", nihao), "empty");
  });
  it("정답 한글을 요청한 표기로 돌려줌", () => {
    assert.equal(gradeTyping("x", zhongguo, "standard").syllables[0].hangul, "중");
  });
});

describe("단어 목록 전체", () => {
  it("모든 단어가 자기 정답(한글 두 표기·병음)으로 맞음", async () => {
    const { readFile } = await import("node:fs/promises");
    const words: { s: string; py: string[]; spoken: (0 | 1 | 2 | 3 | 4)[] }[] = JSON.parse(
      await readFile(new URL("../data/words.json", import.meta.url), "utf8"),
    );
    const bad: string[] = [];
    for (const w of words) {
      const t: TypingTarget = { chars: w.s, py: w.py, spoken: w.spoken };
      for (const input of [expectedAnswer(t, "learner"), expectedAnswer(t, "standard"), w.py.join(" ")]) {
        if (gradeTyping(input, t).kind !== "correct") bad.push(`${w.s} ${input}`);
      }
    }
    assert.deepEqual(bad.slice(0, 20), []);
  });
});

describe("儿化", () => {
  const nar: TypingTarget = { chars: "哪儿", py: ["nǎ", "r"], spoken: [3, 0] };
  const yidianr: TypingTarget = { chars: "一点儿", py: ["yī", "diǎn", "r"] };
  it("앞 음절에 붙여서", () => {
    assert.equal(expectedAnswer(nar, "standard"), "날3");
    assert.equal(kind("날3", nar), "correct");
    assert.equal(kind("nǎr", nar), "correct");
    assert.equal(kind("nar3", nar), "correct");
    assert.equal(gradeTyping("날3", nar).syllables.length, 1);
  });
  it("나눠서", () => {
    assert.equal(kind("나3얼", nar), "correct");
    assert.equal(kind("na3r", nar), "correct");
    assert.equal(kind("na3 r", nar), "correct");
  });
  it("변조는 儿 앞 글자 기준", () => {
    const answer = expectedAnswer(yidianr);
    assert.match(answer, /^이1/);
    assert.equal(kind(answer.replace("이1", "이4"), yidianr), "sandhi");
  });
});

describe("병음 입력", () => {
  it("숫자", () => {
    assert.equal(kind("ni3 hao3", nihao), "correct");
    assert.equal(kind("ni3hao3", nihao), "correct");
    assert.equal(kind("Ni3Hao3", nihao), "correct");
    assert.equal(gradeTyping("ni3hao3", nihao).mode, "pinyin");
  });
  it("성조 부호", () => {
    assert.equal(kind("nǐhǎo", nihao), "correct");
    assert.equal(kind("nǐ hǎo", nihao), "correct");
    assert.equal(kind("xièxie", xiexie), "correct");
    assert.equal(kind("níhǎo", nihao), "sandhi");
  });
  it("ü 는 v, u: 로도", () => {
    assert.equal(kind("lv4", lv), "correct");
    assert.equal(kind("lu:4", lv), "correct");
    assert.equal(kind("lǜ", lv), "correct");
  });
  it("성조 없음, 틀림", () => {
    assert.equal(kind("nihao", nihao), "no-tone");
    assert.equal(kind("ni3hao4", nihao), "tone");
    assert.equal(kind("ni3hou3", nihao), "sound");
  });
});
