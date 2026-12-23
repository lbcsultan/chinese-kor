"use client";

import { useState } from "react";
import { QuizRunner } from "@/components/QuizRunner";
import { useLite } from "@/lib/lite";
import { charQuestion, shuffle, type Question } from "@/lib/quiz";
import { useSettings } from "@/components/settings";

export interface TrickyInfo {
  note: string;
  hun: { t: string; hun: string; eum: string }[];
}

/** 헷갈리는 간체자 → 정자 고르기 퀴즈 */
export function TrickyQuiz({ keys, info }: { keys: string[]; info: Record<string, TrickyInfo> }) {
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
          explain={(q) => {
            const it = info[q.key.slice(2)];
            if (!it) return null;
            return (
              <div className="space-y-1 rounded-xl bg-card p-3 text-left text-sm">
                {it.hun.length > 1 && (
                  <p>
                    <span className="text-ink-2">합쳐진 정자: </span>
                    {it.hun.map((h) => (
                      <span key={h.t} className="mr-3 inline-block">
                        <span className="hanja text-xl" lang="ko">
                          {h.t}
                        </span>{" "}
                        {h.hun} {h.eum}
                      </span>
                    ))}
                  </p>
                )}
                {it.note && <p className="text-ink-2">💡 {it.note}</p>}
              </div>
            );
          }}
          onDone={(r) => {
            setQs(null);
            setResult(`${r.correct} / ${r.total} 정답`);
          }}
        />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => {
          const pool = data.chars;
          const picked = shuffle(keys).slice(0, 10);
          const list = picked
            .map((k) => data.charMap.get(k.slice(2)))
            .map((c) => (c ? charQuestion(c, pool, "char-to-hanja", settings.hangulStyle) : null))
            .filter((q): q is Question => !!q);
          setResult(null);
          setQs(list);
        }}
        className="rounded-xl bg-accent px-5 py-3 font-bold text-white"
      >
        정자 맞히기 퀴즈 10문제
      </button>
      {result && <span className="text-ink-2">지난 결과: {result}</span>}
    </div>
  );
}
