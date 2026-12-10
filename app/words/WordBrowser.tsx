"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Pron } from "@/components/Pron";
import { WordGloss } from "@/components/WordGloss";
import { SpeakButton } from "@/components/ui";
import { useLite } from "@/lib/lite";
import { parseSyllable } from "@/lib/pinyin";
import { autoStage, useProgress } from "@/lib/progress";

const PAGE = 100;

export function WordBrowser() {
  const data = useLite();
  const progress = useProgress();
  const [level, setLevel] = useState(1);
  const [q, setQ] = useState("");
  const [sinoOnly, setSinoOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const list = useMemo(() => {
    if (!data) return [];
    const query = q.trim().toLowerCase();
    const plainQ = query.replace(/\s+/g, "");
    return data.words
      .filter((w) => {
        if (!query && level && w.lv !== level) return false;
        if (w.lv > 6) return false;
        if (sinoOnly && !w.sk) return false;
        if (!query) return true;
        const py = w.py.map((p) => parseSyllable(p).plain).join("");
        return w.s.includes(query) || w.t.includes(query) || w.ko.includes(query) || (w.sk ?? "").includes(query) || py === plainQ;
      })
      .sort((a, b) => a.fr - b.fr);
  }, [data, level, q, sinoOnly]);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[1, 2, 3, 4, 5, 6].map((l) => (
          <button
            key={l}
            onClick={() => { setLevel(l); setLimit(PAGE); }}
            className={`rounded-full px-3 py-1.5 text-sm ${level === l ? "bg-ink text-paper" : "border border-line bg-card"}`}
          >
            HSK {l}급
          </button>
        ))}
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={sinoOnly} onChange={(e) => setSinoOnly(e.target.checked)} />
          한국 한자어와 같은 단어만
        </label>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="검색: 学生, 학생, xuesheng"
          className="min-w-48 flex-1 rounded-full border border-line bg-card px-4 py-1.5 text-sm"
        />
      </div>
      <p className="text-xs text-ink-3">{list.length}개</p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {list.slice(0, limit).map((w) => (
          <li key={w.s} className="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
            <span className="hanzi shrink-0 text-2xl sm:w-28" lang="zh-CN">
              {[...w.s].map((ch, i) =>
                data.charMap.has(ch) ? (
                  <Link key={i} href={`/chars/${ch}`} className="hover:text-accent">{ch}</Link>
                ) : (
                  <span key={i}>{ch}</span>
                ),
              )}
            </span>
            <span className="shrink-0 sm:w-32">
              <Pron py={w.py} tones={w.spoken} autoStage={autoStage(progress.items[`w:${w.s}`])} />
            </span>
            <WordGloss ko={w.ko} t={w.t} sk={w.sk} />
            <SpeakButton text={w.s} />
          </li>
        ))}
      </ul>
      {list.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} className="w-full rounded-xl border border-line bg-card py-3 text-sm">
          더 보기 ({list.length - limit}개 남음)
        </button>
      )}
    </div>
  );
}
