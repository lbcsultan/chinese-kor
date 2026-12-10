"use client";

import Link from "next/link";
import { useMemo } from "react";
import { isDue, streak, useNow, useProgress } from "@/lib/progress";

export function Dashboard() {
  const progress = useProgress();
  const now = useNow();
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
    <section className="grid gap-3 md:grid-cols-[2fr_1fr]">
      <div className="rounded-2xl border border-line bg-card p-5">
        <p className="text-sm text-ink-2">글자 진도</p>
        <p className="text-3xl font-bold">
          {stats.chars} <span className="text-base font-normal text-ink-3">/ 2,500자 시작 · {stats.known}자 익숙함</span>
        </p>
        <div className="mt-3 space-y-2 text-xs text-ink-2">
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
      <div className="flex flex-col gap-3">
        <Link href="/study" className="flex flex-1 flex-col justify-center rounded-2xl bg-accent p-5 text-white">
          <span className="text-lg font-bold">새로 배우기 →</span>
          <span className="text-sm opacity-90">다음 글자 5개</span>
        </Link>
        <Link href="/review" className="flex flex-1 flex-col justify-center rounded-2xl border border-line bg-card p-5">
          <span className="text-lg font-bold">복습 {stats.due}개 →</span>
          <span className="text-sm text-ink-2">잊기 전에 다시 보기</span>
        </Link>
        <Link href="/typing" className="flex flex-1 flex-col justify-center rounded-2xl border border-line bg-card p-5">
          <span className="text-lg font-bold">문장 입력 →</span>
          <span className="text-sm text-ink-2">한글+성조 숫자로 문장 치기</span>
        </Link>
      </div>
    </section>
  );
}
