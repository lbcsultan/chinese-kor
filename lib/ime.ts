/**
 * 자유 입력 엔진: 한글 발음(+성조 숫자) 또는 병음으로 친 것을 한자 단어 후보로 바꾼다.
 * 계획: docs/FREE-INPUT-PLAN.md
 *
 * - 성조 숫자는 선택. 치면 후보를 좁히고 음절 끝을 알려 준다(짜이4 = zai4, 짜4이4 = za4 yi4)
 * - 한글 표기는 학습용(쭝·꿔)과 표준(중·궈) 둘 다
 * - 실제로 읽는 성조(你好 ní hǎo), 단어 사이 3성 변조, 경성 자리에 본래 성조를 친 것도 받는다
 * - 儿化: 날3 / 나3얼 / nar3 / na3r
 * - 여러 단어를 이어 치면 단어 확률의 곱이 가장 큰 나눔으로 한꺼번에 바꾼다 (문장 단어 나누기와 같은 방식)
 */

import { applySandhi, parseSyllable, syllableToHangul, toNumbered, withToneMark, type Tone } from "./pinyin.ts";

/** 사전 한 줄: [글자, 숫자 병음("ni3 hao3", 儿化는 "na3 r"), log10 빈도, 한국어 뜻] */
export type ImeTuple = [w: string, py: string, lf: number, ko?: string];

/** 색인 한 줄: 음절 키(성조 없는 병음들)에 맞춘 단어 */
interface IndexEntry {
  w: string;
  /** 키의 음절마다 사전 성조. null은 아무 성조나 (나눈 儿化의 儿) */
  tones: (Tone | null)[];
  /** 실제로 읽는 성조 (변조) */
  spoken: (Tone | null)[];
  /** 키의 음절마다 글자 (一·不 변조 판정) */
  chars: string[];
  /** 화면에 보일 병음 (성조 부호, 儿化는 붙여서) */
  py: string[];
  lf: number;
  ko?: string;
}

export interface ImeDict {
  /** "zhong guo" → 단어들 */
  index: Map<string, IndexEntry[]>;
  /** 한글 표기 → 음절 키들 ("자" → ["jia", "zha"]) */
  hangul: Map<string, string[]>;
  /** 병음으로 칠 수 있는 음절 키 */
  plains: Set<string>;
  /** 단어 하나의 최대 음절 수 */
  maxSyl: number;
  /** 한글 표기 하나의 최대 블록 수 */
  maxBlocks: number;
}

export function buildImeDict(tuples: ImeTuple[]): ImeDict {
  const dict: ImeDict = { index: new Map(), hangul: new Map(), plains: new Set(), maxSyl: 1, maxBlocks: 1 };
  const seenHangul = new Set<string>();
  const addHangul = (key: string, base: string, erhua: boolean) => {
    if (seenHangul.has(key)) return;
    seenHangul.add(key);
    for (const style of ["learner", "standard"] as const) {
      const h = syllableToHangul({ plain: base, tone: 0, erhua }, style);
      const list = dict.hangul.get(h) ?? [];
      if (!list.includes(key)) list.push(key);
      dict.hangul.set(h, list);
      dict.maxBlocks = Math.max(dict.maxBlocks, h.length);
    }
  };
  const add = (key: string[], e: IndexEntry) => {
    const k = key.join(" ");
    const list = dict.index.get(k) ?? [];
    list.push(e);
    dict.index.set(k, list);
    dict.maxSyl = Math.max(dict.maxSyl, key.length);
    for (const p of key) dict.plains.add(p);
  };

  for (const [w, pyText, lf, ko] of tuples) {
    const chars = [...w];
    const raw = pyText.split(" ");
    if (raw.length !== chars.length) continue;
    // 儿化 "r"은 앞 음절에 붙인다
    const syls: { plain: string; tone: Tone; erhua: boolean; ch: string }[] = [];
    let bad = false;
    raw.forEach((p, i) => {
      if (p === "r" && syls.length) syls[syls.length - 1].erhua = true;
      else {
        const s = parseSyllable(p);
        if (!/^[a-zü]+$/.test(s.plain)) bad = true;
        syls.push({ plain: s.plain, tone: s.tone, erhua: s.erhua, ch: chars[i] });
      }
    });
    if (bad || !syls.length) continue;
    try {
      for (const s of syls) addHangul(s.plain, s.plain, false);
    } catch {
      continue; // 한글로 못 적는 음절 (사전 오류)
    }
    const hasErhua = syls.some((s) => s.erhua);
    const spokenAll: Tone[] = hasErhua ? syls.map((s) => s.tone) : applySandhi(chars, syls.map((s) => s.tone));
    const py = syls.map((s) => withToneMark(s.plain, s.tone) + (s.erhua ? "r" : ""));

    // 붙인 모양: nar
    const merged: string[] = [];
    for (const s of syls) {
      const key = s.erhua ? s.plain + "r" : s.plain;
      if (s.erhua) addHangul(key, s.plain, true);
      merged.push(key);
    }
    add(merged, { w, tones: syls.map((s) => s.tone), spoken: spokenAll, chars: syls.map((s) => s.ch), py, lf, ko });
    if (!hasErhua) continue;
    // 나눈 모양: na er (한글 나3얼) / na r (병음 na3r)
    for (const r of ["er", "r"]) {
      const key: string[] = [];
      const tones: (Tone | null)[] = [];
      const cs: string[] = [];
      for (const s of syls) {
        key.push(s.plain);
        tones.push(s.tone);
        cs.push(s.ch);
        if (s.erhua) {
          key.push(r);
          tones.push(null);
          cs.push("儿");
        }
      }
      add(key, { w, tones, spoken: tones, chars: cs, py, lf, ko });
    }
  }
  dict.plains.delete(""); // 안전
  return dict;
}

// ---------- 입력 읽기 ----------

type Piece =
  | { kind: "unit"; ch: string; mark: Tone | null; end: number }
  | { kind: "digit"; tone: Tone; end: number }
  | { kind: "sep"; end: number }
  | { kind: "punct"; text: string; end: number }
  | { kind: "other"; ch: string; end: number };

const MARKS: Record<string, [string, Tone]> = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["ü", 1], ǘ: ["ü", 2], ǚ: ["ü", 3], ǜ: ["ü", 4],
};

/** 입력한 문장 부호 → 중국어 문장 부호 */
const PUNCT: Record<string, string> = {
  ",": "，", ".": "。", "?": "？", "!": "！", ";": "；", ":": "：",
  "。": "。", "、": "、", "“": "“", "”": "”", "\"": "“", "(": "（", ")": "）", "~": "～",
};

function readInput(raw: string): { pieces: Piece[]; mode: "hangul" | "pinyin" } {
  const pieces: Piece[] = [];
  let end = 0;
  for (const original of raw) {
    end += original.length;
    for (const ch of original.normalize("NFKC").toLowerCase()) {
      if (/[0-5]/.test(ch)) {
        const n = Number(ch);
        pieces.push({ kind: "digit", tone: (n === 5 ? 0 : n) as Tone, end });
      } else if (/[\s'’\-·]/.test(ch)) pieces.push({ kind: "sep", end });
      else if (PUNCT[ch]) pieces.push({ kind: "punct", text: PUNCT[ch], end });
      else if (MARKS[ch]) pieces.push({ kind: "unit", ch: MARKS[ch][0], mark: MARKS[ch][1], end });
      else if (/[가-힣a-zü]/.test(ch)) pieces.push({ kind: "unit", ch: ch === "v" ? "ü" : ch, mark: null, end });
      else pieces.push({ kind: "other", ch, end });
    }
  }
  const mode = pieces.some((p) => p.kind === "unit" && /[가-힣]/.test(p.ch)) ? "hangul" : "pinyin";
  return { pieces, mode };
}

// ---------- 바꾸기 ----------

export interface ImeWord {
  kind: "word";
  text: string;
  /** 성조 부호 병음, 음절마다 */
  py: string[];
  ko?: string;
}
export interface ImePunct {
  kind: "punct";
  text: string;
}
export type ImeSegment = ImeWord | ImePunct;

export interface ImeOptions {
  /** 단어 점수에 더할 값 (log10 단위). 배운 글자로 된 단어를 올릴 때 */
  boost?: (w: string) => number;
}

interface SylEdge {
  key: string;
  tone: Tone | undefined;
  to: number;
}
interface WordEdge {
  to: number;
  score: number;
  seg: ImeSegment;
}

/** 변조·경성 등을 받아 주는 성조 비교. 맞지 않으면 null, 맞으면 감점 */
function tonePenalty(e: IndexEntry, typed: (Tone | undefined)[]): number | null {
  let pen = 0;
  for (let i = 0; i < typed.length; i++) {
    const t = typed[i];
    const d = e.tones[i];
    if (t === undefined || d === null) continue;
    if (t === d || t === e.spoken[i]) continue;
    if (d === 0) pen += 0.5; // 경성 자리에 본래 성조 (认识 shí)
    else if (d === 3 && t === 2) pen += 0.3; // 단어 사이 3성 변조 (我 很好 → wó)
    else if ((e.chars[i] === "一" || e.chars[i] === "不") && (t === 2 || t === 4)) pen += 0.1;
    else return null;
  }
  return pen;
}

class Lattice {
  private sylCache = new Map<number, SylEdge[]>();
  private wordCache = new Map<number, WordEdge[]>();
  readonly pieces: Piece[];
  readonly mode: "hangul" | "pinyin";
  readonly dict: ImeDict;
  readonly opts: ImeOptions;
  constructor(pieces: Piece[], mode: "hangul" | "pinyin", dict: ImeDict, opts: ImeOptions) {
    this.pieces = pieces;
    this.mode = mode;
    this.dict = dict;
    this.opts = opts;
  }

  skipSep(p: number) {
    while (p < this.pieces.length && this.pieces[p].kind === "sep") p++;
    return p;
  }

  /** p에서 시작하는 음절들 */
  syllables(p: number): SylEdge[] {
    const cached = this.sylCache.get(p);
    if (cached) return cached;
    const out: SylEdge[] = [];
    const maxLen = this.mode === "hangul" ? this.dict.maxBlocks : 7;
    let text = "";
    let mark: Tone | undefined;
    for (let k = 0; k < maxLen; k++) {
      const pc = this.pieces[p + k];
      if (!pc || pc.kind !== "unit") break;
      text += pc.ch;
      if (pc.mark !== null) mark ??= pc.mark;
      const keys = this.mode === "hangul" ? (this.dict.hangul.get(text) ?? []) : this.dict.plains.has(text) ? [text] : [];
      if (!keys.length) continue;
      let to = p + k + 1;
      let tone = mark;
      const next = this.pieces[to];
      if (next?.kind === "digit") {
        tone ??= next.tone;
        to++;
      }
      for (const key of keys) out.push({ key, tone, to });
    }
    this.sylCache.set(p, out);
    return out;
  }

  /** p에서 시작하는 단어들 */
  words(p: number): WordEdge[] {
    const cached = this.wordCache.get(p);
    if (cached) return cached;
    const out: WordEdge[] = [];
    const pc = this.pieces[p];
    if (pc?.kind === "punct") {
      out.push({ to: this.skipSep(p + 1), score: 0, seg: { kind: "punct", text: pc.text } });
    } else if (pc?.kind === "unit") {
      const walk = (q: number, keys: string[], tones: (Tone | undefined)[]) => {
        if (keys.length) {
          for (const e of this.dict.index.get(keys.join(" ")) ?? []) {
            const pen = tonePenalty(e, tones);
            if (pen === null) continue;
            out.push({
              to: q,
              score: e.lf - pen + (this.opts.boost?.(e.w) ?? 0),
              seg: { kind: "word", text: e.w, py: e.py, ko: e.ko },
            });
          }
        }
        if (keys.length >= this.dict.maxSyl) return;
        const start = keys.length ? this.skipSep(q) : q;
        for (const s of this.syllables(start)) walk(s.to, [...keys, s.key], [...tones, s.tone]);
      };
      walk(p, [], []);
      for (const e of out) e.to = this.skipSep(e.to);
    }
    this.wordCache.set(p, out);
    return out;
  }

  /** 앞에서부터 가장 그럴듯하게 바꾼 결과. 끝까지 못 가면 갈 수 있는 데까지 */
  best(): { segs: ImeSegment[]; to: number } {
    const n = this.pieces.length;
    const start = this.skipSep(0);
    const best = new Map<number, { score: number; prev: number; seg: ImeSegment | null }>();
    best.set(start, { score: 0, prev: -1, seg: null });
    for (let p = start; p < n; p++) {
      const cur = best.get(p);
      if (!cur) continue;
      for (const e of this.words(p)) {
        const score = cur.score + e.score;
        const old = best.get(e.to);
        if (!old || score > old.score) best.set(e.to, { score, prev: p, seg: e.seg });
      }
    }
    const to = Math.max(...best.keys());
    const segs: ImeSegment[] = [];
    for (let q = to; q !== start; ) {
      const b = best.get(q)!;
      segs.unshift(b.seg!);
      q = b.prev;
    }
    return { segs, to };
  }

  rawEnd(to: number) {
    return to > 0 ? this.pieces[Math.min(to, this.pieces.length) - 1].end : 0;
  }
}

export interface ConvertResult {
  segments: ImeSegment[];
  /** 바꾼 부분이 입력 문자열에서 끝나는 위치 */
  consumed: number;
  /** 바꾸지 못한 나머지 입력 */
  rest: string;
}

/** 입력 전체를 가장 그럴듯한 단어들로 바꾼다 */
export function convert(input: string, dict: ImeDict, opts: ImeOptions = {}): ConvertResult {
  const { pieces, mode } = readInput(input);
  const lat = new Lattice(pieces, mode, dict, opts);
  const { segs, to } = lat.best();
  const consumed = to === lat.skipSep(0) && !segs.length ? 0 : lat.rawEnd(to);
  return { segments: segs, consumed, rest: input.slice(consumed).trim() };
}

export interface ImeCandidate {
  text: string;
  py: string[];
  ko?: string;
  /** 이 후보를 고르면 입력 문자열에서 여기까지가 바뀜 */
  consumed: number;
  /** 여러 단어를 한꺼번에 바꾼 후보 */
  segments?: ImeSegment[];
}

/**
 * 입력 앞부분에 대한 후보들.
 * 1. 여러 단어를 이어 쳤으면 한꺼번에 바꾼 것
 * 2. 앞에서부터 맞는 단어들: 입력을 많이 덮는 것 먼저, 같으면 자주 쓰는 것 먼저
 */
export function candidates(input: string, dict: ImeDict, opts: ImeOptions & { limit?: number } = {}): ImeCandidate[] {
  const { pieces, mode } = readInput(input);
  const lat = new Lattice(pieces, mode, dict, opts);
  const start = lat.skipSep(0);
  const out: ImeCandidate[] = [];
  const seen = new Set<string>();
  const push = (c: ImeCandidate) => {
    if (seen.has(c.text)) return;
    seen.add(c.text);
    out.push(c);
  };

  const whole = lat.best();
  if (whole.segs.length >= 2) {
    push({
      text: whole.segs.map((s) => s.text).join(""),
      py: whole.segs.flatMap((s) => (s.kind === "word" ? s.py : [])),
      consumed: lat.rawEnd(whole.to),
      segments: whole.segs,
    });
  }
  const edges = [...lat.words(start)].sort((a, b) => b.to - a.to || b.score - a.score);
  for (const e of edges) {
    push({
      text: e.seg.text,
      py: e.seg.kind === "word" ? e.seg.py : [],
      ko: e.seg.kind === "word" ? e.seg.ko : undefined,
      consumed: lat.rawEnd(e.to),
    });
  }
  return out.slice(0, opts.limit ?? 9);
}

// ---------- 사전 만들기 (빌드 스크립트와 테스트에서) ----------

interface CharSource {
  s: string;
  py: string[];
  hun?: { hun: string; eum: string }[];
}
interface WordSource {
  s: string;
  py: string[];
  ko?: string;
}

/**
 * 앱 데이터로 사전 줄을 만든다.
 * - 3,000자: 모든 음 (두 번째 음부터는 빈도를 낮춤), 뜻은 단어 목록의 뜻 또는 훈음
 * - 단어 빈도 사전(seg-dict): 2~4자 단어와 CC-CEDICT 병음
 * - HSK 단어 목록: 儿化 포함, 빈도 사전에 없으면 낮은 빈도
 * 3,000자 밖 글자가 든 단어는 넣지 않는다.
 */
export function makeImeTuples(seg: Record<string, [number, string[]]>, words: WordSource[], chars: CharSource[]): ImeTuple[] {
  const known = new Set(chars.map((c) => c.s));
  const koOf = new Map(words.filter((w) => w.ko).map((w) => [w.s, w.ko!]));
  const out: ImeTuple[] = [];
  const seen = new Set<string>();
  const num = (p: string) => (p === "r" ? "r" : toNumbered(p));
  const push = (w: string, py: string, lf: number, ko?: string) => {
    const key = `${w} ${py}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(ko ? [w, py, Math.round(lf * 100) / 100, ko] : [w, py, Math.round(lf * 100) / 100]);
  };

  for (const c of chars) {
    const lf = seg[c.s]?.[0] ?? -8;
    const hun = c.hun?.[0];
    const ko = koOf.get(c.s) ?? (hun ? `${hun.hun} ${hun.eum}` : undefined);
    c.py.forEach((p, i) => push(c.s, num(p), lf - (i ? 1.5 : 0), ko));
  }
  for (const [w, [lf, pys]] of Object.entries(seg)) {
    if ([...w].length < 2) continue;
    for (const p of pys) push(w, p.split(" ").map(num).join(" "), lf, koOf.get(w));
  }
  for (const w of words) {
    if ([...w.s].length < 2 || ![...w.s].every((h) => known.has(h))) continue;
    push(w.s, w.py.map(num).join(" "), seg[w.s]?.[0] ?? -6.5, w.ko);
  }
  return out;
}
