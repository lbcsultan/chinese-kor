import type { LiteData } from "./lite";
import type { WordLite } from "./types";

/** 단어 묶음: 목록 화면의 탭과 오늘 학습에서 함께 쓴다 (한 글자 단어는 글자 목록에 있으므로 뺌) */
export type WordDeck = "1" | "2" | "3" | "4" | "5" | "6" | "long" | "place";
export type Deck = "chars" | WordDeck;

export const DECK_LABEL: Record<Deck, string> = {
  chars: "글자", "1": "HSK 1급", "2": "HSK 2급", "3": "HSK 3급", "4": "HSK 4급", "5": "HSK 5급", "6": "HSK 6급",
  long: "사자성어·긴 단어", place: "지명·나라",
};

const len = (w: WordLite) => [...w.s].length;

/** 한 글자 단어를 뺀 단어 (빈도순) */
export const listWords = (data: LiteData): WordLite[] => data.words.filter((w) => len(w) > 1);

export function wordsOfDeck(data: LiteData, deck: WordDeck): WordLite[] {
  const all = listWords(data);
  if (deck === "place") return all.filter((w) => w.pl);
  if (deck === "long") return all.filter((w) => len(w) >= 4 && !w.pl);
  return all.filter((w) => w.lv === Number(deck));
}

/** 오늘 학습에서 배울 항목의 진도 키 ("c:学", "w:学生"), 배우는 순서대로. 한국어 뜻이 없는 단어는 뺀다 */
export function studyKeys(data: LiteData, deck: Deck): string[] {
  if (deck === "chars") return data.chars.map((c) => `c:${c.s}`);
  return wordsOfDeck(data, deck).filter((w) => !w.ko.startsWith("(영)")).map((w) => `w:${w.s}`);
}
