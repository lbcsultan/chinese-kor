"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useTypingProgress } from "@/lib/typing-progress";

export interface SentenceItem {
  id: string;
  title: string;
  theme: string;
  zh: string;
  ko: string;
  /** 가장 어려운 글자의 빈도 순위 */
  rank: number;
  words: number;
}

const MODE_SHORT = [
  ["follow", "따라"],
  ["recall", "보고"],
  ["compose", "조립"],
] as const;

/** 난이도: 문장에서 가장 드문 글자가 빈도 몇 위 안인지 (글자 1구간 1,000자 / 2,000자 / 3,000자) */
type Level = "all" | "easy" | "mid" | "hard";
const levelOf = (rank: number): Level => (rank <= 1000 ? "easy" : rank <= 2000 ? "mid" : "hard");
const LEVELS: [Level, string, string][] = [
  ["all", "전체", "모든 문장"],
  ["easy", "쉬움", "자주 쓰는 1,000자 안의 글자로만 된 문장"],
  ["mid", "보통", "2,000자 안의 글자로 된 문장"],
  ["hard", "어려움", "3,000자까지의 글자가 나오는 문장"],
];

export function SentenceList({ items }: { items: SentenceItem[] }) {
  const progress = useTypingProgress();
  const [theme, setTheme] = useState<string>("전체");
  const [level, setLevel] = useState<Level>("all");
  // 주제: 문장이 많은 순
  const themes = useMemo(() => {
    const count = new Map<string, number>();
    for (const s of items) count.set(s.theme, (count.get(s.theme) ?? 0) + 1);
    return ["전체", ...[...count.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t)];
  }, [items]);
  const shown = items.filter((s) => (theme === "전체" || s.theme === theme) && (level === "all" || levelOf(s.rank) === level));
  const doneOf = (list: SentenceItem[]) => list.filter((s) => progress.done[s.id]).length;
  const doneCount = doneOf(items);
  const next = shown.find((s) => !progress.done[s.id]);
  const filtered = theme !== "전체" || level !== "all";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card px-3 py-2">
        <p className="text-sm text-ink-2">
          {items.length}문장 중 <b className="text-ink">{doneCount}</b>문장 완성
          {filtered && (
            <span className="ml-2 text-ink-3">
              (고른 문장 {shown.length}개 중 {doneOf(shown)}개)
            </span>
          )}
        </p>
        {next && (
          <Link href={`/typing/${next.id}`} className="ml-auto rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">
            {doneOf(shown) ? "이어서 하기" : "첫 문장 시작"} →
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-1 text-sm">
        {themes.map((t) => {
          const list = t === "전체" ? items : items.filter((s) => s.theme === t);
          return (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`rounded-full px-3 py-1.5 ${theme === t ? "bg-ink text-paper" : "border border-line text-ink-2"}`}
            >
              {t} <span className="text-xs opacity-70">{doneOf(list) ? `${doneOf(list)}/` : ""}{list.length}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1 text-sm">
        <span className="mr-1 text-xs text-ink-3">난이도</span>
        {LEVELS.map(([lv, label, desc]) => (
          <button
            key={lv}
            onClick={() => setLevel(lv)}
            title={desc}
            className={`rounded-full px-3 py-1 ${level === lv ? "bg-ink text-paper" : "border border-line text-ink-2"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="grid gap-1.5 md:grid-cols-2">
        {shown.map((s) => {
          const rec = progress.done[s.id];
          return (
            <li key={s.id}>
              <Link
                href={`/typing/${s.id}`}
                className="block h-full rounded-xl border border-line bg-card px-3 py-2 hover:border-ink-3"
              >
                <div className="flex items-center gap-2 text-xs text-ink-3">
                  <span>{s.theme}</span>
                  <span>·</span>
                  <span>단어 {s.words}개</span>
                  <span>·</span>
                  <span title="문장에서 가장 드문 글자의 빈도 순위">~{s.rank}위 글자까지</span>
                  {rec && (
                    <span
                      className="ml-auto rounded-full bg-tone-2/15 px-2 py-0.5 font-semibold text-tone-2"
                      title="끝까지 친 모드 · 한 번에 맞힌 단어 비율(최고)"
                    >
                      ✓ {MODE_SHORT.filter(([m]) => rec.modes?.includes(m)).map(([, s]) => s).join("·")}{" "}
                      {Math.round(rec.best * 100)}%
                    </span>
                  )}
                </div>
                <p className="hanzi text-2xl leading-snug" lang="zh-CN">
                  {s.zh}
                </p>
                <p className="leading-snug">{s.ko}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
