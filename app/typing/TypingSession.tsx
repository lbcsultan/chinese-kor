"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Pron, TONE_NAME } from "@/components/Pron";
import { useSettings, type PronStage } from "@/components/settings";
import { useLite } from "@/lib/lite";
import { applySandhi, parseSyllable, type Tone } from "@/lib/pinyin";
import { recordAnswer } from "@/lib/progress";
import type { Sentence, SentenceToken } from "@/lib/sentences";
import { hasRecording, loadAudioIndex, speak, speakSyllables } from "@/lib/speech";
import { endsWithHangul, expectedAnswer, gradeTyping, syllableLabel, type GradeResult, type InputKind, type TypingTarget } from "@/lib/typing";
import { recordSentence } from "@/lib/typing-progress";

/** 사전 성조 (부호에서 읽음) */
const tonesOf = (py: string[]): Tone[] => py.map((p) => (p === "r" ? 0 : parseSyllable(p).tone));

/**
 * 토큰마다 채점 대상. 변조(你好 ní hǎo, 很好 hén hǎo)는 단어 안만이 아니라
 * 문장부호 사이 덩어리 전체에서 계산해 토큰에 나눠 준다.
 */
function buildTargets(tokens: SentenceToken[], charTone?: (ch: string) => Tone | undefined): (TypingTarget | null)[] {
  const out: (TypingTarget | null)[] = tokens.map(() => null);
  let run: number[] = [];
  const flush = () => {
    const chars = run.flatMap((i) => [...tokens[i].s]);
    const tones = run.flatMap((i) => tonesOf(tokens[i].py!));
    const spoken = applySandhi(chars, tones);
    let k = 0;
    for (const i of run) {
      const t = tokens[i];
      const n = t.py!.length;
      // 경성 음절에 글자 본래 성조를 쳐도 받아 주도록 (认识 rèn shí)
      const hz = [...t.s];
      const citation = t.py!.map((_, j) => {
        const c = charTone?.(hz[j] ?? "");
        return c ? [c] : [];
      });
      out[i] = { chars: t.s, py: t.py!, spoken: spoken.slice(k, k + n), citation };
      k += n;
    }
    run = [];
  };
  tokens.forEach((t, i) => {
    if (t.py) run.push(i);
    else flush();
  });
  flush();
  return out;
}

interface Feedback {
  kind: "error" | "note";
  text: string;
}

/** 틀렸을 때 알려 줄 말. reveal: 정답 성조까지 알려 줄지 */
function explain(r: GradeResult, reveal: boolean, input: InputKind): string {
  if (r.kind === "no-tone") {
    const ex = input === "pinyin" ? "ni3hao3" : "니3하오3";
    return `음절마다 성조 숫자를 붙여 주세요. 예: ${ex} (경성은 5) · 위의 '성조 없이 연습'을 켜면 발음만 쳐도 돼요`;
  }
  if (r.kind === "tone") {
    const wrong = r.syllables.filter((s) => s.verdict === "wrong-tone");
    return (
      "발음은 맞았어요. 성조가 달라요: " +
      wrong
        .map((s) => `${syllableLabel(s, input)} ${s.typed === 0 ? "경성" : `${s.typed}성`}${reveal ? ` → ${TONE_NAME[s.tone]}` : ""}`)
        .join(", ")
    );
  }
  if (r.kind === "sound") {
    const idx = r.syllables.map((s, i) => (s.verdict === "wrong-sound" ? i + 1 : 0)).filter(Boolean);
    if (idx.length && idx.length < r.syllables.length) return `${idx.join(", ")}번째 음절의 발음이 달라요.`;
    return r.syllables.length > 1 ? `발음이 달라요. 이 단어는 ${r.syllables.length}음절이에요.` : "발음이 달라요.";
  }
  return "";
}

function noteOf(r: GradeResult, t: TypingTarget, answer: string): string | null {
  if (r.kind === "sandhi") return `맞아요! ${t.chars}의 사전 성조는 ${answer} — 이어 읽을 때 성조가 바뀌어요.`;
  if (r.kind === "citation") return `맞아요! 이 단어에서는 경성으로 읽어요: ${answer}`;
  return null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type TypingMode = "follow" | "recall" | "compose" | "dictation";

export const MODES: { id: TypingMode; label: string; desc: string }[] = [
  { id: "follow", label: "따라 치기", desc: "한자와 발음을 보며 쳐요" },
  { id: "recall", label: "보고 치기", desc: "한자만 보고 발음을 떠올려요" },
  { id: "compose", label: "조립하기", desc: "한국어 뜻만 보고 중국어 문장을 만들어요" },
  { id: "dictation", label: "받아쓰기", desc: "소리만 듣고 쳐요" },
];

/** 힌트 단계: 모드마다 무엇을 차례로 보여 줄지 */
type HintStep = "meaning" | "hanzi" | "answer";
const HINT_STEPS: Record<TypingMode, HintStep[]> = {
  follow: ["answer"],
  recall: ["answer"],
  compose: ["hanzi", "answer"],
  dictation: ["meaning", "hanzi", "answer"],
};
const HINT_LABEL: Record<HintStep, string> = { meaning: "뜻 보기", hanzi: "한자 보기", answer: "발음 보기" };

export function TypingSession({ sentence, nextId }: { sentence: Sentence; nextId: string | null }) {
  const { settings, update } = useSettings();
  const lite = useLite();
  const tokens = sentence.tokens;
  const targets = useMemo(() => buildTargets(tokens, (ch) => lite?.charMap.get(ch)?.tone), [tokens, lite]);
  const order = useMemo(() => tokens.map((t, i) => (t.py ? i : -1)).filter((i) => i >= 0), [tokens]);

  const [pos, setPos] = useState(0); // order 안의 위치
  const [input, setInput] = useState("");
  const [tries, setTries] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [firstTry, setFirstTry] = useState<boolean[]>([]);
  const [toneless, setToneless] = useState<number[]>([]); // 성조 없이 넘어간 단어 (토큰 번호)
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingEnter = useRef(false);
  /** 한글 입력기가 글자를 조합하는 중인지 */
  const composing = useRef(false);
  /** 이미 넘어간 단어 위치 (조합 끝과 입력 이벤트가 겹쳐 한 단어를 두 번 넘기지 않도록) */
  const doneAt = useRef(-1);
  const playing = useRef(0);

  const mode: TypingMode = MODES.some((m) => m.id === settings.typingMode) ? settings.typingMode : "follow";
  const noTone = settings.typingNoTone;
  const style = settings.hangulStyle;
  const inputKind: InputKind = settings.typingInput === "pinyin" ? "pinyin" : "hangul";
  const finished = pos >= order.length;
  const cur = finished ? -1 : order[pos];
  const target = cur >= 0 ? targets[cur]! : null;
  // 발음 표시: 한글 발음 위주로. 사용자가 병음 단계를 골랐으면 그대로. 병음으로 칠 때는 병음이 꼭 보이게
  const baseStage: PronStage = settings.stage === "auto" ? 1 : settings.stage;
  const stage: PronStage = inputKind === "pinyin" && baseStage < 2 ? 2 : baseStage;

  const steps = HINT_STEPS[mode];
  const revealed = new Set(steps.slice(0, hintLevel));
  const showAnswer = revealed.has("answer");
  // 지금 단어에서 보이는 것
  const curHanzi = mode === "follow" || mode === "recall" || revealed.has("hanzi") || showAnswer;
  const curMeaning = mode !== "dictation" || revealed.size > 0;
  const curPron = mode === "follow" || showAnswer;

  // 지금 칠 단어가 화면에 보이도록 (긴 문장, 휴대폰)
  useEffect(() => {
    if (cur < 0 || pos === 0) return;
    document.querySelector(`[data-tok="${cur}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [cur, pos]);

  /**
   * 문장 속 단어 읽기. 단어 녹음이나 단어 목록 발음이 없으면 (你好 등)
   * 문장에서 계산한 실제 성조(ní hǎo)로 음절 녹음을 이어 읽는다.
   */
  const say = async (i: number): Promise<number> => {
    const t = tokens[i];
    const tg = targets[i];
    await loadAudioIndex();
    if (tg && !hasRecording(t.s) && !lite?.wordMap.has(t.s)) {
      const spoken = tg.spoken ?? tonesOf(tg.py);
      if (await speakSyllables(tg.py, spoken, settings.speechRate)) return tg.py.length * 0.7;
    }
    return speak(t.s, settings.speechRate);
  };

  // 받아쓰기: 새 단어가 되면 읽어 줌 (첫 단어는 브라우저가 막을 수 있어 "듣기" 버튼도 둠)
  const sayCurrent = useEffectEvent(() => void say(cur));
  useEffect(() => {
    if (mode !== "dictation" || cur < 0) return;
    sayCurrent();
  }, [mode, cur]);

  const reset = () => {
    doneAt.current = -1;
    setPos(0);
    setInput("");
    setTries(0);
    setHintLevel(0);
    setFeedback(null);
    setFirstTry([]);
    setToneless([]);
  };

  const changeMode = (m: TypingMode) => {
    if (m === mode) return;
    update({ typingMode: m });
    reset(); // 모드마다 처음부터 (한 번에 맞힌 비율을 모드별로 매기기 위해)
    inputRef.current?.focus();
  };

  /** withoutTone: 성조 없이 연습에서 발음만 맞혀 넘어감 */
  /** carry: 다음 단어 칸에 남길 글자 (조합이 끝날 때 다음 단어 첫 글자가 같이 들어온 경우) */
  const complete = (r: GradeResult, withoutTone = false, carry = "") => {
    if (doneAt.current === pos) return;
    doneAt.current = pos;
    const t = tokens[cur];
    const ok = tries === 0 && hintLevel === 0;
    // 따라 치기는 발음을 보고 치므로 복습 기록에 넣지 않음. 성조 없이 넘어간 것도 성조를 알았는지 모르므로 넣지 않음
    if (mode !== "follow" && !withoutTone && lite?.wordMap.has(t.s)) recordAnswer(`w:${t.s}`, ok);
    const answer = expectedAnswer(target!, style, inputKind);
    const note = withoutTone ? `성조까지: ${t.s} ${answer}` : noteOf(r, target!, answer);
    setFeedback(note ? { kind: "note", text: note } : null);
    if (withoutTone) setToneless([...toneless, cur]);
    // 받아쓰기는 다음 단어를 읽어 주므로 맞힌 단어 소리는 생략
    if (settings.typingSound && mode !== "dictation") void say(cur);
    const nextFirst = [...firstTry, ok];
    setFirstTry(nextFirst);
    setPos(pos + 1);
    setInput(carry);
    setTries(0);
    setHintLevel(0);
    if (pos + 1 >= order.length) {
      // 성조 없이 연습한 것은 모드 표시·최고 기록에 넣지 않고 횟수만
      const score = nextFirst.filter(Boolean).length / order.length;
      if (noTone) recordSentence(sentence.id, score, `${mode}:notone`, false);
      else recordSentence(sentence.id, score, mode);
    }
  };

  /** 넘어갈 수 있는 입력인지: 맞음, 또는 성조 없이 연습에서 발음만 맞음 */
  const passOf = (r: GradeResult, submitted: boolean): { pass: boolean; withoutTone: boolean } => {
    if (r.correct) return { pass: true, withoutTone: false };
    // 성조 없이 연습: 발음이 맞으면 넘어감. 성조를 쳤는데 틀린 것은 Enter를 눌렀을 때만 (끝 음절 숫자를 치는 중일 수 있어서)
    if (noTone && (r.kind === "no-tone" || (submitted && r.kind === "tone"))) return { pass: true, withoutTone: true };
    return { pass: false, withoutTone: false };
  };

  const check = (value: string, submitted: boolean) => {
    if (!target || doneAt.current === pos) return;
    const r = gradeTyping(value, target, style);
    const p = passOf(r, submitted);
    if (p.pass) {
      complete(r, p.withoutTone);
      return;
    }
    if (!submitted || r.kind === "empty") return;
    const n = tries + 1;
    setTries(n);
    // 두 번 틀릴 때마다 힌트를 한 단계 더 (따라 치기는 이미 다 보임)
    let level = hintLevel;
    if (mode !== "follow" && n % 2 === 0) {
      level = Math.min(steps.length, hintLevel + 1);
      setHintLevel(level);
    }
    const reveal = mode === "follow" || steps.slice(0, level).includes("answer");
    setFeedback({ kind: "error", text: explain(r, reveal, inputKind) });
  };

  /**
   * 맞으면 Enter 없이 바로 다음 단어로. 단, 한글 입력기가 끝 글자를 조합하는 중이면 기다린다:
   * 조합 중에 칸을 비우면 입력기가 그 글자를 새 칸에 다시 넣어 이전 입력이 남는다
   * (경성 단어 的 "더", 성조 없이 연습 "니하오"처럼 숫자 없이 맞는 경우). 조합이 끝나면 onCompositionEnd에서 채점.
   */
  const onChange = (v: string, isComposing = false) => {
    setInput(v);
    if (feedback?.kind === "error") setFeedback(null);
    if ((isComposing || composing.current) && endsWithHangul(v)) return;
    check(v, false);
  };

  /**
   * 조합이 끝났을 때 채점. 다음 단어 첫 글자를 치면서 조합이 끝나면(니하오 + 니 → "니하오니")
   * 끝 글자를 빼고 맞는지 보고, 맞으면 그 글자는 다음 단어 칸에 남긴다.
   */
  const checkComposed = (v: string, submitted: boolean) => {
    if (!target || doneAt.current === pos) return;
    const chars = [...v];
    if (chars.length > 1 && endsWithHangul(v)) {
      const head = chars.slice(0, -1).join("");
      const whole = passOf(gradeTyping(v, target, style), submitted);
      if (!whole.pass) {
        const r = gradeTyping(head, target, style);
        const p = passOf(r, false);
        if (p.pass) {
          complete(r, p.withoutTone, chars[chars.length - 1]);
          return;
        }
      }
    }
    check(v, submitted);
  };

  const addTone = (d: number) => {
    onChange(input + String(d));
    inputRef.current?.focus();
  };

  const playSentence = async () => {
    const my = ++playing.current;
    for (const [i, t] of tokens.entries()) {
      if (!t.py) {
        await sleep(250);
        continue;
      }
      if (playing.current !== my) return;
      const d = await say(i);
      await sleep(Math.max(300, d * 1000));
    }
  };

  const missed = order.filter((_, k) => k < firstTry.length && !firstTry[k]);
  const showKo = mode !== "dictation" || finished;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap rounded-2xl border border-line bg-card p-1 text-sm">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => changeMode(m.id)}
              className={`rounded-full px-3 py-1 ${mode === m.id ? "bg-ink text-paper" : "text-ink-2"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="inline-flex items-center rounded-2xl border border-line bg-card p-1 text-sm" role="group" aria-label="입력 방식">
          {(
            [
              ["hangul", "한글 입력"],
              ["pinyin", "병음 입력"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => {
                if (k === inputKind) return;
                update({ typingInput: k });
                setInput("");
                setFeedback(null);
                inputRef.current?.focus();
              }}
              aria-pressed={inputKind === k}
              className={`rounded-full px-3 py-1 ${inputKind === k ? "bg-ink text-paper" : "text-ink-2"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-sm text-ink-2">
          <input type="checkbox" checked={settings.typingSound} onChange={(e) => update({ typingSound: e.target.checked })} />
          맞히면 소리
        </label>
        <label className="flex items-center gap-1.5 text-sm text-ink-2" title="발음만 맞으면 다음 단어로 넘어가고, 정답 성조를 보여 줘요">
          <input type="checkbox" checked={noTone} onChange={(e) => update({ typingNoTone: e.target.checked })} />
          성조 없이 연습
        </label>
        <span className="ml-auto text-xs text-ink-3">{MODES.find((m) => m.id === mode)!.desc}</span>
      </div>

      <section className="rounded-2xl border border-line bg-card p-5">
        <p className="text-xs text-ink-3">{sentence.title}</p>
        {showKo ? (
          <p className="mt-1 text-lg">{sentence.ko}</p>
        ) : (
          <div className="mt-1 flex items-center gap-2">
            <button onClick={() => void playSentence()} className="rounded-full border border-line px-3 py-1 text-sm">
              ▶ 문장 전체 듣기
            </button>
            <span className="text-sm text-ink-3">한국어 뜻은 다 치고 나면 보여요</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-end gap-x-2 gap-y-5" lang="zh-CN">
          {tokens.map((t, i) => {
            if (!t.py) {
              return (
                <span key={i} className="hanzi self-start text-2xl text-ink-3 sm:text-3xl">
                  {t.s}
                </span>
              );
            }
            const k = order.indexOf(i);
            const state = k < pos ? "done" : k === pos ? "current" : "todo";
            const hanziVisible = state === "done" || mode === "follow" || mode === "recall" || (state === "current" && curHanzi);
            const showPron = state === "done" || mode === "follow" || (state === "current" && curPron);
            return (
              <button
                key={i}
                type="button"
                onClick={() =>
                  state === "done" || (state === "current" && mode === "dictation")
                    ? void say(i)
                    : inputRef.current?.focus()
                }
                className={`flex flex-col items-center rounded-lg border-b-4 px-1.5 pt-1 pb-1.5 ${
                  state === "current"
                    ? "border-accent bg-accent-soft"
                    : state === "done"
                      ? firstTry[k]
                        ? "border-tone-2/60"
                        : "border-tone-1/50"
                      : "border-line"
                }`}
                aria-label={state === "done" ? `${t.s} 듣기` : hanziVisible ? t.s : `${[...t.s].length}글자 단어`}
                data-tok={i}
              >
                <span className={`hanzi text-2xl leading-tight sm:text-3xl ${state === "todo" ? "text-ink-2" : ""}`}>
                  {hanziVisible ? t.s : <span className="text-ink-3/60">{"□".repeat([...t.s].length)}</span>}
                </span>
                <span className={`min-h-5 ${showPron ? "" : "invisible"}`} lang="ko">
                  <Pron py={t.py} tones={tonesOf(t.py)} forceStage={state === "done" && stage > 2 ? 2 : stage} size="sm" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 입력칸: 휴대폰에서는 긴 문장에서도 늘 보이도록 화면 아래에 붙임 */}
      {!finished && target ? (
        <section className="sticky bottom-2 z-10 space-y-2 rounded-2xl border border-line bg-card p-3 shadow-lg sm:static sm:space-y-3 sm:p-5 sm:shadow-none">
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
            {mode === "dictation" && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void say(cur)}
                className="rounded-full bg-ink px-3 py-1 text-paper"
              >
                ▶ 듣기
              </button>
            )}
            {curHanzi && (
              <span className="hanzi text-2xl text-ink" lang="zh-CN">
                {tokens[cur].s}
              </span>
            )}
            {curMeaning && tokens[cur].ko && <span>뜻: {tokens[cur].ko}</span>}
            {curMeaning && !tokens[cur].ko && !curHanzi && <span className="text-ink-3">(뜻 없음: 한자 보기를 눌러 보세요)</span>}
            <span className="text-ink-3">({target.py.filter((p) => p !== "r").length}음절)</span>
          </p>

          {/* 버튼 줄은 입력칸 위에: 휴대폰 자판이 올라와도 가려지지 않게 */}
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            {([1, 2, 3, 4, 5] as const).map((d) => (
              <button
                key={d}
                type="button"
                // 입력칸 포커스(휴대폰 자판)를 유지
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addTone(d)}
                className={`tone-${d === 5 ? 0 : d} h-10 min-w-9 rounded-xl border-2 border-current px-2 text-lg font-bold active:scale-95 sm:h-11 sm:min-w-11 sm:px-3`}
                aria-label={`${d === 5 ? "경성" : `${d}성`} 숫자 넣기`}
              >
                {d === 5 ? "경" : d}
              </button>
            ))}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(input.slice(0, -1));
                inputRef.current?.focus();
              }}
              className="h-10 rounded-xl border-2 border-line px-2.5 text-ink-2 sm:h-11 sm:px-3"
              aria-label="한 글자 지우기"
            >
              ⌫
            </button>
            {hintLevel < steps.length && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setHintLevel(hintLevel + 1)}
                className="ml-auto text-sm text-ink-3 underline"
              >
                {mode === "follow" ? "정답 보기" : HINT_LABEL[steps[hintLevel]]}
              </button>
            )}
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              check(input, true);
            }}
          >
            <input
              ref={inputRef}
              autoFocus
              value={input}
              onChange={(e) => onChange(e.target.value, (e.nativeEvent as InputEvent).isComposing)}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onKeyDown={(e) => {
                // 한글 조합 중 Enter: 조합이 끝난 뒤 채점 (크롬은 조합 중 Enter를 먼저 보냄)
                if (e.key === "Enter" && e.nativeEvent.isComposing) {
                  e.preventDefault();
                  pendingEnter.current = true;
                }
              }}
              onCompositionEnd={(e) => {
                composing.current = false;
                // 조합이 끝난 글자로 채점 (Enter였으면 제출로)
                const submitted = pendingEnter.current;
                pendingEnter.current = false;
                const v = e.currentTarget.value;
                setTimeout(() => checkComposed(v, submitted), 0);
              }}
              placeholder={
                inputKind === "pinyin"
                  ? noTone
                    ? "병음 (예: nihao, 성조 숫자는 안 쳐도 돼요)"
                    : "병음+성조 숫자 (예: ni3hao3)"
                  : noTone
                    ? "한글 발음 (예: 니하오, 성조 숫자는 안 쳐도 돼요)"
                    : "한글+성조 숫자 (예: 니3하오3)"
              }
              lang={inputKind === "pinyin" ? "en" : "ko"}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              enterKeyHint="done"
              spellCheck={false}
              className={`min-w-0 flex-1 rounded-xl border-2 bg-paper px-4 py-3 text-xl outline-none ${
                feedback?.kind === "error" ? "border-tone-1/60" : "border-line focus:border-ink-3"
              }`}
              aria-label="발음 입력"
            />
            <button type="submit" className="rounded-xl bg-ink px-5 font-semibold text-paper">
              확인
            </button>
          </form>


          {showAnswer && (
            <p className="text-sm text-ink-2">
              정답: <b className="text-ink">{expectedAnswer(target, style, inputKind)}</b>{" "}
              <span className="text-ink-3">
                {inputKind === "pinyin" ? `· 한글 ${expectedAnswer(target, style)}` : `· 병음 ${target.py.filter((p) => p !== "r").join(" ")}`}
              </span>
            </p>
          )}
          {feedback && (
            <p className={`text-sm ${feedback.kind === "error" ? "text-tone-1" : "text-tone-2"}`} role="status">
              {feedback.text}
            </p>
          )}
          <p className="text-xs text-ink-3">
            {pos + 1} / {order.length} 단어 · 맞게 치면 바로 다음 단어로 넘어가요
            {inputKind === "hangul" && (noTone || target.py.every((p) => tonesOf([p])[0] === 0)) && (
              <> · 성조 숫자 없이 끝나면 스페이스나 Enter로</>
            )}
          </p>
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl border border-tone-2/40 bg-tone-2/5 p-5">
          <p className="text-lg font-bold">문장 완성! 🎉</p>
          {feedback?.kind === "note" && <p className="text-sm text-tone-2">{feedback.text}</p>}
          <p className="text-sm text-ink-2">
            한 번에 맞힌 단어 <b className="text-ink">{firstTry.filter(Boolean).length}</b> / {order.length}
          </p>
          {toneless.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">
                성조 없이 넘어간 단어 <span className="font-normal text-ink-3">· 성조를 확인해 보세요 (눌러서 듣기)</span>
              </p>
              <ul className="flex flex-wrap gap-2">
                {toneless.map((i) => {
                  const t = tokens[i];
                  return (
                    <li key={i}>
                      <button
                        onClick={() => void say(i)}
                        className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-1.5"
                      >
                        <span className="hanzi text-xl" lang="zh-CN">
                          {t.s}
                        </span>
                        <Pron py={t.py!} tones={tonesOf(t.py!)} forceStage={2} size="sm" />
                        <span className="text-xs text-ink-2">{expectedAnswer(targets[i]!, style, inputKind)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-ink-3">성조 없이 연습한 문장은 목록의 최고 기록에는 넣지 않아요.</p>
            </div>
          )}
          {missed.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">
                다시 볼 단어{" "}
                {mode !== "follow" && <span className="font-normal text-ink-3">· 단어 목록에 있는 것은 복습에 넣었어요</span>}
              </p>
              <ul className="flex flex-wrap gap-2">
                {missed.map((i) => {
                  const t = tokens[i];
                  return (
                  <li key={i}>
                    <button
                      onClick={() => void say(i)}
                      className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-1.5"
                    >
                      <span className="hanzi text-xl" lang="zh-CN">
                        {t.s}
                      </span>
                      <Pron py={t.py!} tones={tonesOf(t.py!)} forceStage={2} size="sm" />
                      {t.ko && <span className="text-xs text-ink-2">{t.ko}</span>}
                    </button>
                  </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void playSentence()} className="rounded-full border border-line bg-card px-4 py-2 text-sm">
              ▶ 문장 듣기
            </button>
            <button onClick={reset} className="rounded-full border border-line bg-card px-4 py-2 text-sm">
              다시 하기
            </button>
            {mode !== "dictation" && (
              <button
                onClick={() => changeMode(MODES[MODES.findIndex((m) => m.id === mode) + 1].id)}
                className="rounded-full border border-line bg-card px-4 py-2 text-sm"
              >
                {MODES[MODES.findIndex((m) => m.id === mode) + 1].label}로 한 번 더
              </button>
            )}
            {nextId ? (
              <Link href={`/typing/${nextId}`} className="ml-auto rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">
                다음 문장 →
              </Link>
            ) : (
              <Link href="/typing" className="ml-auto rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">
                목록으로
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
