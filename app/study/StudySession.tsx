"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CharCard, WordCard } from "@/components/Cards";
import { QuizRunner } from "@/components/QuizRunner";
import { useSettings } from "@/components/settings";
import { useLite, type LiteData } from "@/lib/lite";
import { DECK_LABEL, studyKeys, type Deck } from "@/lib/decks";
import { markSeen, useProgress } from "@/lib/progress";
import { randomCharQuestion, randomWordQuestion, shuffle, type Question, type QuizOptions } from "@/lib/quiz";
import type { HangulStyle } from "@/lib/pinyin";

type Phase = "pick" | "cards" | "quiz" | "result";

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

const DECKS: Deck[] = ["chars", "1", "2", "3", "long", "place"];
const SIZES = [5, 10, 20];
const chip = (on: boolean) => `rounded-full px-3.5 py-1.5 ${on ? "bg-ink text-paper" : "border border-line bg-card"}`;
/** 글자·단어를 나란히 보여 줄 때, 길이에 맞는 글씨 크기 */
const previewSize = (ids: string[]) => {
  const longest = Math.max(1, ...ids.map((x) => [...x].length));
  return longest === 1 ? "text-5xl" : longest <= 3 ? "text-4xl" : "text-2xl";
};

export function StudySession() {
  const data = useLite();
  const progress = useProgress();
  const { settings, update } = useSettings();
  const [phase, setPhase] = useState<Phase>("pick");
  const [keys, setKeys] = useState<string[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<{ correct: number; total: number; wrongKeys: string[] } | null>(null);

  const deck = settings.studyDeck;
  const size = settings.studySize;
  const all = useMemo(() => (data ? studyKeys(data, deck) : []), [data, deck]);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  const learned = all.filter((k) => progress.items[k]).length;
  const firstNew = all.findIndex((k) => !progress.items[k]);
  const batches = Math.max(1, Math.ceil(all.length / size));
  // 저장된 위치가 없으면 아직 안 배운 첫 항목부터. 개수(5·10·20)를 바꿔도 같은 자리를 가리킨다
  const pos = Math.min(settings.studyPos[deck] ?? Math.max(0, firstNew), Math.max(0, all.length - 1));
  const batch = Math.floor(pos / size);
  const newBatch = firstNew < 0 ? -1 : Math.floor(firstNew / size);
  const current = all.slice(batch * size, (batch + 1) * size);

  const goto = (b: number) => update({ studyPos: { ...settings.studyPos, [deck]: Math.max(0, Math.min(batches - 1, b)) * size } });

  const start = () => {
    if (!current.length) return;
    goto(batch); // 저장된 위치가 없었을 때, 배운 것으로 표시되면서 자리가 밀리지 않도록
    setKeys(current);
    setCardIdx(0);
    setPhase("cards");
  };

  const toQuiz = () => {
    markSeen(keys);
    setQuestions(buildQuestions(data, keys, settings.hangulStyle, 2, { typing: settings.quizTyping }));
    setPhase("quiz");
  };

  if (phase === "pick") {
    const ids = current.map((k) => k.slice(2));
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <h1 className="text-2xl font-bold">오늘 학습</h1>
        <div className="flex flex-wrap gap-1.5">
          {DECKS.map((d) => (
            <button key={d} onClick={() => update({ studyDeck: d })} aria-pressed={deck === d} className={chip(deck === d)}>
              {DECK_LABEL[d]}
            </button>
          ))}
        </div>

        <section className="space-y-3 rounded-2xl border border-line bg-card p-3 sm:p-4">
          <div className="flex items-center gap-1.5">
            <button onClick={() => goto(batch - 1)} disabled={batch === 0} aria-label="이전 뭉치" className="rounded-xl border border-line px-4 py-2 text-xl disabled:opacity-30">
              ←
            </button>
            {/* key: 슬라이드바 등으로 위치가 바뀌면 칸의 숫자도 새로 */}
            <BatchInput key={`${deck}-${size}-${batch}`} batch={batch + 1} max={batches} onGo={(n) => goto(n - 1)} />
            <button onClick={() => goto(batch + 1)} disabled={batch + 1 >= batches} aria-label="다음 뭉치" className="rounded-xl border border-line px-4 py-2 text-xl disabled:opacity-30">
              →
            </button>
          </div>

          <div>
            <LearnedBar keys={all} isLearned={(k) => !!progress.items[k]} />
            <input
              type="range"
              min={1}
              max={batches}
              value={batch + 1}
              onChange={(e) => goto(Number(e.target.value) - 1)}
              aria-label="진도 고르기"
              aria-valuetext={`${batch + 1}번 뭉치`}
              className="block h-9 w-full accent-accent"
            />
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-ink-2">
              <span>
                {batch * size + 1}~{Math.min(all.length, (batch + 1) * size)}번째 · {all.length}개 중 {learned}개 배움
              </span>
              {newBatch >= 0 && newBatch !== batch && (
                <button onClick={() => goto(newBatch)} className="font-semibold text-accent underline">
                  안 배운 곳으로 ({newBatch + 1}번)
                </button>
              )}
            </div>
          </div>

          <ul className="flex flex-wrap gap-1.5" lang="zh-CN">
            {ids.map((id, i) => (
              <li
                key={id}
                className={`hanzi rounded-xl border-2 px-2.5 py-1 leading-tight ${previewSize(ids)} ${progress.items[current[i]] ? "border-tone-2/50" : "border-line"}`}
                title={progress.items[current[i]] ? "배운 것" : undefined}
              >
                {id}
              </li>
            ))}
          </ul>
        </section>

        <div className="flex items-center gap-1.5">
          <span className="mr-1">한 뭉치에</span>
          {SIZES.map((n) => (
            <button
              key={n}
              onClick={() => update({ studySize: n, studyPos: { ...settings.studyPos, [deck]: pos } })}
              aria-pressed={size === n}
              className={chip(size === n)}
            >
              {n}개
            </button>
          ))}
        </div>
        <button onClick={start} disabled={!current.length} className="w-full rounded-xl bg-accent py-4 text-xl font-bold text-white disabled:opacity-40">
          {batch + 1}번 뭉치 시작하기
        </button>
        <p className="text-center text-sm text-ink-2">
          카드로 익힌 뒤 퀴즈를 풀어요. 배운 것은 <Link href="/review" className="underline">복습</Link>에 다시 나와요.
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
      <div className="mx-auto max-w-2xl space-y-2">
        <div className="flex items-center justify-between text-ink-2">
          <button onClick={() => setPhase("pick")} className="underline">← 진도 고르기</button>
          <span>{cardIdx + 1} / {keys.length}</span>
          <button onClick={toQuiz} className="underline">바로 퀴즈</button>
        </div>
        {key.startsWith("c:") && c ? <CharCard c={c} data={data} /> : w ? <WordCard w={w} data={data} /> : null}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setCardIdx(Math.max(0, cardIdx - 1))} disabled={cardIdx === 0} className="rounded-xl border border-line bg-card py-3 text-lg disabled:opacity-30">
            이전
          </button>
          {cardIdx + 1 < keys.length ? (
            <button onClick={() => setCardIdx(cardIdx + 1)} className="rounded-xl bg-ink py-3 text-lg text-paper">다음</button>
          ) : (
            <button onClick={toQuiz} className="rounded-xl bg-accent py-3 text-lg font-bold text-white">퀴즈 풀기</button>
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
          goto(batch + 1); // 다음에는 이어서
        }}
      />
    );
  }

  const last = keys[keys.length - 1] === all[all.length - 1];
  const doneIds = keys.map((k) => k.slice(2));
  return (
    <div className="mx-auto max-w-xl space-y-4 text-center">
      <h1 className="text-2xl font-bold">수고했어요!</h1>
      <p className="text-5xl font-bold">
        {result?.correct} <span className="text-2xl text-ink-3">/ {result?.total}</span>
      </p>
      <p className={`hanzi flex flex-wrap justify-center gap-x-4 gap-y-1 ${previewSize(doneIds)}`} lang="zh-CN">
        {doneIds.map((id) => <span key={id}>{id}</span>)}
      </p>
      {result && result.wrongKeys.length > 0 && <p className="text-ink-2">틀린 {new Set(result.wrongKeys).size}개는 오늘 복습에 다시 나와요.</p>}
      {!last && (
        <button onClick={start} className="w-full rounded-xl bg-accent py-4 text-xl font-bold text-white">
          {batch + 1}번 뭉치 이어서 배우기
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setPhase("pick")} className="rounded-xl border border-line bg-card py-3">진도 고르기</button>
        <Link href="/review" className="rounded-xl border border-line bg-card py-3">복습하기</Link>
      </div>
    </div>
  );
}

/** 뭉치 번호를 직접 쳐서 이동 */
function BatchInput({ batch, max, onGo }: { batch: number; max: number; onGo: (n: number) => void }) {
  const [v, setV] = useState(String(batch));
  const go = () => {
    const n = Math.round(Number(v));
    if (Number.isFinite(n) && n >= 1) onGo(Math.min(max, n));
    else setV(String(batch));
  };
  return (
    <form
      className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-xl"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={go}
        inputMode="numeric"
        aria-label={`뭉치 번호 (1~${max})`}
        className="w-20 rounded-xl border border-line bg-paper px-1 py-1.5 text-center text-2xl font-bold"
      />
      <span className="whitespace-nowrap">
        번 뭉치 <span className="text-base text-ink-2">/ {max}</span>
      </span>
    </form>
  );
}

/** 어디를 배웠는지 한눈에: 전체를 60칸으로 나눠 배운 만큼 진하게 */
function LearnedBar({ keys, isLearned }: { keys: string[]; isLearned: (k: string) => boolean }) {
  const n = Math.min(60, keys.length);
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-line" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const part = keys.slice(Math.floor((i * keys.length) / n), Math.floor(((i + 1) * keys.length) / n));
        const ratio = part.filter(isLearned).length / Math.max(1, part.length);
        return <span key={i} className="flex-1 bg-tone-2" style={{ opacity: ratio ? 0.3 + 0.7 * ratio : 0 }} />;
      })}
    </div>
  );
}
