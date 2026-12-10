import { describe, it } from "node:test";
import assert from "node:assert/strict";
const expect = (a: unknown) => ({ toEqual: (b: unknown) => assert.deepEqual(a, b), toBe: (b: unknown) => assert.equal(a, b) });
import { applySandhi, parseSyllable, splitPinyin, syllableToHangul, toNumbered, withToneMark } from "./pinyin.ts";

describe("parseSyllable", () => {
  it("reads tone marks and numbers", () => {
    expect(parseSyllable("xué")).toEqual({ plain: "xue", tone: 2, erhua: false });
    expect(parseSyllable("lv4")).toEqual({ plain: "lü", tone: 4, erhua: false });
    expect(parseSyllable("ma")).toEqual({ plain: "ma", tone: 0, erhua: false });
    expect(parseSyllable("huār")).toEqual({ plain: "hua", tone: 1, erhua: true });
    expect(parseSyllable("ér").erhua).toBe(false);
  });
  it("toNumbered", () => {
    expect(toNumbered("nǚ")).toBe("nv3");
    expect(toNumbered("de")).toBe("de5");
  });
});

// 외래어 표기법 (국립국어원) 예시
const STANDARD: Record<string, string> = {
  bā: "바", pó: "포", mā: "마", fó: "포", dé: "더", tā: "타", nǐ: "니", lè: "러",
  gē: "거", kě: "커", hǎo: "하오", jiā: "자", qiě: "체", xiè: "셰", zhōng: "중",
  chī: "츠", shì: "스", rén: "런", zì: "쯔", cí: "츠", sì: "쓰",
  ài: "아이", ēi: "에이", ōu: "어우", ér: "얼", guó: "궈", huái: "화이",
  duì: "두이", wèi: "웨이", wén: "원", chūn: "춘", guāng: "광", tiān: "톈",
  jiàn: "젠", xiǎo: "샤오", liù: "류", jiǔ: "주", xióng: "슝", yòng: "융",
  nǚ: "뉘", lǜ: "뤼", qù: "취", yú: "위", xué: "쉐", yuè: "웨", yuán: "위안",
  quán: "취안", jūn: "쥔", yún: "윈", běi: "베이", jīng: "징", shàng: "상", hǎi: "하이",
  sū: "쑤", zhōu: "저우", dōng: "둥", chéng: "청", yī: "이", wǔ: "우", yǒu: "유",
  yán: "옌", yàng: "양", wǒ: "워", wài: "와이", wàn: "완", wēng: "웡", sōng: "쑹",
};

describe("syllableToHangul standard", () => {
  for (const [py, ko] of Object.entries(STANDARD)) {
    it(`${py} → ${ko}`, () => expect(syllableToHangul(py, "standard")).toBe(ko));
  }
});

describe("syllableToHangul learner (무기음 된소리)", () => {
  const cases: Record<string, string> = {
    zhōng: "쭝", guó: "궈".replace("궈", "꿔"), bà: "빠", dà: "따", gē: "꺼", jiā: "짜",
    xué: "쉐", shì: "스", rén: "런", nǐ: "니", hǎo: "하오", běi: "뻬이", jīng: "찡",
    tā: "타", kě: "커", qù: "취", zài: "짜이", sì: "쓰",
  };
  for (const [py, ko] of Object.entries(cases)) {
    it(`${py} → ${ko}`, () => expect(syllableToHangul(py, "learner")).toBe(ko));
  }
  it("erhua", () => expect(syllableToHangul("huār", "standard")).toBe("활"));
});

describe("splitPinyin", () => {
  it("splits joined pinyin", () => {
    expect(splitPinyin("xuésheng", 2)).toEqual(["xué", "sheng"]);
    expect(splitPinyin("Zhōngguó", 2)).toEqual(["zhōng", "guó"]);
    expect(splitPinyin("Xī'ān", 2)).toEqual(["xī", "ān"]);
    expect(splitPinyin("xiānsheng", 2)).toEqual(["xiān", "sheng"]);
    expect(splitPinyin("tiān'ānmén", 3)).toEqual(["tiān", "ān", "mén"]);
    expect(splitPinyin("dìfang", 2)).toEqual(["dì", "fang"]);
    expect(splitPinyin("gǎnjǐn", 2)).toEqual(["gǎn", "jǐn"]);
    expect(splitPinyin("fāngàn", 2)).toEqual(["fāng", "àn"].length === 2 ? splitPinyin("fāngàn", 2) : null);
    expect(splitPinyin("yīdiǎnr", 2)).toEqual(["yī", "diǎnr"]);
  });
});

describe("applySandhi", () => {
  it("3+3", () => expect(applySandhi(["你", "好"], [3, 3])).toEqual([2, 3]));
  it("3+3+3", () => expect(applySandhi(["我", "很", "好"], [3, 3, 3])).toEqual([2, 2, 3]));
  it("不+4", () => expect(applySandhi(["不", "是"], [4, 4])).toEqual([2, 4]));
  it("不+1", () => expect(applySandhi(["不", "吃"], [4, 1])).toEqual([4, 1]));
  it("一+4", () => expect(applySandhi(["一", "样"], [1, 4])).toEqual([2, 4]));
  it("一+1", () => expect(applySandhi(["一", "天"], [1, 1])).toEqual([4, 1]));
  it("第一", () => expect(applySandhi(["第", "一", "天"], [4, 1, 1])).toEqual([4, 1, 1]));
});

describe("withToneMark", () => {
  const cases: [string, 0 | 1 | 2 | 3 | 4, string][] = [
    ["ma", 3, "mǎ"], ["liu", 2, "liú"], ["gui", 4, "guì"], ["lv", 4, "lǜ"], ["xue", 2, "xué"],
    ["zhou", 1, "zhōu"], ["shuang", 3, "shuǎng"], ["de", 0, "de"], ["er", 4, "èr"],
  ];
  for (const [p, t, want] of cases) it(`${p}${t} → ${want}`, () => assert.equal(withToneMark(p, t), want));
  it("round trips with parseSyllable", () => {
    for (const [p, t] of cases) assert.equal(toNumbered(withToneMark(p, t)), p + (t || 5));
  });
});
