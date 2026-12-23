/**
 * 문장 해석: 아무 중국어 문장 → 단어 단위로 나누고 단어마다 병음·한국어 뜻.
 * 문장 전체 번역은 여기서 하지 않는다 (단어별 뜻만).
 *
 * - 한자마다 병음은 바깥에서 받는다 (화면에서는 pinyin-pro가 문맥으로 다음자를 고른 것)
 * - 단어 나누기는 문장 입력과 같은 방식(segment), 사전은 자유 입력 사전(ime.json)을 그대로 씀
 * - 여러 글자 단어가 HSK 단어 목록에 있으면 병음을 단어 목록 것으로 바꾼다 (경성 등)
 * 이 파일은 순수 함수만 둔다 (테스트에서도 씀).
 */

import type { ImeTuple } from "./ime.ts";
import { parseSyllable } from "./pinyin.ts";
import { isHanzi, segment, type SegWord } from "./sentences.ts";

export interface ReaderWord {
  py: string[];
  ko?: string;
}

export interface ReaderChar {
  /** 훈음 (예: "사람 인") */
  hunEum?: string;
}

export interface ReaderDict {
  seg: Map<string, SegWord>;
  /** 단어(글자 포함) → 뜻 (사전 줄의 뜻 중 처음 것) */
  ko: Map<string, string>;
}

/** 자유 입력 사전 줄로 나누기 사전을 만든다 */
export function makeReaderDict(tuples: ImeTuple[]): ReaderDict {
  const seg = new Map<string, SegWord>();
  const ko = new Map<string, string>();
  for (const [w, py, lf, k] of tuples) {
    const reading = py.split(" ").map((p) => (p === "r" ? "r" : p.replace(/[0-9]$/, "")));
    const e = seg.get(w);
    if (!e) seg.set(w, { lf, readings: [reading] });
    else {
      e.lf = Math.max(e.lf, lf);
      if (!e.readings.some((r) => r.join(" ") === reading.join(" "))) e.readings.push(reading);
    }
    if (k && !ko.has(w)) ko.set(w, k);
  }
  return { seg, ko };
}

export interface ReaderToken {
  s: string;
  /** 음절별 병음 (부호 표기). 한자가 아니면 없음 */
  py?: string[];
  /** 단어 뜻 */
  ko?: string;
  /** 뜻이 없는 여러 글자 단어: 글자마다 훈음 */
  parts?: { s: string; ko?: string }[];
}

const PRONOUN = /[我你您他她它们咱]/;

/**
 * pinyin-pro가 자주 틀리는 다음자 고치기 (py를 바로 고침).
 * - 大 dài는 大夫·大王 같은 단어에서만 → 그 밖에는 dà (단어는 나눈 뒤 단어 목록 병음으로 다시 맞춰짐)
 * - 대명사 + 得 + 한자(동사) → děi (~해야 한다): 我得走了. 단 得到·得了·得很 등은 그대로
 */
export function fixReadings(hanzi: string[], py: string[]) {
  hanzi.forEach((h, i) => {
    if (h === "大" && py[i] === "dài" && !/[夫王黄]/.test(hanzi[i + 1] ?? "")) py[i] = "dà";
    if (h === "得" && PRONOUN.test(hanzi[i - 1] ?? "") && hanzi[i + 1] && !/[到了很多出过]/.test(hanzi[i + 1])) py[i] = "děi";
  });
}

const plain = (p: string) => (p === "r" ? "r" : parseSyllable(p).plain.replace("ü", "v"));

/**
 * 문장을 풀이한다.
 * @param charPy 문장 속 한자마다 병음 (부호 표기, 한자 수와 같아야 함)
 */
export function analyze(
  text: string,
  charPy: string[],
  dict: ReaderDict,
  words: Map<string, ReaderWord>,
  chars: Map<string, ReaderChar>,
): ReaderToken[] {
  const all = [...text];
  const hanzi = all.filter(isHanzi);
  if (charPy.length !== hanzi.length) throw new Error(`한자 ${hanzi.length}자, 병음 ${charPy.length}개`);
  const py = charPy.map((p) => p.trim().toLowerCase());
  fixReadings(hanzi, py);

  // 단어 나누기: 한자 덩어리마다
  const lens: number[] = [];
  let start = 0;
  for (const run of text.split(/[^\p{Script=Han}]+/u).filter(Boolean)) {
    const len = [...run].length;
    // 儿化: 경성 er인 儿이 사전의 儿化 단어(有点儿 you dian r) 끝이면 "r"로 (앞 단어에 붙는다)
    for (let i = start + 1; i < start + len; i++) {
      if (hanzi[i] !== "儿" || parseSyllable(py[i]).tone !== 0) continue;
      for (let j = Math.max(start, i - 3); j < i; j++) {
        const w = dict.seg.get(hanzi.slice(j, i + 1).join(""));
        const want = [...py.slice(j, i).map(plain), "r"].join(" ");
        if (w?.readings.some((r) => r.join(" ") === want)) {
          py[i] = "r";
          break;
        }
      }
    }
    lens.push(...segment(hanzi.slice(start, start + len), py.slice(start, start + len), dict.seg));
    start += len;
  }

  const charGloss = (h: string) => chars.get(h)?.hunEum ?? dict.ko.get(h);

  const tokens: ReaderToken[] = [];
  let hi = 0;
  let li = 0;
  let ai = 0;
  while (ai < all.length) {
    if (!isHanzi(all[ai])) {
      let lit = "";
      while (ai < all.length && !isHanzi(all[ai])) lit += all[ai++];
      if (lit.trim()) tokens.push({ s: lit.trim() });
      continue;
    }
    const len = lens[li++];
    const s = hanzi.slice(hi, hi + len).join("");
    let tpy = py.slice(hi, hi + len);
    const w = words.get(s);
    // 단어 목록의 병음이 같은 소리(성조 제외)이면 그것으로: 경성·성조를 사전대로
    if (w && w.py.length === len && w.py.map(plain).join(" ") === tpy.map(plain).join(" ")) tpy = [...w.py];
    let ko = w?.ko || dict.ko.get(s);
    // 글자 하나: 한국어 뜻이 아직 없으면(영어 뜻) 훈음으로
    if (len === 1 && (!ko || ko.startsWith("(영)"))) ko = chars.get(s)?.hunEum ?? ko;
    const tok: ReaderToken = { s, py: tpy };
    if (ko) tok.ko = ko;
    else if (len > 1) tok.parts = [...s].map((h) => ({ s: h, ko: charGloss(h) }));
    tokens.push(tok);
    hi += len;
    ai += len;
  }
  return tokens;
}
