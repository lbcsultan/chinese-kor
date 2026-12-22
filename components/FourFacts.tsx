"use client";

import type { Tone } from "@/lib/pinyin";
import { syllableViews } from "./Pron";
import { useSettings, type PronStage } from "./settings";

/** 칸 너비에 맞춰 한 줄에 들어가는 가장 큰 글씨. em: 글자 하나의 대략적인 너비 */
const fit = (n: number, max: number, em = 1) => ({ fontSize: `min(${max}rem, ${(92 / Math.max(1, n * em)).toFixed(1)}cqw)` });

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center bg-card px-1.5 pb-2 pt-1 text-center">
      <span className="text-xs text-ink-2">{label}</span>
      <div className="flex w-full flex-1 flex-col items-center justify-center [container-type:inline-size]">{children}</div>
    </div>
  );
}

/**
 * 글자·단어의 네 가지 핵심 정보를 큰 글씨로: 간체자, 번체자, 중국 발음, 한국 발음.
 * compact: 목록에서 미리 보기로 쓸 때 (글씨를 조금 줄임)
 */
export function FourFacts({
  s, trad, py, tones, ko, koSub, stage = 2, compact = false,
}: {
  s: string;
  /** 번체자 (여러 개일 수 있음: 发 → 發, 髮) */
  trad: string[];
  py: string[];
  tones: Tone[];
  /** 한국 한자음 (学生 → 학생) */
  ko: string;
  /** 한국 발음 아래 작은 줄 (훈음) */
  koSub?: string;
  /** 1: 한글만, 2: 한글+병음, 3·4: 병음만 */
  stage?: PronStage;
  compact?: boolean;
}) {
  const { settings } = useSettings();
  const n = [...s].length;
  const views = syllableViews(py, tones, settings.hangulStyle);
  const letters = py.join("").length;
  const max = compact ? 3.25 : 6;
  const showKo = stage <= 2;
  const showPy = stage >= 2;
  const same = trad.length === 0 || (trad.length === 1 && trad[0] === s);
  const forms = same ? [s] : trad;
  const formLen = forms.reduce((k, f) => k + [...f].length, 0) + (forms.length - 1) * 0.3;
  // 넓은 화면: 짧은 말은 네 칸을 한 줄로. 휴대폰: 다섯 글자부터는 한 줄에 하나씩
  const cols = compact ? "grid-cols-2" : n <= 2 ? "grid-cols-2 sm:grid-cols-4" : n <= 4 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2";

  return (
    <div className={`grid ${cols} gap-px overflow-hidden rounded-xl border border-line bg-line`}>
      <Cell label="간체자">
        <span className="hanzi whitespace-nowrap leading-tight" style={fit(n, max)} lang="zh-CN">{s}</span>
      </Cell>
      <Cell label={same ? "번체자 (같음)" : "번체자"}>
        <span className={`hanja whitespace-nowrap leading-tight ${same ? "text-ink-3" : ""}`} style={fit(formLen, max)} lang="ko">
          {forms.map((f, i) => (
            <span key={f} className={i ? "ml-[0.3em]" : ""}>{f}</span>
          ))}
        </span>
      </Cell>
      <Cell label="중국 발음">
        {showKo && (
          <span className="whitespace-nowrap font-bold leading-tight" style={fit(n, max * 0.75, 1.05)}>
            {views.map((v, i) => (
              <span key={i} className={`tone-${v.tone}`}>{v.hangul}</span>
            ))}
          </span>
        )}
        {showPy && (
          <span className="whitespace-nowrap font-medium leading-snug" style={fit(letters, showKo ? max * 0.38 : max * 0.6, 0.62)}>
            {views.map((v, i) => (
              <span key={i} className={`tone-${v.tone}`}>{v.py}</span>
            ))}
          </span>
        )}
      </Cell>
      <Cell label="한국 발음">
        <span className={`whitespace-nowrap font-bold leading-tight ${ko ? "" : "text-ink-3"}`} style={fit([...(ko || "없음")].length, max * 0.75, 1.05)}>
          {ko || "없음"}
        </span>
        {koSub && <span className={`break-keep leading-snug text-ink-2 ${compact ? "text-base" : "text-lg"}`}>{koSub}</span>}
      </Cell>
    </div>
  );
}
