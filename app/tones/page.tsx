"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Pron, syllableViews, TONE_MARK, TONE_NAME } from "@/components/Pron";
import { useSettings } from "@/components/settings";
import { loadLite, useLite, type LiteData } from "@/lib/lite";
import type { Tone } from "@/lib/pinyin";
import { ToneCompare, ToneContour } from "@/components/ToneContour";
import { hasRecording, speak, speakSyllables } from "@/lib/speech";

type Level = "char" | "word2";

interface Item {
  s: string;
  py: string[];
  tones: Tone[];
  ko: string;
  /** 정자 (간체와 다를 때) */
  t?: string;
}

function pickItem(data: LiteData, level: Level): Item {
  if (level === "char") {
    const pool = data.chars.filter((c) => c.rank <= 500 && c.tone !== 0);
    const c = pool[Math.floor(Math.random() * pool.length)];
    return { s: c.s, py: [c.py], tones: [c.tone], ko: [c.hun, c.eum].filter(Boolean).join(" "), t: c.t && c.t !== c.s ? c.t : undefined };
  }
  const all = data.words.filter((w) => w.lv <= 2 && w.py.length === 2 && !w.py.includes("r") && !w.ko.startsWith("(영)"));
  // 사람 녹음이 있는 단어를 우선 (합성 음성은 성조가 덜 또렷함)
  const recorded = all.filter((w) => hasRecording(w.s));
  const pool = recorded.length > 50 ? recorded : all;
  const w = pool[Math.floor(Math.random() * pool.length)];
  return { s: w.s, py: w.py, tones: w.spoken, ko: w.ko, t: w.t && w.t !== w.s ? w.t : undefined };
}

export default function TonesPage() {
  const data = useLite();
  const { settings } = useSettings();
  const [level, setLevel] = useState<Level>("char");
  const [item, setItem] = useState<Item | null>(null);
  const [answer, setAnswer] = useState<Tone[]>([]);
  const [tries, setTries] = useState(0); // 이 문제에서 틀린 횟수 (점수는 첫 답으로만)
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [showHangul, setShowHangul] = useState(true);

  const next = useCallback(
    (lv: Level = level) => {
      if (!data) return;
      const it = pickItem(data, lv);
      setItem(it);
      setAnswer([]);
      setTries(0);
      setRevealed(false);
      setTimeout(() => speak(it.s, settings.speechRate), 150);
    },
    [data, level, settings.speechRate],
  );

  useEffect(() => {
    let alive = true;
    loadLite().then((d) => {
      if (alive) setItem((cur) => cur ?? pickItem(d, "char"));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!data || !item) return <p className="text-ink-3">불러오는 중…</p>;

  const filled = answer.length === item.tones.length;
  const allRight = filled && answer.every((t, i) => t === item.tones[i]);
  // 틀리면 정답을 바로 보여 주지 않고 다시 고르게 함. 맞히거나 정답 보기를 누르면 끝
  const done = allRight || revealed;
  const wrongNow = filled && !allRight && !revealed;
  const views = syllableViews(item.py, item.tones, settings.hangulStyle);

  const choose = (t: Tone) => {
    if (filled) return;
    const a = [...answer, t];
    setAnswer(a);
    if (a.length === item.tones.length) {
      const ok = a.every((x, i) => x === item.tones[i]);
      if (tries === 0) setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
      if (!ok) setTries(tries + 1);
    }
  };

  const retry = () => {
    setAnswer([]);
    speak(item.s, settings.speechRate);
  };

  const tonesToOffer: Tone[] = level === "word2" && answer.length === 1 ? [1, 2, 3, 4, 0] : [1, 2, 3, 4];

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">성조 훈련</h1>
        <span className="text-sm text-ink-2">
          {score.right} / {score.total}
        </span>
      </div>
      <p className="text-sm text-ink-2">
        소리를 듣고 성조 색을 골라 보세요. 처음이라면 <Link href="/guide/tones" className="underline">성조 가이드</Link>를 먼저 읽어 보세요.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["char", "word2"] as const).map((l) => (
          <button
            key={l}
            onClick={() => { setLevel(l); next(l); }}
            className={`rounded-full px-3 py-1.5 text-sm ${level === l ? "bg-ink text-paper" : "border border-line"}`}
          >
            {l === "char" ? "한 글자" : "두 글자 단어"}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={showHangul} onChange={(e) => setShowHangul(e.target.checked)} />
          한글 발음 힌트
        </label>
      </div>

      <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-card p-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => speak(item.s, settings.speechRate)}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-white active:scale-95"
            aria-label="다시 듣기"
          >
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M19 5a10 10 0 0 1 0 14" /></svg>
          </button>
          <button
            onClick={() => speak(item.s, settings.speechRate * 0.65)}
            className="rounded-full border border-line px-3 py-2 text-sm text-ink-2 hover:border-ink-3 active:scale-95"
          >
            천천히
          </button>
          {item.py.length > 1 && (
            <button
              onClick={() => void speakSyllables(item.py, item.tones, settings.speechRate)}
              className="rounded-full border border-line px-3 py-2 text-sm text-ink-2 hover:border-ink-3 active:scale-95"
            >
              또박또박
            </button>
          )}
        </div>
        <div className="flex gap-4 text-4xl font-bold">
          {views.map((v, i) => {
            const picked = answer[i];
            const cls = done ? `tone-${v.tone}` : wrongNow ? (picked === v.tone ? `tone-${v.tone}` : "text-ink-3 line-through") : picked !== undefined ? `tone-${picked}` : "text-ink-3";
            return (
              <span key={i} className={`${cls} min-w-12 text-center`}>
                {showHangul || done ? v.hangul : "?"}
              </span>
            );
          })}
        </div>
        {wrongNow && (
          <div className="text-center">
            <p className="text-lg font-bold tone-1">아쉬워요. 다시 들어 보고 골라 보세요</p>
            <p className="text-sm text-ink-2">
              내 답: {answer.map((t) => TONE_NAME[t]).join(" + ")}
              {item.tones.length > 1 && " (맞은 음절은 색으로, 틀린 음절은 줄을 그었어요)"}
            </p>
          </div>
        )}
        {done && (
          <div className="text-center">
            <p className={`text-lg font-bold ${tries === 0 ? "tone-2" : "tone-1"}`}>
              {tries === 0 ? "정답!" : allRight ? "맞았어요! (점수는 처음 답으로 쳐요)" : "정답을 확인해 보세요"}
            </p>
            {tries > 0 && (
              <p className="text-sm text-ink-2">
                정답: {item.tones.map((t) => TONE_NAME[t]).join(" + ")}
              </p>
            )}
            <div className="mt-3 flex items-center justify-center gap-4">
              <span className="hanzi text-5xl" lang="zh-CN">{item.s}</span>
              <Pron py={item.py} tones={item.tones} size="lg" forceStage={2} />
              <span className="flex">
                {item.tones.map((t, i) => (
                  <ToneContour key={i} tone={t} size={36} />
                ))}
              </span>
            </div>
            <p className="mt-1 text-ink-2">
              {item.t && (
                <span className="hanja mr-2 text-xl text-ink" lang="ko">
                  {item.t}
                </span>
              )}
              {item.ko}
            </p>
            {level === "char" && (
              <Link href={`/chars/${item.s}`} className="text-xs text-ink-3 underline">
                글자 자세히 보기
              </Link>
            )}
          </div>
        )}
      </div>
      {wrongNow ? (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={retry} autoFocus className="rounded-xl bg-ink py-4 text-paper">
            다시 고르기
          </button>
          <button onClick={() => setRevealed(true)} className="rounded-xl border border-line py-4">
            정답 보기
          </button>
        </div>
      ) : !done ? (
        <div className="space-y-2">
          <p className="text-center text-sm text-ink-2">
            {item.tones.length > 1 ? `${answer.length + 1}번째 음절의 성조는?` : "성조는?"}
          </p>
          <div className={`grid gap-2 ${tonesToOffer.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
            {tonesToOffer.map((t) => (
              <button
                key={t}
                onClick={() => choose(t)}
                className={`bg-tone-${t} flex flex-col items-center rounded-xl py-3 text-white active:scale-95`}
              >
                <span className="text-2xl leading-none">{TONE_MARK[t]}</span>
                <span className="text-sm font-bold">{TONE_NAME[t]}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button onClick={() => next()} className="w-full rounded-xl bg-ink py-4 text-paper">
          다음 문제
        </button>
      )}
      {done && (
        <div className="space-y-3">
          {item.py.map((p, i) =>
            item.tones[i] === 0 ? null : <ToneCompare key={i + p} pinyin={p} highlight={item.tones[i]} title={`${p}: 성조만 바꿔 듣기`} />,
          )}
        </div>
      )}
    </div>
  );
}
