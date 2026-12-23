"use client";

import Link from "next/link";
import { useState } from "react";
import { chip, DeckPicker } from "@/components/DeckPicker";
import { QuizRunner } from "@/components/QuizRunner";
import { useSettings } from "@/components/settings";
import { DECK_LABEL, studyKeys } from "@/lib/decks";
import { useLite } from "@/lib/lite";
import { useProgress } from "@/lib/progress";
import { shuffle, type Question } from "@/lib/quiz";
import { buildQuestions } from "../study/StudySession";

const COUNTS = [10, 20, 30];
/** 글자는 3,000자나 되므로, 안 배운 것까지 낼 때는 자주 쓰는 글자에서만 */
const CHAR_POOL = 1000;

const MORE = [
  { href: "/guide/tricky", label: "헷갈리는 간체자", sample: "后发" },
  { href: "/guide/unfamiliar", label: "낯선 한자", sample: "你找" },
  { href: "/guide/sound", label: "소리를 적는 한자", sample: "吗咖" },
];

export function QuizPicker() {
  const data = useLite();
  const progress = useProgress();
  const { settings, update } = useSettings();
  const [count, setCount] = useState(10);
  const [scope, setScope] = useState<"learned" | "all">("learned");
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [result, setResult] = useState<{ correct: number; total: number } | null>(null);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  if (questions) {
    return (
      <QuizRunner
        questions={questions}
        onDone={(r) => {
          setQuestions(null);
          setResult(r);
        }}
      />
    );
  }

  const deck = settings.quizDeck;
  const all = studyKeys(data, deck);
  const learned = all.filter((k) => progress.items[k]);
  // 배운 것이 하나도 없으면 전체에서 낸다
  const useAll = scope === "all" || learned.length === 0;
  const pool = useAll ? (deck === "chars" ? all.slice(0, CHAR_POOL) : all) : learned;
  const n = Math.min(count, pool.length);

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-bold">퀴즈</h1>
      {result && (
        <p className="rounded-xl bg-tone-2/10 p-3 text-center text-lg" role="status">
          방금 퀴즈: <b>{result.correct}</b> / {result.total} 정답
        </p>
      )}
      <DeckPicker deck={deck} onPick={(d) => update({ quizDeck: d })} />
      <section className="space-y-3 rounded-2xl border border-line bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setScope("learned")} disabled={!learned.length} aria-pressed={!useAll} className={`${chip(!useAll)} disabled:opacity-40`}>
            배운 것 {learned.length}개
          </button>
          <button onClick={() => setScope("all")} aria-pressed={useAll} className={chip(useAll)}>
            {deck === "chars" ? `자주 쓰는 ${CHAR_POOL.toLocaleString()}자` : `전체 ${all.length.toLocaleString()}개`}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {COUNTS.map((c) => (
            <button key={c} onClick={() => setCount(c)} aria-pressed={count === c} className={chip(count === c)}>
              {c}문제
            </button>
          ))}
        </div>
      </section>
      <button
        onClick={() => {
          setResult(null);
          setQuestions(buildQuestions(data, shuffle(pool).slice(0, n), settings.hangulStyle, 1, { typing: settings.quizTyping }));
        }}
        disabled={!n}
        className="w-full rounded-xl bg-accent py-4 text-xl font-bold text-white disabled:opacity-40"
      >
        {DECK_LABEL[deck]} {n}문제 풀기
      </button>
      <section className="space-y-1.5">
        <h2 className="text-lg font-bold">글자 모음 퀴즈</h2>
        <ul className="grid grid-cols-3 gap-1.5">
          {MORE.map((m) => (
            <li key={m.href}>
              <Link href={m.href} className="block h-full rounded-xl border border-line bg-card px-2 py-2 text-center hover:border-ink">
                <span className="hanzi block text-3xl leading-tight" lang="zh-CN">{m.sample}</span>
                <span className="block break-keep leading-tight">{m.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
