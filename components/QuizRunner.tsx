"use client";

import { useRef, useState } from "react";
import type { Question } from "@/lib/quiz";
import { expectedAnswer, gradeTyping, syllableLabel, type GradeResult } from "@/lib/typing";
import { recordAnswer, autoStage, useProgress } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { Pron } from "./Pron";
import { QuizInfo } from "./QuizInfo";
import { useSettings } from "./settings";
import { SpeakButton } from "./ui";

interface Props {
  questions: Question[];
  onDone: (result: { correct: number; total: number; wrongKeys: string[] }) => void;
  /** 정답 설명 아래에 덧붙일 정보 (예: 헷갈리는 간체자의 설명) */
  explain?: (q: Question) => React.ReactNode;
}

export function QuizRunner({ questions, onDone, explain }: Props) {
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]); // 이번 문제에서 틀리게 고른 보기
  const [solved, setSolved] = useState(false); // 정답을 골랐거나 정답 보기를 누름
  const [revealed, setRevealed] = useState(false); // 정답 보기를 누름
  const [correct, setCorrect] = useState(0);
  const [wrongKeys, setWrongKeys] = useState<string[]>([]);
  const [typed, setTyped] = useState(""); // 직접 입력 문제의 입력
  const [grade, setGrade] = useState<GradeResult | null>(null); // 직접 입력 문제의 마지막 채점
  const [hint, setHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { settings, update } = useSettings();
  const progress = useProgress();
  const q = questions[i];

  if (!q) return null;
  const done = solved;
  const firstTryRight = solved && wrong.length === 0;
  const lastWrong = wrong[wrong.length - 1];
  // 틀린 보기가 무엇인지 보여 줄 키 (보기 id가 글자·단어일 때)
  const wrongKey = lastWrong && !q.typing ? `${q.key.slice(0, 2)}${lastWrong}` : null;
  // 발음 보기: 한글 단계에서는 한글만, 익숙해지면 병음만 (눌러 보기 단계는 퀴즈에서 병음만)
  const st = settings.stage === "auto" ? autoStage(progress.items[q.key]) : settings.stage;
  const pronStage = st >= 3 ? 4 : st;

  // 진도 기록·점수는 처음 고른 답으로만. 틀리면 다른 보기를 다시 고를 수 있음
  const pick = (id: string) => {
    if (done || wrong.includes(id)) return;
    const ok = id === q.answer;
    if (wrong.length === 0) {
      recordAnswer(q.key, ok);
      if (ok) setCorrect((c) => c + 1);
      else setWrongKeys((w) => [...w, q.key]);
    }
    if (ok) {
      setSolved(true);
      void speak(q.speakText);
    } else setWrong([...wrong, id]);
  };

  // 직접 입력: 처음 낸 답으로만 진도 기록. 성조를 하나도 안 쳤으면 기회를 쓰지 않고 다시 치게 함
  const submit = () => {
    if (done || !q.typing) return;
    const r = gradeTyping(typed, q.typing, settings.hangulStyle);
    if (r.kind === "empty") return;
    if (r.kind === "no-tone") {
      setHint(`성조 숫자도 쳐 주세요. 경성은 5예요 (예: ${settings.typingInput === "pinyin" ? "xue2" : "쉐2"})`);
      return;
    }
    setHint(null);
    setGrade(r);
    if (wrong.length === 0) {
      recordAnswer(q.key, r.correct);
      if (r.correct) setCorrect((c) => c + 1);
      else setWrongKeys((w) => [...w, q.key]);
    }
    if (r.correct) {
      setSolved(true);
      void speak(q.speakText);
    } else {
      setWrong([...wrong, typed]);
      inputRef.current?.select();
    }
  };

  const addTone = (d: number) => {
    setTyped((v) => v + String(d));
    inputRef.current?.focus();
  };

  const reveal = () => {
    setSolved(true);
    setRevealed(true);
    void speak(q.speakText);
  };

  const next = () => {
    if (i + 1 >= questions.length) onDone({ correct: correct, total: questions.length, wrongKeys });
    else {
      setWrong([]);
      setSolved(false);
      setRevealed(false);
      setTyped("");
      setGrade(null);
      setHint(null);
      setI(i + 1);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <div className="flex items-center gap-3 text-sm text-ink-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent transition-all" style={{ width: `${((i + (done ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>
        {i + 1} / {questions.length}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4 text-center">
        {q.promptSub && <p className="mb-2 text-sm text-ink-2">{q.promptSub}</p>}
        {q.promptKind === "hanzi" ? (
          <div className={`hanzi leading-tight ${[...q.prompt].length <= 3 ? "text-8xl" : [...q.prompt].length <= 5 ? "text-6xl" : "text-4xl"}`} lang="zh-CN">{q.prompt}</div>
        ) : q.promptKind === "pron" && q.promptPy && q.promptTones ? (
          <div className="flex flex-col items-center gap-3">
            <Pron py={q.promptPy} tones={q.promptTones} size="xl" forceStage={pronStage === 1 ? 1 : pronStage === 2 ? 2 : 4} />
            <SpeakButton text={q.speakText} label="듣기" />
          </div>
        ) : (
          <div className="break-keep text-3xl font-semibold">{q.prompt}</div>
        )}
        {q.kind === "char-to-hun" && <p className="mt-2 text-sm text-ink-2">한국식 훈음은?</p>}
        {q.kind === "word-to-meaning" && <p className="mt-2 text-sm text-ink-2">뜻은?</p>}
        {(q.kind === "hun-to-char" || q.kind === "meaning-to-word") && <p className="mt-2 text-sm text-ink-2">알맞은 간체자는?</p>}
      </div>

      {q.typing && (
        <TypingAnswer
          key={i}
          value={typed}
          onChange={(v) => {
            setTyped(v);
            setHint(null);
          }}
          onSubmit={submit}
          addTone={addTone}
          done={done}
          inputRef={inputRef}
          inputKind={settings.typingInput}
          setInputKind={(k) => update({ typingInput: k })}
          error={!done && !!lastWrong}
        />
      )}
      {hint && <p className="text-sm text-tone-1" role="status">{hint}</p>}

      {!q.typing && (
      <div className="grid grid-cols-2 gap-2">
        {q.choices.map((c) => {
          const isWrong = wrong.includes(c.id);
          const state = isWrong
            ? "border-tone-1 bg-tone-1/10 opacity-60"
            : done
              ? c.id === q.answer
                ? "border-tone-2 bg-tone-2/10"
                : "opacity-50"
              : "hover:border-ink-3 active:scale-[0.98]";
          return (
            <button
              key={c.id}
              onClick={() => pick(c.id)}
              disabled={isWrong || done}
              aria-label={isWrong ? `${c.label} (오답)` : undefined}
              className={`flex min-h-20 items-center justify-center rounded-xl border-2 border-line bg-card p-2 text-xl transition disabled:cursor-default ${state}`}
            >
              {c.py && c.tones ? (
                <Pron py={c.py} tones={c.tones} size="lg" forceStage={pronStage} />
              ) : c.hanzi ? (
                <span className={`hanzi ${[...c.label].length <= 3 ? "text-5xl" : [...c.label].length <= 5 ? "text-3xl" : "text-2xl"}`} lang="zh-CN">{c.label}</span>
              ) : c.hanja ? (
                <span className="hanja text-5xl" lang="ko">{c.label}</span>
              ) : (
                <span className="break-keep">{c.label}</span>
              )}
            </button>
          );
        })}
      </div>
      )}

      {!done && lastWrong && (
        <div className="space-y-2 rounded-xl bg-tone-1/10 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold">{q.typing ? typingMiss(grade, settings.typingInput) : "아쉬워요. 다른 답을 골라 보세요."}</p>
            <button onClick={reveal} className="shrink-0 text-sm text-ink-2 underline">
              정답 보기
            </button>
          </div>
          {wrongKey && wrongKey !== q.key && (
            <>
              <p className="text-sm text-ink-2">방금 고른 보기는 이 {q.key.startsWith("w:") ? "단어" : "글자"}예요:</p>
              <QuizInfo itemKey={wrongKey} compact />
            </>
          )}
        </div>
      )}

      {done && (
        <div className={`space-y-2 rounded-xl p-4 ${firstTryRight ? "bg-tone-2/10" : "bg-tone-1/10"}`}>
          <p className="font-bold">
            {firstTryRight ? "정답이에요!" : revealed ? "정답은 이거예요. 복습에 다시 나와요." : "맞았어요! 처음엔 틀려서 복습에 다시 나와요."}
          </p>
          {q.typing && (
            <p className="text-sm text-ink-2">
              정답 <b className="text-ink">{expectedAnswer(q.typing, settings.hangulStyle, settings.typingInput)}</b>
              {grade?.kind === "sandhi" && " · 실제로 읽는 성조(변조)로 쳤어요. 사전에는 원래 성조로 적어요."}
              {grade?.kind === "citation" && " · 글자 본래 성조로 쳤어요. 이 단어에서는 경성으로 읽어요."}
            </p>
          )}
          <QuizInfo itemKey={q.key} />
          {explain?.(q)}
          <button onClick={next} autoFocus className="mt-1 w-full rounded-xl bg-ink py-3 text-paper">
            {i + 1 >= questions.length ? "결과 보기" : "다음 문제"}
          </button>
        </div>
      )}
    </div>
  );
}

/** 직접 입력 문제에서 틀렸을 때 안내 */
function typingMiss(g: GradeResult | null, input: "hangul" | "pinyin"): string {
  if (!g) return "아쉬워요. 다시 쳐 보세요.";
  if (g.kind === "tone") {
    const bad = g.syllables.filter((s) => s.verdict === "wrong-tone").map((s) => syllableLabel(s, input));
    return bad.length && g.syllables.length > 1
      ? `발음은 맞았어요. ${bad.join(", ")}의 성조가 달라요.`
      : "발음은 맞았어요. 성조가 달라요.";
  }
  return "발음이 달라요. 다시 쳐 보세요.";
}

function TypingAnswer({
  value, onChange, onSubmit, addTone, done, inputRef, inputKind, setInputKind, error,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  addTone: (d: number) => void;
  done: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  inputKind: "hangul" | "pinyin";
  setInputKind: (k: "hangul" | "pinyin") => void;
  error: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border border-line bg-card p-1 text-sm" role="group" aria-label="입력 방식">
          {(
            [
              ["hangul", "한글 입력"],
              ["pinyin", "병음 입력"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setInputKind(k);
                inputRef.current?.focus();
              }}
              aria-pressed={inputKind === k}
              className={`rounded-full px-3 py-1 ${inputKind === k ? "bg-ink text-paper" : "text-ink-2"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((d) => (
            <button
              key={d}
              type="button"
              disabled={done}
              onClick={() => addTone(d)}
              aria-label={d === 5 ? "경성 (5)" : `${d}성`}
              className={`tone-${d === 5 ? 0 : d} h-11 min-w-10 rounded-xl border-2 border-current px-2 font-bold active:scale-95 disabled:opacity-40`}
            >
              {d === 5 ? "경" : d}
            </button>
          ))}
        </div>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <input
          ref={inputRef}
          autoFocus
          value={value}
          disabled={done}
          onChange={(e) => onChange(e.target.value)}
          aria-label="발음 입력"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={inputKind === "pinyin" ? "병음+성조 숫자 (예: xue2, xué도 돼요)" : "한글+성조 숫자 (예: 쉐2)"}
          className={`min-w-0 flex-1 rounded-xl border-2 bg-card px-4 py-3 text-lg outline-none ${error ? "border-tone-1/60" : "border-line focus:border-ink-3"}`}
        />
        <button type="submit" disabled={done} className="rounded-xl bg-ink px-5 text-paper disabled:opacity-40">
          확인
        </button>
      </form>
    </div>
  );
}
