import type { LiteData } from "./lite";
import type { WordLite } from "./types";

/** 분류별 단어의 id (data/topics.json, scripts/build-extra.ts) */
export type TechDeck = "it" | "dev" | "web" | "iot" | "security" | "ai";
export type TopicDeck = "place" | "person" | "org" | "product" | "brand" | "shop" | "signboard" | "sign" | TechDeck;
export type LevelDeck = "1" | "2" | "3" | "4" | "5" | "6" | "long";
/** 단어 묶음: 목록 화면, 배우기, 퀴즈에서 함께 쓴다 (한 글자 단어는 글자 목록에 있으므로 뺌) */
export type WordDeck = LevelDeck | TopicDeck;
export type Deck = "chars" | WordDeck;

export const DECK_LABEL: Record<Deck, string> = {
  chars: "글자", "1": "HSK 1급", "2": "HSK 2급", "3": "HSK 3급", "4": "HSK 4급", "5": "HSK 5급", "6": "HSK 6급",
  long: "사자성어·긴 단어", place: "지명·나라", person: "인명", org: "주요 기관", product: "상품", brand: "주요 브랜드",
  shop: "가게", signboard: "간판·안내문", sign: "표지판",
  it: "IT·컴퓨터", dev: "개발·데이터", web: "웹·인터넷", iot: "IoT·통신", security: "정보보안", ai: "인공지능",
};

export const DECK_GROUPS: { label: string; decks: Deck[] }[] = [
  { label: "글자", decks: ["chars"] },
  { label: "급수별 단어", decks: ["1", "2", "3", "4", "5", "6", "long"] },
  { label: "분류별 단어", decks: ["place", "person", "org", "product", "brand", "shop", "signboard", "sign"] },
  { label: "전문용어", decks: ["it", "dev", "web", "iot", "security", "ai"] },
];

const TOPICS = new Set<string>([...DECK_GROUPS[2].decks, ...DECK_GROUPS[3].decks]);

const len = (w: WordLite) => [...w.s].length;

/** 한 글자 단어를 뺀 단어 (빈도순) */
export const listWords = (data: LiteData): WordLite[] => data.words.filter((w) => len(w) > 1);

export function wordsOfDeck(data: LiteData, deck: WordDeck): WordLite[] {
  const all = listWords(data);
  if (TOPICS.has(deck)) return all.filter((w) => w.tp?.includes(deck));
  // 분류별 단어로만 더한 긴 이름(회사·기관 등)은 뺀다
  if (deck === "long") return all.filter((w) => len(w) >= 4 && !(w.tp && (w.lv === 9 || w.tp.includes("place"))));
  return all.filter((w) => w.lv === Number(deck));
}

/** 배우기에서 배울 항목의 진도 키 ("c:学", "w:学生"), 배우는 순서대로. 한국어 뜻이 없는 단어는 뺀다 */
export function studyKeys(data: LiteData, deck: Deck): string[] {
  if (deck === "chars") return data.chars.map((c) => `c:${c.s}`);
  return wordsOfDeck(data, deck).filter((w) => !w.ko.startsWith("(영)")).map((w) => `w:${w.s}`);
}
