"use client";

import { useState } from "react";
import { parseSyllable, syllableToHangul, type Tone } from "@/lib/pinyin";
import { useSettings, type PronStage } from "./settings";

export const TONE_MARK: Record<Tone, string> = { 1: "‾", 2: "↗", 3: "⌄", 4: "↘", 0: "·" };
export const TONE_NAME: Record<Tone, string> = { 1: "1성", 2: "2성", 3: "3성", 4: "4성", 0: "경성" };

export interface SyllableView {
  py: string;
  tone: Tone;
  hangul: string;
}

/** 음절 배열 → 화면용 (儿化 "r" 은 앞 음절 한글에 ㄹ로 붙임) */
export function syllableViews(py: string[], tones: Tone[], style: "learner" | "standard"): SyllableView[] {
  return py.map((p, i) => {
    const tone = tones[i] ?? parseSyllable(p).tone;
    if (p === "r") return { py: "r", tone: 0, hangul: "" };
    const next = py[i + 1];
    const syl = parseSyllable(p);
    if (next === "r") syl.erhua = true;
    let hangul = "";
    try {
      hangul = syllableToHangul(syl, style);
    } catch {
      hangul = "?";
    }
    return { py: p, tone, hangul };
  });
}

interface Props {
  py: string[];
  tones: Tone[];
  /** 이 항목의 발음 단계 (설정이 auto일 때 사용) */
  autoStage?: PronStage;
  size?: "sm" | "md" | "lg" | "xl";
  /** 한글을 항상 보이게 (사전 상세 등) */
  forceStage?: PronStage;
  className?: string;
}

const SIZES = {
  sm: { ko: "text-sm", py: "text-xs" },
  md: { ko: "text-lg", py: "text-sm" },
  lg: { ko: "text-2xl", py: "text-base" },
  xl: { ko: "text-4xl", py: "text-xl" },
};

/** 한글 발음(성조 색) + 병음 표시 */
export function Pron({ py, tones, autoStage = 1, size = "md", forceStage, className = "" }: Props) {
  const { settings } = useSettings();
  const [reveal, setReveal] = useState(false);
  const stage: PronStage = forceStage ?? (settings.stage === "auto" ? autoStage : settings.stage);
  const views = syllableViews(py, tones, settings.hangulStyle);
  const showKo = stage <= 2 || (stage === 3 && reveal);
  const showPy = stage >= 2;
  const sz = SIZES[size];

  return (
    <span
      className={`inline-flex flex-col items-center leading-[1.1] ${stage === 3 ? "cursor-pointer" : ""} ${className}`}
      onClick={stage === 3 ? () => setReveal((r) => !r) : undefined}
      title={stage === 3 ? "눌러서 한글 발음 보기" : undefined}
    >
      {showKo && (
        <span className={`${sz.ko} font-semibold tracking-wide`}>
          {views.map((v, i) =>
            v.py === "r" ? null : (
              <span key={i} className={`tone-${v.tone} ${v.tone === 0 ? "text-[0.8em] font-normal" : ""}`}>
                {v.hangul}
                {settings.toneMarks && <sup className="ml-px text-[0.55em] font-normal">{TONE_MARK[v.tone]}</sup>}
              </span>
            ),
          )}
        </span>
      )}
      {showPy && (
        <span className={`${sz.py} ${showKo ? "opacity-80" : "font-medium"}`}>
          {views.map((v, i) => (
            <span key={i} className={`tone-${v.tone}`}>
              {v.py}
            </span>
          ))}
        </span>
      )}
      {stage === 3 && !reveal && <span className="text-[10px] text-ink-3">눌러서 한글</span>}
    </span>
  );
}
