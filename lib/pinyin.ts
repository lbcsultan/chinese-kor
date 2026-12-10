/**
 * 병음 처리: 음절 파싱, 성조 번호, 병음 → 한글 발음 변환, 성조 변화(변조).
 *
 * 한글 표기 규칙
 * - "standard": 국립국어원 외래어 표기법(중국어 주음부호-한글 대조표)을 따른다.
 * - "learner": standard에서 무기음(b, d, g, j, zh)만 된소리(ㅃ ㄸ ㄲ ㅉ ㅉ)로 바꾼 학습용 표기.
 *   (z → ㅉ, s → ㅆ 는 표기법에서도 이미 된소리)
 */

export type Tone = 0 | 1 | 2 | 3 | 4; // 0 = 경성
export type HangulStyle = "learner" | "standard";

export interface Syllable {
  /** 성조 부호 없는 소문자 병음, ü는 "ü"로 표기 (예: "xue", "lü") */
  plain: string;
  tone: Tone;
  /** 儿化: 음절 끝에 r이 붙은 경우 */
  erhua: boolean;
}

const TONE_MARKS: Record<string, [string, Tone]> = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["ü", 1], ǘ: ["ü", 2], ǚ: ["ü", 3], ǜ: ["ü", 4],
  ń: ["n", 2], ň: ["n", 3], ǹ: ["n", 4], ḿ: ["m", 2],
};

/** "xué" / "xue2" / "lv4" / "lu:4" → Syllable */
export function parseSyllable(input: string): Syllable {
  let s = input.trim().toLowerCase().normalize("NFC");
  let tone: Tone = 0;
  const numMatch = s.match(/([0-5])$/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    tone = (n === 5 ? 0 : n) as Tone;
    s = s.slice(0, -1);
  }
  let out = "";
  for (const ch of s) {
    const m = TONE_MARKS[ch];
    if (m) {
      out += m[0];
      tone = m[1];
    } else {
      out += ch;
    }
  }
  out = out.replace(/u:/g, "ü").replace(/v/g, "ü");
  let erhua = false;
  if (out.length > 2 && out.endsWith("r") && out !== "er") {
    erhua = true;
    out = out.slice(0, -1);
  }
  return { plain: out, tone, erhua };
}

const INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s", "y", "w"];

/** y/w 표기와 약식 표기(iu, ui, un)를 풀어서 [성모, 운모]로 정규화 */
export function splitInitialFinal(plain: string): [string, string] {
  let initial = "";
  for (const ini of INITIALS) {
    if (plain.startsWith(ini)) {
      initial = ini;
      break;
    }
  }
  let final = plain.slice(initial.length);

  if (initial === "y") {
    initial = "";
    const map: Record<string, string> = {
      i: "i", a: "ia", e: "ie", ao: "iao", ou: "iou", an: "ian", in: "in", ang: "iang", ing: "ing", ong: "iong",
      u: "ü", ue: "üe", uan: "üan", un: "ün", "ü": "ü", "üe": "üe", "üan": "üan", "ün": "ün", o: "io",
    };
    final = map[final] ?? "i" + final;
  } else if (initial === "w") {
    initial = "";
    const map: Record<string, string> = {
      u: "u", a: "ua", o: "uo", ai: "uai", ei: "uei", an: "uan", en: "uen", ang: "uang", eng: "ueng",
    };
    final = map[final] ?? "u" + final;
  } else if (["j", "q", "x"].includes(initial)) {
    final = final.replace(/^u/, "ü");
  }

  if (initial !== "") {
    if (final === "iu") final = "iou";
    else if (final === "ui") final = "uei";
    else if (final === "un") final = "uen";
  }
  if (["zh", "ch", "sh", "r", "z", "c", "s"].includes(initial) && final === "i") {
    final = "ɨ";
  }
  return [initial, final];
}

// 한글 자모 조합
const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const JUNG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

function compose(cho: string, jung: string, jong = ""): string {
  const c = CHO.indexOf(cho);
  const v = JUNG.indexOf(jung);
  const t = JONG.indexOf(jong);
  if (c < 0 || v < 0 || t < 0) throw new Error(`bad jamo ${cho}${jung}${jong}`);
  return String.fromCharCode(0xac00 + (c * 21 + v) * 28 + t);
}

const INITIAL_JAMO: Record<HangulStyle, Record<string, string>> = {
  standard: {
    "": "ㅇ", b: "ㅂ", p: "ㅍ", m: "ㅁ", f: "ㅍ", d: "ㄷ", t: "ㅌ", n: "ㄴ", l: "ㄹ", g: "ㄱ", k: "ㅋ", h: "ㅎ",
    j: "ㅈ", q: "ㅊ", x: "ㅅ", zh: "ㅈ", ch: "ㅊ", sh: "ㅅ", r: "ㄹ", z: "ㅉ", c: "ㅊ", s: "ㅆ",
  },
  learner: {
    "": "ㅇ", b: "ㅃ", p: "ㅍ", m: "ㅁ", f: "ㅍ", d: "ㄸ", t: "ㅌ", n: "ㄴ", l: "ㄹ", g: "ㄲ", k: "ㅋ", h: "ㅎ",
    j: "ㅉ", q: "ㅊ", x: "ㅅ", zh: "ㅉ", ch: "ㅊ", sh: "ㅅ", r: "ㄹ", z: "ㅉ", c: "ㅊ", s: "ㅆ",
  },
};

type Block = [string, string?]; // [중성, 종성]

/** 운모 → 한글 블록들. withInitial: 자음 성모가 있는지 */
function finalBlocks(final: string, withInitial: boolean): Block[] {
  switch (final) {
    case "a": return [["ㅏ"]];
    case "o": return [["ㅗ"]];
    case "e": return [["ㅓ"]];
    case "ê": return [["ㅔ"]];
    case "ai": return [["ㅏ"], ["ㅣ"]];
    case "ei": return [["ㅔ"], ["ㅣ"]];
    case "ao": return [["ㅏ"], ["ㅗ"]];
    case "ou": return [["ㅓ"], ["ㅜ"]];
    case "an": return [["ㅏ", "ㄴ"]];
    case "en": return [["ㅓ", "ㄴ"]];
    case "ang": return [["ㅏ", "ㅇ"]];
    case "eng": return [["ㅓ", "ㅇ"]];
    case "er": return [["ㅓ", "ㄹ"]];
    case "ong": return [["ㅜ", "ㅇ"]];
    case "ɨ": return [["ㅡ"]];
    case "i": return [["ㅣ"]];
    case "ia": return [["ㅑ"]];
    case "io": return [["ㅛ"]];
    case "ie": return [["ㅖ"]];
    case "iao": return [["ㅑ"], ["ㅗ"]];
    case "iou": return [["ㅠ"]];
    case "ian": return [["ㅖ", "ㄴ"]];
    case "in": return [["ㅣ", "ㄴ"]];
    case "iang": return [["ㅑ", "ㅇ"]];
    case "ing": return [["ㅣ", "ㅇ"]];
    case "iong": return [["ㅠ", "ㅇ"]];
    case "u": return [["ㅜ"]];
    case "ua": return [["ㅘ"]];
    case "uo": return [["ㅝ"]];
    case "uai": return [["ㅘ"], ["ㅣ"]];
    case "uei": return withInitial ? [["ㅜ"], ["ㅣ"]] : [["ㅞ"], ["ㅣ"]];
    case "uan": return [["ㅘ", "ㄴ"]];
    case "uen": return withInitial ? [["ㅜ", "ㄴ"]] : [["ㅝ", "ㄴ"]];
    case "uang": return [["ㅘ", "ㅇ"]];
    case "ueng": return [["ㅝ", "ㅇ"]];
    case "ü": return [["ㅟ"]];
    case "üe": return [["ㅞ"]];
    case "üan": return [["ㅟ"], ["ㅏ", "ㄴ"]];
    case "ün": return [["ㅟ", "ㄴ"]];
    case "m": return [["ㅡ", "ㅁ"]];
    case "n": return [["ㅡ", "ㄴ"]];
    case "ng": return [["ㅡ", "ㅇ"]];
    default:
      throw new Error(`unknown final: ${final}`);
  }
}

// ㅈ ㅉ ㅊ 뒤의 이중모음은 단모음으로 (외래어 표기법 제3장 7항)
const DEPALATALIZE: Record<string, string> = { ㅑ: "ㅏ", ㅕ: "ㅓ", ㅛ: "ㅗ", ㅠ: "ㅜ", ㅖ: "ㅔ", ㅒ: "ㅐ" };

/** 음절 하나 → 한글 (예: "xué" → "쉐", "zhōng" → "쭝"(learner) / "중"(standard)) */
export function syllableToHangul(input: string | Syllable, style: HangulStyle = "learner"): string {
  const syl = typeof input === "string" ? parseSyllable(input) : input;
  const [initial, final] = splitInitialFinal(syl.plain);
  // 성모 없이 m, n, ng 만 있는 감탄사 (嗯 ń 등)
  const cho = INITIAL_JAMO[style][initial];
  if (cho === undefined) throw new Error(`unknown initial: ${initial}`);
  const blocks = finalBlocks(final, initial !== "");
  if (["ㅈ", "ㅉ", "ㅊ"].includes(cho)) {
    blocks[0] = [DEPALATALIZE[blocks[0][0]] ?? blocks[0][0], blocks[0][1]];
  }
  if (syl.erhua) {
    const last = blocks[blocks.length - 1];
    if (!last[1]) blocks[blocks.length - 1] = [last[0], "ㄹ"];
    else blocks.push(["ㅓ", "ㄹ"]);
  }
  return blocks.map(([v, t], i) => compose(i === 0 ? cho : "ㅇ", v, t ?? "")).join("");
}

// ---------- 병음 문자열을 음절로 나누기 ----------

const VALID_CACHE = new Map<string, boolean>();
/** 실제로 쓰일 수 있는 음절 모양인지 (느슨한 검사). 성모 없는 m/n/ng 는 단독일 때만 허용 */
function valid(plain: string, standalone = false): boolean {
  const key = plain + (standalone ? "!" : "");
  let v = VALID_CACHE.get(key);
  if (v === undefined) {
    try {
      const [ini, f] = splitInitialFinal(plain);
      finalBlocks(f, ini !== "");
      v = f.length > 0 && (standalone || ini !== "" || !["m", "n", "ng"].includes(f));
      // 성모 없는 i, u, ü 시작은 y/w 로 써야 함
      if (ini === "" && /^[iuü]/.test(plain)) v = false;
    } catch {
      v = false;
    }
    VALID_CACHE.set(key, v);
  }
  return v;
}

/** 성조 부호를 없앤 문자열과, 각 글자 위치의 성조 */
function stripMarks(s: string): { plain: string; tones: Tone[] } {
  let plain = "";
  const tones: Tone[] = [];
  for (const ch of s.normalize("NFC")) {
    const m = TONE_MARKS[ch];
    if (m) {
      plain += m[0];
      tones.push(m[1]);
    } else {
      plain += ch;
      tones.push(0);
    }
  }
  return { plain, tones };
}

/**
 * 붙여 쓴 병음을 음절로 나눈다. count가 주어지면 정확히 그 개수로 나눈다.
 * 예: splitPinyin("xuésheng", 2) → ["xué", "sheng"], splitPinyin("Xī'ān") → ["xī", "ān"]
 */
export function splitPinyin(text: string, count?: number): string[] | null {
  const lower = text.toLowerCase().normalize("NFC").replace(/[\s·\-]/g, "'");
  const chunks = lower.split("'").filter(Boolean);
  const result: string[] = [];
  // 각 덩어리를 나누되 전체 개수가 count가 되도록 DP
  const splitChunk = (chunk: string): string[][] => {
    const { plain } = stripMarks(chunk);
    const n = plain.length;
    const memo = new Map<number, string[][]>();
    const go = (i: number): string[][] => {
      if (i === n) return [[]];
      if (memo.has(i)) return memo.get(i)!;
      const out: string[][] = [];
      for (let len = Math.min(6, n - i); len >= 1; len--) {
        let piece = plain.slice(i, i + len);
        const standalone = i === 0 && len === n;
        // 儿化 r 허용
        if (!valid(piece, standalone)) {
          if (!(piece.length > 2 && piece.endsWith("r") && valid(piece.slice(0, -1)))) continue;
        }
        // a, e, o 로 시작하는 음절 앞에는 아포스트로피가 오므로, 그 앞에서 끊지 않는다
        const next = plain[i + len];
        if (next && "aeoê".includes(next)) continue;
        piece = chunk.slice(i, i + len);
        for (const rest of go(i + len)) out.push([piece, ...rest]);
        if (out.length > 50) break;
      }
      memo.set(i, out);
      return out;
    };
    return go(0);
  };
  const options = chunks.map(splitChunk);
  if (options.some((o) => o.length === 0)) return null;
  if (count === undefined) {
    for (const o of options) result.push(...o[0]);
    return result;
  }
  // 덩어리별 후보 조합 중 총 개수가 count인 것 (가장 긴 음절 우선 = 후보 순서)
  const pick = (idx: number, remaining: number): string[] | null => {
    if (idx === options.length) return remaining === 0 ? [] : null;
    for (const cand of options[idx]) {
      if (cand.length > remaining) continue;
      const rest = pick(idx + 1, remaining - cand.length);
      if (rest) return [...cand, ...rest];
    }
    return null;
  };
  return pick(0, count);
}

// ---------- 성조 변화 ----------

/**
 * 사전 성조 → 실제로 읽는 성조.
 * - 3성 + 3성 → 2성 + 3성 (연속이면 마지막만 3성)
 * - 不 + 4성 → 2성
 * - 一 + 4성 → 2성, 一 + 1·2·3성 → 4성 (단어 끝이나 서수·숫자 뒤는 그대로)
 */
export function applySandhi(chars: string[], tones: Tone[]): Tone[] {
  const out = [...tones];
  const n = tones.length;
  for (let i = 0; i < n - 1; i++) {
    const next = tones[i + 1];
    if (chars[i] === "不" && tones[i] === 4 && next === 4) out[i] = 2;
    if (chars[i] === "一" && tones[i] === 1) {
      const prev = chars[i - 1];
      const isOrdinal = prev === "第" || /[一二三四五六七八九十零百千万]/.test(prev ?? "") ;
      if (!isOrdinal) {
        if (next === 4) out[i] = 2;
        else if (next === 1 || next === 2 || next === 3) out[i] = 4;
      }
    }
  }
  // 3성 연속: 오른쪽 끝을 제외하고 2성으로
  let i = 0;
  while (i < n) {
    if (out[i] === 3) {
      let j = i;
      while (j + 1 < n && out[j + 1] === 3) j++;
      for (let k = i; k < j; k++) out[k] = 2;
      i = j + 1;
    } else i++;
  }
  return out;
}

export function toneOf(syllable: string): Tone {
  return parseSyllable(syllable).tone;
}

/** 성조 부호 → 숫자 표기 (xué → xue2) */
export function toNumbered(syllable: string): string {
  const s = parseSyllable(syllable);
  return s.plain.replace("ü", "v") + (s.erhua ? "r" : "") + (s.tone === 0 ? "5" : String(s.tone));
}

const MARK_OF: Record<string, string[]> = {
  a: ["a", "ā", "á", "ǎ", "à"], e: ["e", "ē", "é", "ě", "è"], i: ["i", "ī", "í", "ǐ", "ì"],
  o: ["o", "ō", "ó", "ǒ", "ò"], u: ["u", "ū", "ú", "ǔ", "ù"], ü: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
};

/** 성조 부호 붙이기: ("ma", 3) → "mǎ", ("liu", 2) → "liú", ("lü", 4) → "lǜ" */
export function withToneMark(plain: string, tone: Tone): string {
  const s = plain.replace(/v/g, "ü");
  if (tone === 0) return s;
  let idx = s.search(/[ae]/);
  if (idx < 0) idx = s.indexOf("ou");
  if (idx < 0) {
    for (let i = s.length - 1; i >= 0; i--) if (MARK_OF[s[i]]) { idx = i; break; }
  }
  if (idx < 0) return s;
  return s.slice(0, idx) + MARK_OF[s[idx]][tone] + s.slice(idx + 1);
}
