"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { QuizRunner } from "@/components/QuizRunner";
import { useSettings } from "@/components/settings";
import { useLite } from "@/lib/lite";
import { isDue, useNow, useProgress } from "@/lib/progress";
import type { Question } from "@/lib/quiz";
import { buildQuestions } from "../study/StudySession";

export default function ReviewPage() {
  const data = useLite();
  const progress = useProgress();
  const { settings } = useSettings();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [result, setResult] = useState<{ correct: number; total: number } | null>(null);
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const now = useNow();

  const due = useMemo(() => {
    return Object.entries(progress.items)
      .filter(([, p]) => (mistakesOnly ? p.wrong > 0 && p.reps < 2 : isDue(p, now)))
      .sort((a, b) => a[1].due - b[1].due)
      .map(([k]) => k);
  }, [progress, mistakesOnly, now]);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  if (questions && !result) {
    return <QuizRunner questions={questions} onDone={(r) => setResult(r)} />;
  }

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="text-2xl font-bold">복습</h1>
      {result && (
        <div className="rounded-2xl bg-tone-2/10 p-4 text-center">
          방금 복습: <b>{result.correct}</b> / {result.total} 정답
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={() => setMistakesOnly(false)} className={`rounded-full px-3 py-1.5 text-sm ${!mistakesOnly ? "bg-ink text-paper" : "border border-line"}`}>
          오늘 복습할 것
        </button>
        <button onClick={() => setMistakesOnly(true)} className={`rounded-full px-3 py-1.5 text-sm ${mistakesOnly ? "bg-ink text-paper" : "border border-line"}`}>
          오답 노트
        </button>
      </div>
      <div className="rounded-2xl border border-line bg-card px-4 py-3">
        <p className="text-sm text-ink-2">{mistakesOnly ? "최근에 틀린 것" : "지금 복습할 때가 된 것"}</p>
        <p className="text-4xl font-bold">{due.length}개</p>
        <p className="hanzi mt-2 line-clamp-3 text-3xl tracking-wider" lang="zh-CN">
          {due.slice(0, 60).map((k) => k.slice(2)).join(" ")}
        </p>
      </div>
      {due.length ? (
        <button
          onClick={() => {
            setResult(null);
            setQuestions(buildQuestions(data, due.slice(0, 20), settings.hangulStyle, 1, { typing: settings.quizTyping }));
          }}
          className="w-full rounded-xl bg-accent py-4 text-lg font-bold text-white"
        >
          {Math.min(20, due.length)}문제 풀기
        </button>
      ) : (
        <p className="text-center text-ink-2">
          지금은 복습할 것이 없어요. <Link href="/study" className="underline">새로 배우기</Link>로 가 볼까요?
        </p>
      )}
    </div>
  );
}
