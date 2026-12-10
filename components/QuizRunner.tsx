"use client";

import { useState } from "react";
import type { Question } from "@/lib/quiz";
import { recordAnswer, autoStage, useProgress } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { Pron } from "./Pron";
import { QuizInfo } from "./QuizInfo";
import { useSettings } from "./settings";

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
  const { settings } = useSettings();
  const progress = useProgress();
  const q = questions[i];

  if (!q) return null;
  const done = solved;
  const firstTryRight = solved && wrong.length === 0;
  const lastWrong = wrong[wrong.length - 1];
  // 틀린 보기가 무엇인지 보여 줄 키 (보기 id가 글자·단어일 때)
  const wrongKey = lastWrong ? `${q.key.slice(0, 2)}${lastWrong}` : null;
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
      speak(q.speakText, settings.speechRate);
    } else setWrong([...wrong, id]);
  };

  const reveal = () => {
    setSolved(true);
    setRevealed(true);
    speak(q.speakText, settings.speechRate);
  };

  const next = () => {
    if (i + 1 >= questions.length) onDone({ correct: correct, total: questions.length, wrongKeys });
    else {
      setWrong([]);
      setSolved(false);
      setRevealed(false);
      setI(i + 1);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center gap-3 text-sm text-ink-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent transition-all" style={{ width: `${((i + (done ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>
        {i + 1} / {questions.length}
      </div>

      <div className="rounded-2xl border border-line bg-card p-6 text-center">
        {q.promptSub && <p className="mb-2 text-sm text-ink-2">{q.promptSub}</p>}
        {q.promptKind === "hanzi" ? (
          <div className="hanzi text-7xl" lang="zh-CN">{q.prompt}</div>
        ) : (
          <div className="text-2xl font-semibold">{q.prompt}</div>
        )}
        {q.kind === "char-to-hun" && <p className="mt-2 text-sm text-ink-2">한국식 훈음은?</p>}
        {q.kind === "word-to-meaning" && <p className="mt-2 text-sm text-ink-2">뜻은?</p>}
        {(q.kind === "hun-to-char" || q.kind === "meaning-to-word") && <p className="mt-2 text-sm text-ink-2">알맞은 간체자는?</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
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
              className={`flex min-h-20 items-center justify-center rounded-xl border-2 border-line bg-card p-3 text-lg transition disabled:cursor-default ${state}`}
            >
              {c.py && c.tones ? (
                <Pron py={c.py} tones={c.tones} size="lg" forceStage={pronStage} />
              ) : c.hanzi ? (
                <span className="hanzi text-4xl" lang="zh-CN">{c.label}</span>
              ) : c.hanja ? (
                <span className="hanja text-4xl" lang="ko">{c.label}</span>
              ) : (
                <span>{c.label}</span>
              )}
            </button>
          );
        })}
      </div>

      {!done && lastWrong && (
        <div className="space-y-2 rounded-xl bg-tone-1/10 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold">아쉬워요. 다른 답을 골라 보세요.</p>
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
