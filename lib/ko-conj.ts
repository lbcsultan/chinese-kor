/**
 * 한국어 활용 (필요한 만큼만): 기본형 "가다" → 가요·갔어요·간·갈 …
 * 여러 낱말로 된 기본형("비가 오다")은 마지막 낱말만 바뀐다. 순수 함수만 둔다.
 */

const BASE = 0xac00;
const isSyl = (c: string) => c >= "가" && c <= "힣";
const split = (c: string) => {
  const n = c.charCodeAt(0) - BASE;
  return [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28] as const;
};
const join = (l: number, v: number, t = 0) => String.fromCharCode(BASE + l * 588 + v * 28 + t);
// 모음 번호: ㅏ0 ㅐ1 ㅑ2 ㅓ4 ㅔ5 ㅕ6 ㅗ8 ㅘ9 ㅚ11 ㅜ13 ㅝ14 ㅞ15 ㅡ18 ㅣ20, 받침 번호: ㄴ4 ㄷ7 ㄹ8 ㅂ17 ㅅ19 ㅆ20 ㅎ27
const T = { ㄴ: 4, ㄷ: 7, ㄹ: 8, ㅂ: 17, ㅅ: 19, ㅆ: 20, ㅎ: 27 };

/** 마지막 글자의 받침 번호 (한글이 아니면 -1) */
export const batchim = (s: string) => {
  const c = s.replace(/[)\]"'’”]+$/, "").at(-1) ?? "";
  if (/[0-9]/.test(c)) return "013678".includes(c) ? (/[178]/.test(c) ? T.ㄹ : 1) : 0;
  return isSyl(c) ? split(c)[2] : -1;
};
/** 받침에 맞는 조사: josa("책", "을", "를") */
export const josa = (s: string, withB: string, without: string) => s + (batchim(s) > 0 ? withB : without);
/** (으)로 */
export const ro = (s: string) => s + (batchim(s) > 0 && batchim(s) !== T.ㄹ ? "으로" : "로");

const B_REGULAR = /(입|잡|씹|뽑|집|접|좁|꼽|뵙|업)$/;
const D_IRREGULAR = /(듣|깨닫|걷|묻|싣|일컫)$/;
const S_IRREGULAR = /(낫|짓|잇|붓|젓|긋)$/;
const H_IRREGULAR = /(렇|떻|갛|랗|얗|맣|멓|겋|렇|옇|퍼렇)$/;
const EU_DROP = /(따르|치르|들르|잠그|담그)$/;

export const stemOf = (lemma: string) => lemma.replace(/다$/, "");
const swap = (stem: string, v: number, t: number) => {
  const [l] = split(stem.at(-1)!);
  return stem.slice(0, -1) + join(l, v, t);
};
const coda = (stem: string, t: number) => {
  const [l, v] = split(stem.at(-1)!);
  return stem.slice(0, -1) + join(l, v, t);
};

/** ~아/어 꼴: 가다 → 가, 먹다 → 먹어, 하다 → 해, 춥다 → 추워 */
export function eo(lemma: string): string {
  const s = stemOf(lemma);
  const last = s.at(-1) ?? "";
  if (!isSyl(last)) return s;
  const [l, v, t] = split(last);
  if (last === "하") return s.slice(0, -1) + "해";
  if (last === "갖") return s.slice(0, -1) + "가져";
  if (s === "이" || / 이$/.test(s) || s.endsWith("아니")) return s + "어";
  if (t === 0) {
    if (last === "르" && !EU_DROP.test(s) && s.length > 1) {
      const prev = coda(s.slice(0, -1), T.ㄹ);
      const pv = split(prev.at(-1)!)[1];
      return prev + (pv === 0 || pv === 8 ? "라" : "러");
    }
    if (v === 18) {
      const p = s.at(-2);
      const pv = p && isSyl(p) ? split(p)[1] : -1;
      return s.slice(0, -1) + join(l, pv === 0 || pv === 8 ? 0 : 4);
    }
    if (v === 8) return swap(s, 9, 0);
    if (v === 13) return swap(s, 14, 0);
    if (v === 20) return swap(s, 6, 0);
    if (v === 11) return swap(s, 10, 0);
    if (v === 0 || v === 4 || v === 1 || v === 5 || v === 6) return s;
    return s + "어";
  }
  if (t === T.ㅂ && !B_REGULAR.test(s)) return coda(s, 0) + (/(돕|곱)$/.test(s) ? "와" : "워");
  if (t === T.ㄷ && D_IRREGULAR.test(s)) return coda(s, T.ㄹ) + (v === 0 || v === 8 ? "아" : "어");
  if (t === T.ㅅ && S_IRREGULAR.test(s)) return coda(s, 0) + (v === 0 || v === 8 ? "아" : "어");
  if (t === T.ㅎ && H_IRREGULAR.test(s)) return swap(s, 1, 0);
  return s + (v === 0 || v === 8 || v === 2 ? "아" : "어");
}

/** 받침 소리로 시작하는 어미(ㄴ, ㄹ)나 '으'가 끼는 어미를 붙인다 */
function eu(lemma: string, t: number, full: string): string {
  const s = stemOf(lemma);
  const last = s.at(-1) ?? "";
  if (!isSyl(last)) return s;
  const b = split(last)[2];
  if (b === 0 || b === T.ㄹ) return coda(s, t);
  if (b === T.ㅂ && !B_REGULAR.test(s)) return coda(s, 0) + join(11, 13, t);
  if (b === T.ㄷ && D_IRREGULAR.test(s)) return coda(s, T.ㄹ) + full;
  if (b === T.ㅅ && S_IRREGULAR.test(s)) return coda(s, 0) + full;
  if (b === T.ㅎ && H_IRREGULAR.test(s)) return coda(s, t);
  return s + full;
}

/** ~(으)ㄹ */
export const futureStem = (lemma: string) => eu(lemma, T.ㄹ, "을");
/** ~(으)면 */
export const conditional = (p: Pred) => {
  if (p.past) return stemOf(past(p.ko)) + "으면";
  const f = futureStem(p.ko);
  return (batchim(stemOf(p.ko)) === T.ㄹ ? f : coda(f, 0)) + "면";
};
/** ~(으)ㄴ */
const n = (lemma: string) => eu(lemma, T.ㄴ, "은");
/** ~았/었다 */
export const past = (lemma: string) => {
  const e = eo(lemma);
  return split(e.at(-1)!)[2] ? e + "었다" : coda(e, T.ㅆ) + "다";
};
/** ~는 앞에서 ㄹ 받침이 빠진다: 만들다 → 만드는 */
const dropL = (s: string) => (batchim(s) === T.ㄹ ? coda(s, 0) : s);

export interface Pred {
  /** 기본형 */
  ko: string;
  /** 형용사처럼 활용 */
  adj?: boolean;
  past?: boolean;
  /** ~ㄹ 것이다 를 붙이기 전의 말 (부정을 안쪽에 넣을 때 씀) */
  from?: string;
}

const isPastLike = (ko: string) => /(있|없)다$/.test(ko);

/** 문장 끝: ~해요 / ~했어요 */
export function polite({ ko, past: p }: Pred): string {
  if (ko.endsWith("거기이다")) return ko.replace(/이다$/, "예요");
  if (/(^|[^가-힣]|거기|살|무엇|계획)이다$/.test(ko)) return p ? ko.slice(0, -2) + "이었어요" : ko.slice(0, -2) + "이에요";
  if (ko.endsWith("것이다")) return ko.replace(/것이다$/, "거예요");
  if (ko.endsWith("아니다")) return ko.replace(/다$/, p ? "었어요" : "에요");
  return p ? past(ko).replace(/다$/, "어요") : eo(ko) + "요";
}

/** 꾸미는 꼴: 먹는 / 먹은 / 비싼 / 있는 */
export function adnominal({ ko, adj, past: p }: Pred): string {
  if (isPastLike(ko)) return stemOf(ko) + (p ? "던" : "는");
  if (ko.endsWith("이다") || ko.endsWith("아니다")) return n(ko);
  if (adj || p) return n(ko);
  return dropL(stemOf(ko)) + "는";
}

/** 예사 서술: 먹는다 / 비싸다 / 먹었다 (~고 생각하다 앞) */
export function plain({ ko, adj, past: p }: Pred): string {
  if (p) return past(ko);
  if (adj || isPastLike(ko) || ko.endsWith("이다") || ko.endsWith("아니다")) return ko;
  const s = stemOf(ko);
  const b = batchim(s);
  return b === 0 || b === T.ㄹ ? coda(s, T.ㄴ) + "다" : s + "는다";
}

/** ~는지 / ~ㄴ지 (모르다·알다 앞) */
export const whether = (p: Pred) => (p.past ? stemOf(past(p.ko)) + "는지" : adnominal(p) + "지");
/** 연결: ~고 */
export const and = (p: Pred) => (p.past ? stemOf(past(p.ko)) : stemOf(p.ko)) + "고";
