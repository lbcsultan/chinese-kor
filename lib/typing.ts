/**
 * 문장 입력 학습의 채점기: 한글 발음+성조 숫자(예: "니3하오3") 또는 병음(예: "ni3 hao3", "nǐhǎo")으로
 * 친 답을 정답 단어와 비교한다.
 *
 * 너그럽게 받는 것
 * - 한글 표기: 학습용(뚱·쭝)과 표준(둥·중) 둘 다 정답
 * - 경성: 5, 0, 숫자 생략(다른 음절에 성조를 쳤을 때) 모두 경성으로 봄
 * - 실제로 읽는 성조(변조, 你好 → ní hǎo): 맞음으로 치되 "sandhi"로 알려 줌
 * - 경성 음절에 그 글자의 본래 성조를 친 경우(认识 rèn shí): citation을 주면 맞음으로 치되 "citation"으로 알려 줌
 * - 띄어쓰기, 아포스트로피, 대소문자, 전각 숫자, ü를 v나 u:로 쓴 것
 */

import { applySandhi, parseSyllable, syllableToHangul, type HangulStyle, type Syllable, type Tone } from "./pinyin.ts";

export interface TypingTarget {
  /** 정답 글자 (예: "你好"). 변조 계산에 쓴다 */
  chars: string;
  /** 음절별 병음, 성조 부호 또는 숫자 (예: ["nǐ", "hǎo"]) */
  py: string[];
  /** 실제로 읽는 성조. 없으면 applySandhi로 계산 */
  spoken?: Tone[];
  /** 음절별로 그 글자가 단독으로 가지는 성조들 (경성 음절 판정용, 예: 识 → [2]) */
  citation?: Tone[][];
}

export type SyllableVerdict =
  | "ok" // 발음·성조 모두 사전대로
  | "sandhi" // 변조된 성조로 침 (맞음)
  | "citation" // 경성 자리에 글자 본래 성조를 침 (맞음)
  | "wrong-tone" // 발음은 맞고 성조가 틀림
  | "no-tone" // 성조를 하나도 치지 않음
  | "wrong-sound"; // 발음이 틀림

export type GradeKind = "correct" | "sandhi" | "citation" | "tone" | "no-tone" | "sound" | "empty";

export interface SyllableResult {
  /** 정답 한글 발음 (요청한 표기 방식) */
  hangul: string;
  /** 정답 병음 (부호 없는 소문자, ü 포함) */
  plain: string;
  /** 사전 성조 */
  tone: Tone;
  /** 실제로 읽는 성조 */
  spoken: Tone;
  /** 친 성조 (성조를 하나도 안 쳤거나 발음 정렬에 실패하면 null) */
  typed: Tone | null;
  /** 발음 정렬에 실패하면 null */
  verdict: SyllableVerdict | null;
}

export interface GradeResult {
  /** 맞음으로 칠지 (correct, sandhi, citation) */
  correct: boolean;
  kind: GradeKind;
  mode: "hangul" | "pinyin";
  syllables: SyllableResult[];
}

interface Expected {
  syl: Syllable;
  plain: string;
  erhua: boolean;
  tone: Tone;
  spoken: Tone;
  citation: Tone[];
  /**
   * 입력과 비교할 모양들. 모양 하나는 조각 배열이고, 조각마다 뒤에 성조 숫자가 올 수 있다.
   * 한글: 학습용·표준. 儿化는 붙인 모양(날) 외에 나눈 모양(나 + 얼)도. 병음: nar, na + r
   */
  hangulForms: string[][];
  pinyinForms: string[][];
}

const STYLES: HangulStyle[] = ["learner", "standard"];

/**
 * 儿化: 단어 데이터는 哪儿을 ["nǎ", "r"]로 둔다. 화면(Pron)처럼 r을 앞 음절에 붙여 한 음절 "nǎr"(날)로 친다.
 */
function mergeErhua(target: TypingTarget): { syls: Syllable[]; chars: string[]; spoken?: Tone[]; citation: Tone[][] } {
  const chars = [...target.chars];
  const syls: Syllable[] = [];
  const keptChars: string[] = [];
  const spoken: Tone[] = [];
  const citation: Tone[][] = [];
  target.py.forEach((p, i) => {
    if (p === "r" && syls.length > 0) {
      syls[syls.length - 1] = { ...syls[syls.length - 1], erhua: true };
      return;
    }
    syls.push(parseSyllable(p));
    keptChars.push(chars[i] ?? "");
    if (target.spoken) spoken.push(target.spoken[i]);
    citation.push(target.citation?.[i] ?? []);
  });
  return { syls, chars: keptChars, spoken: target.spoken ? spoken : undefined, citation };
}

function expectedOf(target: TypingTarget): Expected[] {
  const m = mergeErhua(target);
  const tones = m.syls.map((s) => s.tone);
  const spoken = m.spoken ?? applySandhi(m.chars, tones);
  return m.syls.map((s, i) => ({
    syl: s,
    plain: s.plain,
    erhua: s.erhua,
    tone: s.tone,
    spoken: spoken[i] ?? s.tone,
    citation: m.citation[i],
    hangulForms: hangulFormsOf(s),
    pinyinForms: s.erhua ? [[s.plain + "r"], [s.plain, "r"]] : [[s.plain]],
  }));
}

function hangulFormsOf(s: Syllable): string[][] {
  const merged = [...new Set(STYLES.map((st) => syllableToHangul(s, st)))].map((h) => [h]);
  if (!s.erhua) return merged;
  const plain = { ...s, erhua: false };
  const split = [...new Set(STYLES.map((st) => syllableToHangul(plain, st)))].map((h) => [h, "얼"]);
  return [...merged, ...split];
}

/** 입력 방식: 한글 발음 또는 병음 */
export type InputKind = "hangul" | "pinyin";

/** 정답을 입력 예시 모양으로 (한글 "니3하오3", 병음 "ni3hao3", 경성은 5, ü는 v) */
export function expectedAnswer(target: TypingTarget, style: HangulStyle = "learner", input: InputKind = "hangul"): string {
  return mergeErhua(target)
    .syls.map((s) => {
      const body = input === "pinyin" ? s.plain.replace("ü", "v") + (s.erhua ? "r" : "") : syllableToHangul(s, style);
      return body + (s.tone === 0 ? 5 : s.tone);
    })
    .join("");
}

/** 채점 결과의 음절 하나를 입력 방식에 맞는 글자로 (설명 문구용) */
export const syllableLabel = (s: SyllableResult, input: InputKind) => (input === "pinyin" ? s.plain : s.hangul);

/** 한글 입력기가 아직 조합 중일 수 있는 입력인지 (끝 글자가 한글 음절·자모) */
export const endsWithHangul = (value: string) => /[ᄀ-ᇿ㄰-㆏가-힣]$/.test(value);

// ---------- 입력 읽기 ----------

/** 입력 한 칸: 글자 하나(한글 음절 블록 또는 로마자) + 그 글자에 붙은 성조 부호 */
interface Unit {
  ch: string;
  mark: Tone | null;
}

/** 입력을 [글자들, 각 글자 뒤 숫자] 로. 구분자(공백, ', -)는 "sep"로 남김 */
type Piece = { kind: "unit"; unit: Unit } | { kind: "digit"; tone: Tone } | { kind: "sep" };

const MARKS: Record<string, [string, Tone]> = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["ü", 1], ǘ: ["ü", 2], ǚ: ["ü", 3], ǜ: ["ü", 4],
  ń: ["n", 2], ň: ["n", 3], ǹ: ["n", 4], ḿ: ["m", 2],
};

function readInput(raw: string): { pieces: Piece[]; mode: "hangul" | "pinyin" } {
  // NFKC: 전각 숫자·문자 → 반각. 한글 음절은 그대로, 병음 부호는 NFC로 다시 묶는다
  const text = raw.normalize("NFKC").normalize("NFC").toLowerCase().replace(/u:/g, "ü").replace(/v/g, "ü");
  const mode = /[\uac00-\ud7a3]/.test(text) ? "hangul" : "pinyin";
  const pieces: Piece[] = [];
  for (const ch of text) {
    if (/[0-5]/.test(ch)) {
      const n = Number(ch);
      pieces.push({ kind: "digit", tone: (n === 5 ? 0 : n) as Tone });
    } else if (/[\s'’\-·.,]/.test(ch)) {
      pieces.push({ kind: "sep" });
    } else if (MARKS[ch]) {
      pieces.push({ kind: "unit", unit: { ch: MARKS[ch][0], mark: MARKS[ch][1] } });
    } else {
      pieces.push({ kind: "unit", unit: { ch, mark: null } });
    }
  }
  return { pieces, mode };
}

// ---------- 정렬 ----------

interface Aligned {
  /** 음절별로 친 성조: 숫자 또는 부호. 없으면 undefined */
  tones: (Tone | undefined)[];
}

/** 입력 조각을 정답 음절들에 차례로 맞춰 본다. 못 맞추면 null */
function align(pieces: Piece[], exp: Expected[], mode: "hangul" | "pinyin"): Aligned | null {
  const n = pieces.length;
  const memo = new Map<string, (Tone | undefined)[] | null>();

  const skipSep = (p: number) => {
    while (p < n && pieces[p].kind === "sep") p++;
    return p;
  };

  const go = (i: number, p: number): (Tone | undefined)[] | null => {
    p = skipSep(p);
    if (i === exp.length) return p === n ? [] : null;
    const key = `${i}:${p}`;
    if (memo.has(key)) return memo.get(key)!;
    let result: (Tone | undefined)[] | null = null;
    const forms = mode === "hangul" ? exp[i].hangulForms : exp[i].pinyinForms;
    for (const parts of forms) {
      // 조각을 차례로 맞추고, 조각마다 뒤에 오는 숫자를 성조로 (첫 성조가 이김: "na3r", "나3얼")
      let q = p;
      let tone: Tone | undefined;
      let ok = true;
      for (const [k, part] of parts.entries()) {
        if (k > 0) q = skipSep(q);
        const len = [...part].length;
        const slice = pieces.slice(q, q + len);
        if (slice.length !== len || slice.some((x) => x.kind !== "unit")) {
          ok = false;
          break;
        }
        const units = slice.map((x) => (x as { unit: Unit }).unit);
        if (units.map((u) => u.ch).join("") !== part) {
          ok = false;
          break;
        }
        tone ??= units.find((u) => u.mark !== null)?.mark ?? undefined;
        q += len;
        // 숫자는 음절 바로 뒤에 (띄어 쓴 뒤 숫자도 허용: "니 3")
        const r = skipSep(q);
        if (r < n && pieces[r].kind === "digit") {
          tone ??= (pieces[r] as { tone: Tone }).tone;
          q = r + 1;
        }
      }
      if (!ok) continue;
      const rest = go(i + 1, q);
      if (rest) {
        result = [tone, ...rest];
        break;
      }
    }
    memo.set(key, result);
    return result;
  };

  const tones = go(0, 0);
  return tones ? { tones } : null;
}

/**
 * 정렬에 실패했을 때: 숫자나 구분자로 나눈 덩어리 수가 음절 수와 같으면
 * 덩어리마다 비교해서 어느 음절이 틀렸는지 알려 준다.
 */
function fallback(pieces: Piece[], exp: Expected[], mode: "hangul" | "pinyin"): { ok: boolean; tone?: Tone }[] | null {
  const chunks: { text: string; tone?: Tone }[] = [];
  let cur = "";
  let mark: Tone | undefined;
  const flush = (tone?: Tone) => {
    if (cur) chunks.push({ text: cur, tone: tone ?? mark });
    cur = "";
    mark = undefined;
  };
  for (const pc of pieces) {
    if (pc.kind === "unit") {
      cur += pc.unit.ch;
      if (pc.unit.mark !== null) mark = pc.unit.mark;
    } else if (pc.kind === "digit") {
      if (cur) flush(pc.tone);
      else if (chunks.length) chunks[chunks.length - 1].tone = pc.tone;
    } else flush();
  }
  flush();
  if (chunks.length !== exp.length) return null;
  return chunks.map((c, i) => ({
    ok: (mode === "hangul" ? exp[i].hangulForms : exp[i].pinyinForms).some((f) => f.join("") === c.text),
    tone: c.tone,
  }));
}

// ---------- 채점 ----------

function toneVerdict(e: Expected, typed: Tone): SyllableVerdict {
  if (typed === e.tone) return "ok";
  if (typed === e.spoken) return "sandhi";
  if (e.tone === 0 && e.citation.includes(typed)) return "citation";
  return "wrong-tone";
}

const KIND_RANK: GradeKind[] = ["sound", "no-tone", "tone", "citation", "sandhi", "correct"];

export function gradeTyping(input: string, target: TypingTarget, style: HangulStyle = "learner"): GradeResult {
  const exp = expectedOf(target);
  const { pieces, mode } = readInput(input);
  const base = (e: Expected): SyllableResult => ({
    hangul: syllableToHangul(e.syl, style),
    plain: e.plain,
    tone: e.tone,
    spoken: e.spoken,
    typed: null,
    verdict: null,
  });

  if (!pieces.some((p) => p.kind === "unit")) {
    return { correct: false, kind: "empty", mode, syllables: exp.map((e) => base(e)) };
  }

  const aligned = align(pieces, exp, mode);
  if (!aligned) {
    const fb = fallback(pieces, exp, mode);
    const syllables = exp.map((e, i) => {
      const r = base(e);
      if (fb) {
        r.typed = fb[i].tone ?? null;
        r.verdict = fb[i].ok ? (r.typed === null ? null : toneVerdict(e, r.typed)) : "wrong-sound";
      }
      return r;
    });
    return { correct: false, kind: "sound", mode, syllables };
  }

  // 성조를 하나라도 쳤으면, 안 친 음절은 경성으로 본다 (모두 경성인 단어는 안 쳐도 맞음: 的 de)
  const anyTone = aligned.tones.some((t) => t !== undefined) || exp.every((e) => e.tone === 0);
  const syllables = exp.map((e, i) => {
    const r = base(e);
    if (!anyTone) {
      r.verdict = "no-tone";
      return r;
    }
    r.typed = aligned.tones[i] ?? 0;
    r.verdict = toneVerdict(e, r.typed);
    return r;
  });

  const kindOf = (v: SyllableVerdict): GradeKind =>
    v === "ok" ? "correct" : v === "wrong-tone" ? "tone" : v === "wrong-sound" ? "sound" : v;
  let kind: GradeKind = "correct";
  for (const s of syllables) {
    const k = kindOf(s.verdict!);
    if (KIND_RANK.indexOf(k) < KIND_RANK.indexOf(kind)) kind = k;
  }
  return { correct: kind === "correct" || kind === "sandhi" || kind === "citation", kind, mode, syllables };
}
