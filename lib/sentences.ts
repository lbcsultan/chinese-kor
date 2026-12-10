/**
 * 문장 입력 학습용 문장 은행: 원본(content/sentences/*.json) → 단어 단위로 나눈 문장(data/sentences.json).
 * 이 파일은 순수 함수만 둔다 (빌드 스크립트와 테스트에서 함께 씀).
 */

import { parseSyllable, syllableToHangul } from "./pinyin.ts";

/** 원본 문장 (사람이 쓰고 고치는 형식) */
export interface SentenceSource {
  id: string;
  title: string;
  theme: string;
  /** 중국어 문장 (간체, 문장부호 포함) */
  zh: string;
  /** 한자마다 병음 하나, 공백으로 구분. 사전 성조(변조 전), 경성은 부호 없이. 儿化의 儿은 "r" */
  py: string;
  ko: string;
  /** 단어 나누기를 직접 정할 때: 한자만 "|"로 구분 (예: "你好|我|是|韩国人") */
  seg?: string;
  /** 이 문장 안에서의 단어 뜻 (단어 사전 뜻보다 우선) */
  gloss?: Record<string, string>;
  /** 출처 */
  src: string;
}

/** 문장 토큰. 한자 단어이면 py가 있고, 문장부호·숫자·로마자이면 py가 없다 */
export interface SentenceToken {
  s: string;
  /** 음절별 병음 (부호 표기) */
  py?: string[];
  /** 이 문장 속 뜻 */
  ko?: string;
}

export interface Sentence {
  id: string;
  title: string;
  theme: string;
  zh: string;
  ko: string;
  tokens: SentenceToken[];
  /** 가장 어려운 글자의 빈도 순위 (몇 번째 글자까지 배우면 다 아는지) */
  rank: number;
  src: string;
}

/** HSK 단어 목록의 단어 (뜻·병음 비교용) */
export interface WordInfo {
  py: string[];
  ko?: string;
}

/** 단어 나누기 사전의 항목: log10 빈도와, 음절마다 부호 없는 병음으로 된 읽기들 */
export interface SegWord {
  lf: number;
  readings: string[][];
}

/**
 * 나누기 사전 만들기: data/seg-dict.json({글자: [log10 빈도, ["ni3 hao3", ...]]}) + HSK 단어.
 * HSK 단어는 빈도 자료에 없어도 넣는다.
 */
export function makeSegDict(seg: Record<string, [number, string[]]>, words: Map<string, WordInfo>): Map<string, SegWord> {
  const out = new Map<string, SegWord>();
  for (const [s, [lf, pys]] of Object.entries(seg)) {
    out.set(s, { lf, readings: pys.map((p) => p.split(" ").map(plainOf)) });
  }
  for (const [s, w] of words) {
    if ([...s].length < 2) continue;
    const e = out.get(s) ?? { lf: -6.5, readings: [] };
    const r = w.py.map(plainOf);
    if (!e.readings.some((x) => x.join(" ") === r.join(" "))) e.readings.push(r);
    out.set(s, e);
  }
  return out;
}

export interface CharInfo {
  py: string[];
  rank: number;
}

export const isHanzi = (ch: string) => /\p{Script=Han}/u.test(ch);

/** 병음 한 음절의 부호 없는 글자 ("r"은 그대로, ü는 v로) */
const plainOf = (p: string) => (p === "r" ? "r" : parseSyllable(p).plain.replace("ü", "v"));

/**
 * 한자 덩어리를 단어 단위로 나눈다 (jieba처럼 단어 빈도의 곱이 가장 큰 나누기).
 * 여러 글자 단어는 읽기(성조 제외)가 문장의 병음과 같을 때만 쓴다: 还是 hái shì ≠ 还 huán.
 */
export function segment(hanzi: string[], py: string[], dict: Map<string, SegWord>, maxLen = 4): number[] {
  const n = hanzi.length;
  const target = py.map(plainOf);
  const best: { cost: number; prev: number }[] = [{ cost: 0, prev: -1 }];
  for (let i = 1; i <= n; i++) {
    best[i] = { cost: Infinity, prev: -1 };
    for (let j = Math.max(0, i - maxLen); j < i; j++) {
      // 儿化의 儿(r)은 앞 단어에 붙인다: 儿만 따로 떨어진 토큰은 칠 수 없음
      if (target[j] === "r" && j > 0) continue;
      const s = hanzi.slice(j, i).join("");
      const w = dict.get(s);
      if (i - j > 1) {
        const want = target.slice(j, i).join(" ");
        if (!w || !w.readings.some((r) => r.join(" ") === want)) continue;
      }
      const cost = best[j].cost - (w?.lf ?? -8);
      if (cost < best[i].cost) best[i] = { cost, prev: j };
    }
  }
  // 끊는 위치들 (토큰 길이 목록)
  const lens: number[] = [];
  for (let i = n; i > 0; i = best[i].prev) lens.unshift(i - best[i].prev);
  return lens;
}

export interface BuildIssue {
  id: string;
  level: "error" | "warn";
  msg: string;
}

/** 원본 문장 하나를 검사하고 토큰으로 나눈다 */
export function buildSentence(
  src: SentenceSource,
  words: Map<string, WordInfo>,
  chars: Map<string, CharInfo>,
  seg: Map<string, SegWord>,
): { sentence: Sentence | null; issues: BuildIssue[] } {
  const issues: BuildIssue[] = [];
  const err = (msg: string) => issues.push({ id: src.id, level: "error", msg });
  const warn = (msg: string) => issues.push({ id: src.id, level: "warn", msg });

  for (const key of ["id", "title", "theme", "zh", "py", "ko", "src"] as const) {
    if (!src[key]?.trim()) err(`${key} 없음`);
  }
  if (issues.length) return { sentence: null, issues };

  const all = [...src.zh];
  const hanzi = all.filter(isHanzi);
  const py = src.py.trim().split(/\s+/);
  if (py.length !== hanzi.length) {
    err(`한자 ${hanzi.length}자, 병음 ${py.length}개`);
    return { sentence: null, issues };
  }
  py.forEach((p, i) => {
    if (p === "r") {
      if (hanzi[i] !== "儿") err(`"r"은 儿에만: ${hanzi[i]}`);
      return;
    }
    try {
      syllableToHangul(p);
    } catch {
      err(`읽을 수 없는 병음: ${hanzi[i]} ${p}`);
    }
  });
  let rank = 0;
  hanzi.forEach((h, i) => {
    const c = chars.get(h);
    if (!c) {
      err(`3,000자 밖의 글자: ${h}`);
      return;
    }
    rank = Math.max(rank, c.rank);
    if (py[i] === "r") return;
    const syl = parseSyllable(py[i]);
    const readings = c.py.map((p) => parseSyllable(p));
    if (!readings.some((r) => r.plain === syl.plain)) {
      warn(`${h} ${py[i]}: 글자 음(${c.py.join(", ")})에 없음`);
    } else if (syl.tone !== 0 && !readings.some((r) => r.plain === syl.plain && r.tone === syl.tone)) {
      warn(`${h} ${py[i]}: 글자 성조(${c.py.join(", ")})와 다름 (변조 성조를 쓴 것은 아닌지)`);
    }
  });
  if (issues.some((x) => x.level === "error")) return { sentence: null, issues };

  // 단어 나누기
  let lens: number[];
  if (src.seg) {
    const parts = src.seg.split("|");
    if (parts.join("") !== hanzi.join("")) {
      err(`seg가 문장 한자와 다름: ${src.seg}`);
      return { sentence: null, issues };
    }
    lens = parts.map((p) => [...p].length);
    let k = 0;
    for (const len of lens) {
      if (py[k] === "r") {
        err(`seg: 儿(r)로 시작하는 단어는 앞 단어에 붙여 주세요`);
        return { sentence: null, issues };
      }
      k += len;
    }
  } else {
    // 문장부호 사이의 한자 덩어리마다 따로 나눈다
    lens = [];
    let start = 0;
    for (const run of src.zh.split(/[^\p{Script=Han}]+/u).filter(Boolean)) {
      const len = [...run].length;
      lens.push(...segment(hanzi.slice(start, start + len), py.slice(start, start + len), seg));
      start += len;
    }
  }

  // 한자 토큰 + 그 사이의 문장부호·기타 토큰
  const tokens: SentenceToken[] = [];
  let hi = 0; // 한자 위치
  let li = 0; // lens 위치
  let ai = 0; // 원문 위치
  while (ai < all.length) {
    if (!isHanzi(all[ai])) {
      let lit = "";
      while (ai < all.length && !isHanzi(all[ai])) lit += all[ai++];
      // 공백만 있는 덩어리는 버림
      if (lit.trim()) tokens.push({ s: lit.trim() });
      continue;
    }
    const len = lens[li++];
    const s = hanzi.slice(hi, hi + len).join("");
    // 단어 하나가 원문에서 문장부호로 끊기면 안 됨
    if (all.slice(ai, ai + len).join("") !== s) {
      err(`단어가 문장부호를 넘어감: ${s}`);
      return { sentence: null, issues };
    }
    const tpy = py.slice(hi, hi + len);
    const w = words.get(s);
    if (w && len > 1) {
      const a = w.py.join(" ");
      const b = tpy.join(" ");
      if (a !== b) warn(`${s}: 문장 병음 "${b}", 단어 사전 "${a}"`);
    }
    const ko = src.gloss?.[s] ?? w?.ko;
    tokens.push(ko ? { s, py: tpy, ko } : { s, py: tpy });
    hi += len;
    ai += len;
  }
  for (const g of Object.keys(src.gloss ?? {})) {
    if (!tokens.some((t) => t.s === g)) warn(`gloss의 "${g}"가 토큰에 없음`);
  }

  return {
    sentence: { id: src.id, title: src.title, theme: src.theme, zh: src.zh, ko: src.ko, tokens, rank, src: src.src },
    issues,
  };
}
