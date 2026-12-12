"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CharCard, WordCard } from "@/components/Cards";
import { QuizRunner } from "@/components/QuizRunner";
import { useSettings } from "@/components/settings";
import { useLite, type LiteData } from "@/lib/lite";
import { markSeen, useProgress, type ProgressData } from "@/lib/progress";
import { randomCharQuestion, randomWordQuestion, shuffle, type Question, type QuizOptions } from "@/lib/quiz";
import type { HangulStyle } from "@/lib/pinyin";

type Mode = "chars" | "words";
type Phase = "pick" | "cards" | "quiz" | "result";

function nextChars(data: LiteData, progress: ProgressData, n: number) {
  return data.chars.filter((c) => !progress.items[`c:${c.s}`]).slice(0, n);
}
function nextWords(data: LiteData, progress: ProgressData, n: number, level: number) {
  return data.words
    .filter((w) => w.lv === level && !w.ko.startsWith("(영)") && !progress.items[`w:${w.s}`])
    .sort((a, b) => a.fr - b.fr)
    .slice(0, n);
}

export function buildQuestions(data: LiteData, keys: string[], style: HangulStyle, perItem = 2, opts: QuizOptions = {}): Question[] {
  const qs: Question[] = [];
  for (const key of keys) {
    const [kind, id] = [key.slice(0, 1), key.slice(2)];
    const used: Question["kind"][] = [];
    for (let k = 0; k < perItem; k++) {
      let q: Question | null = null;
      if (kind === "c") {
        const c = data.charMap.get(id);
        if (c) q = randomCharQuestion(c, data.chars, style, used, opts);
      } else {
        const w = data.wordMap.get(id);
        if (w) q = randomWordQuestion(w, data.words, opts, used);
      }
      if (q && !qs.some((x) => x.key === q!.key && x.kind === q!.kind)) {
        qs.push(q);
        used.push(q.kind);
      }
    }
  }
  return shuffle(qs);
}

export function StudySession() {
  const data = useLite();
  const progress = useProgress();
  const { settings } = useSettings();
  const [mode, setMode] = useState<Mode>("chars");
  const [size, setSize] = useState(5);
  const [level, setLevel] = useState(1);
  const [phase, setPhase] = useState<Phase>("pick");
  const [keys, setKeys] = useState<string[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<{ correct: number; total: number; wrongKeys: string[] } | null>(null);

  const learnedChars = useMemo(() => Object.keys(progress.items).filter((k) => k.startsWith("c:")).length, [progress]);
  const learnedWords = useMemo(() => Object.keys(progress.items).filter((k) => k.startsWith("w:")).length, [progress]);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  const start = () => {
    const items =
      mode === "chars"
        ? nextChars(data, progress, size).map((c) => `c:${c.s}`)
        : nextWords(data, progress, size, level).map((w) => `w:${w.s}`);
    if (!items.length) return;
    setKeys(items);
    setCardIdx(0);
    setPhase("cards");
  };

  const toQuiz = () => {
    markSeen(keys);
    setQuestions(buildQuestions(data, keys, settings.hangulStyle, 2, { typing: settings.quizTyping }));
    setPhase("quiz");
  };

  if (phase === "pick") {
    const preview = mode === "chars" ? nextChars(data, progress, size).map((c) => c.s) : nextWords(data, progress, size, level).map((w) => w.s);
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="text-2xl font-bold">새로 배우기</h1>
        <div className="grid grid-cols-2 gap-3">
          {(["chars", "words"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-2xl border-2 p-4 text-left ${mode === m ? "border-ink bg-card" : "border-line"}`}
            >
              <p className="font-bold">{m === "chars" ? "글자" : "단어"}</p>
              <p className="text-sm text-ink-2">
                {m === "chars" ? `자주 쓰는 순서대로 · ${learnedChars}/3000자 시작함` : `HSK 급수별 빈도순 · ${learnedWords}개 시작함`}
              </p>
            </button>
          ))}
        </div>
        {mode === "words" && (
          <div className="flex gap-2">
            {[1, 2, 3].map((l) => (
              <button key={l} onClick={() => setLevel(l)} className={`rounded-full px-3 py-1.5 text-sm ${level === l ? "bg-ink text-paper" : "border border-line"}`}>
                HSK {l}급
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3 text-sm">
          한 번에
          {[5, 10].map((n) => (
            <button key={n} onClick={() => setSize(n)} className={`rounded-full px-3 py-1.5 ${size === n ? "bg-ink text-paper" : "border border-line"}`}>
              {n}개
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-line bg-card p-5">
          <p className="mb-2 text-sm text-ink-2">이번에 배울 {mode === "chars" ? "글자" : "단어"}</p>
          <p className="hanzi text-4xl tracking-widest" lang="zh-CN">{preview.join(mode === "chars" ? "" : " ")}</p>
        </div>
        <button onClick={start} disabled={!preview.length} className="w-full rounded-xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40">
          시작하기
        </button>
        <p className="text-center text-sm text-ink-3">
          카드로 익힌 뒤 바로 퀴즈를 풀어요. 맞힌 것은 며칠 뒤 <Link href="/review" className="underline">복습</Link>에 다시 나와요.
        </p>
      </div>
    );
  }

  if (phase === "cards") {
    const key = keys[cardIdx];
    const id = key.slice(2);
    const c = data.charMap.get(id);
    const w = data.wordMap.get(id);
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center justify-between text-sm text-ink-3">
          <span>카드 {cardIdx + 1} / {keys.length}</span>
          <button onClick={toQuiz} className="underline">바로 퀴즈</button>
        </div>
        {key.startsWith("c:") && c ? <CharCard c={c} data={data} /> : w ? <WordCard w={w} data={data} /> : null}
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => setCardIdx(Math.max(0, cardIdx - 1))} disabled={cardIdx === 0} className="rounded-xl border border-line py-3 disabled:opacity-30">
            이전
          </button>
          {cardIdx + 1 < keys.length ? (
            <button onClick={() => setCardIdx(cardIdx + 1)} className="rounded-xl bg-ink py-3 text-paper">다음</button>
          ) : (
            <button onClick={toQuiz} className="rounded-xl bg-accent py-3 font-bold text-white">퀴즈 풀기</button>
          )}
        </div>
      </div>
    );
  }

  if (phase === "quiz") {
    return (
      <QuizRunner
        questions={questions}
        onDone={(r) => {
          setResult(r);
          setPhase("result");
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 text-center">
      <h1 className="text-2xl font-bold">수고했어요!</h1>
      <p className="text-5xl font-bold">
        {result?.correct} <span className="text-2xl text-ink-3">/ {result?.total}</span>
      </p>
      <p className="hanzi text-4xl tracking-widest" lang="zh-CN">{keys.map((k) => k.slice(2)).join(" ")}</p>
      {result && result.wrongKeys.length > 0 && <p className="text-sm text-ink-2">틀린 {new Set(result.wrongKeys).size}개는 오늘 복습에 다시 나와요.</p>}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => setPhase("pick")} className="rounded-xl bg-accent py-3 font-bold text-white">다음 묶음 배우기</button>
        <Link href="/review" className="rounded-xl border border-line py-3">복습하기</Link>
      </div>
    </div>
  );
}
