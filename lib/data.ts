import "server-only";
import charsJson from "@/data/chars.json";
import wordsJson from "@/data/words.json";
import topicsJson from "@/data/topics.json";
import sentencesJson from "@/data/sentences.json";
import type { Sentence } from "./sentences";
import type { CharEntry, Topic, WordEntry } from "./types";

export const chars = charsJson as unknown as CharEntry[];
export const words = wordsJson as unknown as WordEntry[];

/** 분류별 단어 (scripts/build-extra.ts 가 content/words/places.txt, topics.txt 로 만듦) */
export const topics = topicsJson as Topic[];
export const getTopic = (id: string) => topics.find((t) => t.id === id);
/** 단어가 들어 있는 분류와 메모 */
const wordTopics = new Map<string, { id: string; title: string; note: string }[]>();
for (const t of topics)
  for (const i of t.groups.flatMap((g) => g.items)) wordTopics.set(i.s, [...(wordTopics.get(i.s) ?? []), { id: t.id, title: t.title, note: i.note }]);
export const getWordTopics = (s: string) => wordTopics.get(s) ?? [];

const charMap = new Map(chars.map((c) => [c.s, c]));
const wordMap = new Map(words.map((w) => [w.s, w]));

/** 문장 입력용 문장 (쉬운 것부터: 가장 어려운 글자의 순위 순) */
export const sentences = sentencesJson as unknown as Sentence[];
const sentenceMap = new Map(sentences.map((s) => [s.id, s]));
export const getSentence = (id: string) => sentenceMap.get(id);

export const getChar = (s: string) => charMap.get(s);
export const getWord = (s: string) => wordMap.get(s);

/** 한국어 뜻이 아직 없을 때 쓰는 영어 뜻 (앞부분만) */
export function shortEn(en: string) {
  return en ? `(영) ${en.split(";").slice(0, 2).join(";")}` : "";
}

/** 그 글자가 들어간 다른 단어 (빈도순) */
export function wordsWithChar(s: string, limit = 8): WordEntry[] {
  return words.filter((w) => w.s.includes(s) && w.s !== s).slice(0, limit);
}
