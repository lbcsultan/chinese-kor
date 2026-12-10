import "server-only";
import charsJson from "@/data/chars.json";
import wordsJson from "@/data/words.json";
import sentencesJson from "@/data/sentences.json";
import type { Sentence } from "./sentences";
import type { CharEntry, CharLite, WordEntry, WordLite } from "./types";

export const chars = charsJson as unknown as CharEntry[];
export const words = wordsJson as unknown as WordEntry[];

const charMap = new Map(chars.map((c) => [c.s, c]));
const wordMap = new Map(words.map((w) => [w.s, w]));

/** 문장 입력용 문장 (쉬운 것부터: 가장 어려운 글자의 순위 순) */
export const sentences = sentencesJson as unknown as Sentence[];
const sentenceMap = new Map(sentences.map((s) => [s.id, s]));
export const getSentence = (id: string) => sentenceMap.get(id);

export const getChar = (s: string) => charMap.get(s);
export const getWord = (s: string) => wordMap.get(s);

export function toCharLite(c: CharEntry): CharLite {
  const main = c.hun[0];
  return {
    s: c.s,
    t: c.t[0] && c.t[0] !== c.s ? c.t[0] : "",
    eum: main?.eum ?? "",
    hun: main?.hun ?? "",
    py: c.py[0] ?? "",
    tone: c.tones[0] ?? 0,
    rank: c.rank,
    tier: c.tier,
    st: c.st,
    kw: c.kw,
  };
}

export function toWordLite(w: WordEntry): WordLite {
  return { s: w.s, t: w.t, py: w.py, spoken: w.spoken, ko: w.ko || shortEn(w.en), sk: w.sk, lv: w.lv, fr: w.fr };
}

/** 한국어 뜻이 아직 없을 때 쓰는 영어 뜻 (앞부분만) */
export function shortEn(en: string) {
  return en ? `(영) ${en.split(";").slice(0, 2).join(";")}` : "";
}

/** 빈도순 글자 목록 (가벼운 형태) */
export const charsLite = (): CharLite[] => chars.map(toCharLite);

/** 사전·학습에 쓰는 단어: HSK 1~6급 */
export const wordsLite = (maxLevel = 6): WordLite[] =>
  words.filter((w) => w.lv <= maxLevel).map(toWordLite);

export function wordsWithChar(s: string, limit = 8): WordEntry[] {
  return words.filter((w) => w.s.includes(s) && w.s !== s).slice(0, limit);
}
