"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useSettings } from "@/components/settings";
import { DECK_LABEL } from "@/lib/decks";
import { isDue, streak, useNow, useProgress } from "@/lib/progress";

export function Dashboard() {
  const progress = useProgress();
  const now = useNow();
  const { settings } = useSettings();
  const pos = settings.studyPos[settings.studyDeck];
  const stats = useMemo(() => {
    const entries = Object.entries(progress.items);
    const chars = entries.filter(([k]) => k.startsWith("c:"));
    const words = entries.filter(([k]) => k.startsWith("w:"));
    return {
      chars: chars.length,
      known: chars.filter(([, p]) => p.reps >= 3).length,
      words: words.length,
      due: entries.filter(([, p]) => isDue(p, now)).length,
      streak: streak(progress.days, now),
    };
  }, [progress, now]);

  const pct = (n: number, total: number) => `${Math.min(100, (n / total) * 100)}%`;

  return (
    <section className="grid gap-2 md:grid-cols-[2fr_1fr]">
      <div className="rounded-2xl border border-line bg-card px-4 py-3">
        <p className="text-sm text-ink-2">글자 진도</p>
        <p className="text-3xl font-bold">
          {stats.chars} <span className="text-base font-normal text-ink-3">/ 2,500자 시작 · {stats.known}자 익숙함</span>
        </p>
        <div className="mt-2 space-y-1.5 text-sm text-ink-2">
          {[
            { label: "1구간 1,000자 (글의 약 90%)", total: 1000 },
            { label: "2구간 2,500자 (글의 약 98%)", total: 2500 },
          ].map((b) => (
            <div key={b.total}>
              <div className="mb-1 flex justify-between">
                <span>{b.label}</span>
                <span>{Math.min(stats.chars, b.total)} / {b.total}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent" style={{ width: pct(stats.chars, b.total) }} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-2">단어 {stats.words}개 시작 · 연속 {stats.streak}일째</p>
      </div>
      <div className="grid grid-cols-3 gap-2 max-md:order-first md:grid-cols-1">
        <Link href="/study" className="flex flex-1 flex-col justify-center rounded-2xl bg-accent px-3 py-3 text-white">
          <span className="text-lg font-bold leading-tight">오늘 학습</span>
          <span className="break-keep text-sm leading-snug opacity-90">{DECK_LABEL[settings.studyDeck]} {pos === undefined ? "이어서" : `${Math.floor(pos / settings.studySize) + 1}번 뭉치부터`}</span>
        </Link>
        <Link href="/review" className="flex flex-1 flex-col justify-center rounded-2xl border border-line bg-card px-3 py-3">
          <span className="text-lg font-bold leading-tight">복습 {stats.due}개</span>
          <span className="break-keep text-sm leading-snug text-ink-2">잊기 전에 다시 보기</span>
        </Link>
        <Link href="/typing" className="flex flex-1 flex-col justify-center rounded-2xl border border-line bg-card px-3 py-3">
          <span className="text-lg font-bold leading-tight">문장 입력</span>
          <span className="break-keep text-sm leading-snug text-ink-2">한글+성조 숫자로 문장 치기</span>
        </Link>
      </div>
    </section>
  );
}
