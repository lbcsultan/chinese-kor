import { parseSyllable, syllableToHangul, type HangulStyle, type Tone } from "./pinyin.ts";
import type { TypingTarget } from "./typing.ts";
import type { CharLite, WordLite } from "./types.ts";

export type QuestionKind =
  | "char-to-hun" // 간체 → 훈음
  | "char-to-hanja" // 간체 → 정자
  | "char-to-pron" // 간체 → 중국어 발음
  | "hun-to-char" // 훈음 → 간체
  | "word-to-meaning" // 단어 → 뜻
  | "meaning-to-word" // 뜻 → 단어
  | "pinyin-to-char" // 중국어 발음 → 간체 (보기)
  | "char-to-type" // 간체 → 발음을 직접 입력 (한글+성조 숫자 또는 병음)
  | "word-to-type"; // 단어 → 발음을 직접 입력

/** 보기를 고르지 않고 답을 직접 치는 문제 유형 */
export const isTypingKind = (k: QuestionKind) => k === "char-to-type" || k === "word-to-type";

export interface Choice {
  id: string;
  label: string;
  /** 발음 선택지일 때 성조 색 표시용 */
  py?: string[];
  tones?: Tone[];
  hanzi?: boolean;
  hanja?: boolean;
}

export interface Question {
  key: string; // 진도 기록 키 ("c:学" / "w:学生")
  kind: QuestionKind;
  prompt: string;
  promptKind: "hanzi" | "text" | "pron";
  promptSub?: string;
  /** promptKind "pron": 문제로 보여 줄 발음 */
  promptPy?: string[];
  promptTones?: Tone[];
  choices: Choice[];
  answer: string; // 정답 choice id (직접 입력 문제는 "")
  speakText: string;
  /** 직접 입력 문제의 채점 대상 */
  typing?: TypingTarget;
}

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 오답 보기: 빈도 순위가 가까운 것 중에서 (너무 쉬운 보기를 피함) */
function nearby<T extends { rank?: number; fr?: number }>(pool: T[], target: T, n: number, ok: (x: T) => boolean): T[] {
  const r = target.rank ?? target.fr ?? 0;
  const cands = pool.filter((x) => x !== target && ok(x)).sort((a, b) => Math.abs((a.rank ?? a.fr ?? 0) - r) - Math.abs((b.rank ?? b.fr ?? 0) - r));
  return shuffle(cands.slice(0, n * 6)).slice(0, n);
}

const hunLabel = (c: CharLite) => (c.hun ? `${c.hun} ${c.eum}` : c.eum || "?");
const hangulOf = (py: string, style: HangulStyle) => {
  try {
    return syllableToHangul(py, style);
  } catch {
    return py;
  }
};

export function charQuestion(c: CharLite, pool: CharLite[], kind: QuestionKind, style: HangulStyle): Question | null {
  const key = `c:${c.s}`;
  if (kind === "char-to-hun") {
    if (!c.eum) return null;
    const ds = nearby(pool, c, 3, (x) => !!x.eum && hunLabel(x) !== hunLabel(c));
    return {
      key, kind, prompt: c.s, promptKind: "hanzi", speakText: c.s,
      choices: shuffle([c, ...ds].map((x) => ({ id: x.s, label: hunLabel(x) }))),
      answer: c.s,
    };
  }
  if (kind === "char-to-hanja") {
    if (!c.t) return null;
    const ds = nearby(pool, c, 3, (x) => !!x.t && x.t !== c.t);
    return {
      key, kind, prompt: c.s, promptKind: "hanzi", promptSub: "한국식 한자(정자)는?", speakText: c.s,
      choices: shuffle([c, ...ds].map((x) => ({ id: x.s, label: x.t, hanja: true }))),
      answer: c.s,
    };
  }
  if (kind === "char-to-pron") {
    const target = hangulOf(c.py, style) + c.tone;
    const seen = new Set([target]);
    const ds: CharLite[] = [];
    // 같은 한글 발음에 다른 성조 1개 + 다른 발음 2개
    const sameSound = pool.find((x) => hangulOf(x.py, style) === hangulOf(c.py, style) && x.tone !== c.tone);
    if (sameSound) {
      ds.push(sameSound);
      seen.add(hangulOf(sameSound.py, style) + sameSound.tone);
    }
    for (const x of nearby(pool, c, 10, () => true)) {
      const k = hangulOf(x.py, style) + x.tone;
      if (seen.has(k) || ds.length >= 3) continue;
      seen.add(k);
      ds.push(x);
    }
    return {
      key, kind, prompt: c.s, promptKind: "hanzi", promptSub: "중국어 발음은?", speakText: c.s,
      choices: shuffle([c, ...ds].map((x) => ({ id: x.s, label: hangulOf(x.py, style), py: [x.py], tones: [x.tone] }))),
      answer: c.s,
    };
  }
  if (kind === "pinyin-to-char") {
    // 발음(성조 포함)이 같은 글자는 보기에서 뺀다. 같은 소리에 다른 성조 2개 + 비슷한 빈도의 다른 소리로 채움
    const soundOf = (x: CharLite) => hangulOf(x.py, style);
    const plainOf = (x: CharLite) => parseSyllable(x.py).plain;
    const sameAsAnswer = (x: CharLite) => x.tone === c.tone && (plainOf(x) === plainOf(c) || soundOf(x) === soundOf(c));
    const ds: CharLite[] = [];
    const seen = new Set([soundOf(c) + c.tone]);
    const add = (x: CharLite) => {
      const k = soundOf(x) + x.tone;
      if (ds.length >= 3 || x === c || seen.has(k) || sameAsAnswer(x)) return;
      seen.add(k);
      ds.push(x);
    };
    shuffle(pool.filter((x) => plainOf(x) === plainOf(c) && x.tone !== c.tone && x.rank <= Math.max(2000, c.rank * 2)))
      .slice(0, 2)
      .forEach(add);
    for (const x of nearby(pool, c, 12, () => true)) add(x);
    if (ds.length < 3) return null;
    return {
      key, kind, prompt: c.py, promptKind: "pron", promptPy: [c.py], promptTones: [c.tone], promptSub: "이 발음의 간체자는?", speakText: c.s,
      choices: shuffle([c, ...ds].map((x) => ({ id: x.s, label: x.s, hanzi: true }))),
      answer: c.s,
    };
  }
  if (kind === "char-to-type") {
    return {
      key, kind, prompt: c.s, promptKind: "hanzi", promptSub: "발음을 성조까지 쳐 보세요", speakText: c.s,
      choices: [], answer: "",
      typing: { chars: c.s, py: [c.py] },
    };
  }
  if (kind === "hun-to-char") {
    if (!c.hun) return null;
    const ds = nearby(pool, c, 3, (x) => x.hun !== c.hun);
    return {
      key, kind, prompt: hunLabel(c), promptKind: "text", promptSub: c.t ? `정자 ${c.t}` : undefined, speakText: c.s,
      choices: shuffle([c, ...ds].map((x) => ({ id: x.s, label: x.s, hanzi: true }))),
      answer: c.s,
    };
  }
  return null;
}

export function wordQuestion(w: WordLite, pool: WordLite[], kind: QuestionKind): Question | null {
  const key = `w:${w.s}`;
  if (kind === "word-to-type") {
    if (!w.py.length) return null;
    const meaning = w.ko && !w.ko.startsWith("(영)") ? w.ko : "";
    return {
      key, kind, prompt: w.s, promptKind: "hanzi", promptSub: meaning ? `‘${meaning}’ · 발음을 성조까지 쳐 보세요` : "발음을 성조까지 쳐 보세요", speakText: w.s,
      choices: [], answer: "",
      typing: { chars: w.s, py: w.py, spoken: w.spoken },
    };
  }
  if (!w.ko) return null;
  const ds = nearby(pool, w, 3, (x) => !!x.ko && !x.ko.startsWith("(영)") && x.ko !== w.ko && [...x.s].length === [...w.s].length);
  if (ds.length < 3) return null;
  if (kind === "word-to-meaning") {
    return {
      key, kind, prompt: w.s, promptKind: "hanzi", speakText: w.s,
      choices: shuffle([w, ...ds].map((x) => ({ id: x.s, label: x.ko }))),
      answer: w.s,
    };
  }
  if (kind === "meaning-to-word") {
    return {
      key, kind, prompt: w.ko, promptKind: "text", speakText: w.s,
      choices: shuffle([w, ...ds].map((x) => ({ id: x.s, label: x.s, hanzi: true }))),
      answer: w.s,
    };
  }
  return null;
}

export interface QuizOptions {
  /** 발음을 직접 치는 문제를 섞을지 */
  typing?: boolean;
}

/** 한 글자에 대해 여러 유형 중 하나를 골라 문제 만들기 */
export function randomCharQuestion(
  c: CharLite,
  pool: CharLite[],
  style: HangulStyle,
  exclude: QuestionKind[] = [],
  opts: QuizOptions = {},
): Question | null {
  const all: QuestionKind[] = ["char-to-hun", "char-to-pron", "char-to-hanja", "hun-to-char", "pinyin-to-char"];
  if (opts.typing) all.push("char-to-type");
  const kinds = shuffle(all).filter((k) => !exclude.includes(k));
  for (const k of kinds) {
    const q = charQuestion(c, pool, k, style);
    if (q) return q;
  }
  return null;
}

export function randomWordQuestion(w: WordLite, pool: WordLite[], opts: QuizOptions = {}, exclude: QuestionKind[] = []): Question | null {
  const r = Math.random();
  const first: QuestionKind = opts.typing && r < 0.3 ? "word-to-type" : r < 0.65 ? "word-to-meaning" : "meaning-to-word";
  const order: QuestionKind[] = [first, "word-to-meaning", "meaning-to-word"];
  if (opts.typing) order.push("word-to-type");
  for (const k of order) {
    if (exclude.includes(k)) continue;
    const q = wordQuestion(w, pool, k);
    if (q) return q;
  }
  return null;
}

export { shuffle };
export const toneOfPy = (py: string) => parseSyllable(py).tone;
