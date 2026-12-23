import type { Tone } from "./pinyin";

export type SimplificationType = "same" | "radical" | "phonetic-swap" | "homophone-merge" | "other";

export interface HunEum {
  t: string; // 정자
  eum: string; // 한국 한자음
  hun: string; // 훈
}

export interface CharEntry {
  id: string;
  s: string;
  t: string[];
  hun: HunEum[];
  py: string[];
  tones: Tone[];
  st: SimplificationType;
  note: string;
  strokes: number;
  lv: number;
  rank: number;
  tier: 1 | 2 | 3;
  words: string[];
  def: string;
  /** 한국 한자어 사전에서 이 글자가 들어간 단어 수 (한국에서 얼마나 쓰는지) */
  kw: number;
}

export interface WordEntry {
  id: string;
  s: string;
  t: string;
  py: string[];
  tones: Tone[];
  spoken: Tone[];
  ko: string;
  en: string;
  sk: string | null;
  pos: string;
  lv: number;
  fr: number;
}

/** 목록·퀴즈용으로 줄인 글자 정보 */
export interface CharLite {
  s: string;
  t: string; // 대표 정자 ("" = 간체와 같음)
  eum: string;
  hun: string;
  py: string;
  tone: Tone;
  rank: number;
  tier: 1 | 2 | 3;
  st: SimplificationType;
  kw: number;
}

/** 목록·퀴즈용으로 줄인 단어 정보 */
export interface WordLite {
  s: string;
  t: string;
  py: string[];
  spoken: Tone[];
  ko: string;
  sk: string | null;
  /** HSK 급수 (7: 7~9급, 9: HSK 목록 밖) */
  lv: number;
  fr: number;
  /** 들어 있는 분류 (지명·인명·브랜드 등, data/topics.json 의 id) */
  tp?: string[];
  /** 형용사 (해석 화면의 어순 풀이에서 활용을 고를 때 씀) */
  a?: 1;
}

/** 분류별 단어 (data/topics.json): 지명·인명·기관 등 */
export interface Topic {
  id: string;
  title: string;
  desc: string;
  /** 목록 카드에 크게 보일 글자 */
  sample: string;
  groups: TopicGroup[];
}

/** 분류 안의 묶음. 한 글자 항목은 글자 목록으로 이어진다 */
export interface TopicGroup {
  id: string;
  title: string;
  desc: string;
  items: { s: string; note: string }[];
}

export const SIMPLIFICATION_LABEL: Record<SimplificationType, string> = {
  same: "정자와 같음",
  radical: "부수 간화",
  "phonetic-swap": "소리 부분 교체",
  "homophone-merge": "여러 글자를 하나로",
  other: "모양 간략화",
};
