"use client";

import { useState } from "react";
import { QuizRunner } from "@/components/QuizRunner";
import { useSettings } from "@/components/settings";
import { useLite } from "@/lib/lite";
import { charQuestion, shuffle, wordQuestion, type Question } from "@/lib/quiz";

/**
 * 글자 모음 퀴즈 10문제.
 * 한국 훈음이 낯선 글자가 많아서, 그 글자 하나의 중국어 뜻 고르기를 먼저 내고
 * 뜻이 없으면 발음 고르기로 낸다.
 */
export function CharSetQuiz({ chars, label = "퀴즈 10문제" }: { chars: string[]; label?: string }) {
  const data = useLite();
  const { settings } = useSettings();
  const [qs, setQs] = useState<Question[] | null>(null);
  const [result, setResult] = useState<string | null>(null);

  if (!data) return null;
  if (qs) {
    return (
      <div className="rounded-2xl border border-line bg-paper p-4">
        <QuizRunner
          questions={qs}
          onDone={(r) => {
            setQs(null);
            setResult(`${r.correct} / ${r.total} 정답`);
          }}
        />
      </div>
    );
  }

  const start = () => {
    const list: Question[] = [];
    for (const s of shuffle(chars.filter((x) => data.charMap.has(x) || data.wordMap.has(x)))) {
      if (list.length >= 10) break;
      const w = data.wordMap.get(s);
      const c = data.charMap.get(s);
      const useMeaning = w && w.ko && !w.ko.startsWith("(영)") && Math.random() < 0.7;
      const q =
        (useMeaning ? wordQuestion(w, data.words, "word-to-meaning") : null) ??
        (c ? charQuestion(c, data.chars, "char-to-pron", settings.hangulStyle) : null);
      if (q) list.push(q);
    }
    setResult(null);
    setQs(list);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button onClick={start} className="rounded-xl bg-accent px-5 py-3 font-bold text-white">
        {label}
      </button>
      {result && <span className="text-ink-2">지난 결과: {result}</span>}
    </div>
  );
}
