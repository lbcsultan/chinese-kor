"use client";

import { useEffect, useRef, useState } from "react";
import type { Tone } from "@/lib/pinyin";
import { syllableToHangul, withToneMark } from "@/lib/pinyin";
import { loadAudioIndex, playSyllable, syllableHasRecording } from "@/lib/speech";
import { useSettings } from "./settings";

/**
 * 성조 높낮이 곡선 (5단계 음높이: 1성 55, 2성 35, 3성 214, 4성 51).
 * playKey 가 바뀔 때마다 소리 길이(duration)에 맞춰 곡선을 다시 그린다.
 */
const Y = { 1: 33, 2: 26, 3: 19, 4: 12, 5: 5 } as const;
const PATH: Record<Exclude<Tone, 0>, string> = {
  1: `M4 ${Y[5]} L36 ${Y[5]}`,
  2: `M4 ${Y[3]} Q22 ${Y[3] + 1} 36 ${Y[5]}`,
  3: `M4 ${Y[2]} C10 ${Y[1] + 2} 18 ${Y[1] + 3} 24 ${Y[1] - 1} S33 ${Y[4] + 4} 36 ${Y[4]}`,
  4: `M4 ${Y[5]} L36 ${Y[1]}`,
};

export function ToneContour({
  tone,
  size = 40,
  playKey = 0,
  duration = 0.6,
  className = "",
}: {
  tone: Tone;
  size?: number;
  playKey?: number;
  duration?: number;
  className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 38" className={`tone-${tone} ${className}`} aria-label={`${tone || "경"}성 높낮이`}>
      {[5, 12, 19, 26, 33].map((y) => (
        <line key={y} x1="2" x2="38" y1={y} y2={y} stroke="var(--line)" strokeWidth="0.8" />
      ))}
      {tone === 0 ? (
        <circle cx="20" cy={Y[2]} r="3.5" fill="currentColor" />
      ) : (
        <path
          key={playKey}
          d={PATH[tone]}
          pathLength={100}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          className={playKey ? "contour-draw" : ""}
          style={playKey ? ({ "--d": `${duration}s` } as React.CSSProperties) : undefined}
        />
      )}
    </svg>
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 같은 음절을 1~4성으로 바꿔 가며 들어 보는 상자 (mā má mǎ mà) */
export function ToneCompare({ pinyin, highlight, title = "같은 소리, 성조만 바꿔 듣기" }: { pinyin: string; highlight?: Tone; title?: string }) {
  const { settings } = useSettings();
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState<{ tone: Tone; key: number; d: number } | null>(null);
  const run = useRef(0);

  useEffect(() => {
    let alive = true;
    loadAudioIndex().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const plain = pinyin.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ü|u:|v/g, "ü").toLowerCase();
  const base = plain.normalize("NFC");
  if (!ready) return null;
  const tones = ([1, 2, 3, 4] as const).filter((t) => syllableHasRecording(base, t));
  if (tones.length < 2) return null;
  const rate = slow ? 0.6 : 1;

  const play = async (t: Tone) => {
    const d = await playSyllable(base, t, rate);
    if (d !== null) setPlaying({ tone: t, key: Date.now(), d });
    return d ?? 0;
  };
  const playAll = async () => {
    const my = ++run.current;
    for (const t of tones) {
      if (run.current !== my) return;
      const d = await play(t);
      await sleep(d * 1000 + 350);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-paper p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
        <span>{title}</span>
        <button onClick={playAll} className="ml-auto rounded-full border border-line bg-card px-2.5 py-1 hover:border-ink-3">
          ▶ 1→4성 차례로
        </button>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} />
          천천히
        </label>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {tones.map((t) => (
          <button
            key={t}
            onClick={() => {
              run.current++;
              void play(t);
            }}
            className={`flex flex-col items-center rounded-lg border bg-card py-2 active:scale-95 ${
              highlight === t ? "border-ink-2" : "border-line hover:border-ink-3"
            }`}
          >
            <ToneContour tone={t} playKey={playing?.tone === t ? playing.key : 0} duration={playing?.d} />
            <span className={`tone-${t} text-lg font-bold`}>{syllableToHangul(withToneMark(base, t), settings.hangulStyle)}</span>
            <span className={`tone-${t} text-sm`}>{withToneMark(base, t)}</span>
            <span className="text-[10px] text-ink-3">{t}성</span>
          </button>
        ))}
      </div>
    </div>
  );
}
