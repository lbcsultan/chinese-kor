"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { syllableToHangul, parseSyllable } from "@/lib/pinyin";
import { useLite } from "@/lib/lite";
import { useProgress } from "@/lib/progress";
import { useSettings } from "@/components/settings";
import { SIMPLIFICATION_LABEL, type SimplificationType } from "@/lib/types";

const PAGE = 200;

export function CharBrowser() {
  const data = useLite();
  const progress = useProgress();
  const { settings } = useSettings();
  const [tier, setTier] = useState<0 | 1 | 2 | 3>(1);
  const [type, setType] = useState<SimplificationType | "">("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const list = useMemo(() => {
    if (!data) return [];
    const query = q.trim().toLowerCase();
    return data.chars.filter((c) => {
      if (tier && c.tier !== tier && !query) return false;
      if (type && c.st !== type) return false;
      if (!query) return true;
      const plainPy = parseSyllable(c.py).plain;
      return c.s === query || c.t === query || c.eum === query || c.hun.includes(query) || plainPy === query || c.py === query;
    });
  }, [data, tier, type, q]);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {([1, 2, 3, 0] as const).map((t) => (
          <button
            key={t}
            onClick={() => { setTier(t); setLimit(PAGE); }}
            className={`rounded-full px-3 py-1.5 text-sm ${tier === t ? "bg-ink text-paper" : "border border-line bg-card"}`}
          >
            {t === 0 ? "전체" : t === 1 ? "1~1000위" : t === 2 ? "1001~2500위" : "2501위~"}
          </button>
        ))}
        <select
          value={type}
          onChange={(e) => setType(e.target.value as SimplificationType | "")}
          className="rounded-full border border-line bg-card px-3 py-1.5 text-sm"
        >
          <option value="">간화 유형 전체</option>
          {Object.entries(SIMPLIFICATION_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="검색: 学, 學, 학, 배울, xue"
          className="min-w-48 flex-1 rounded-full border border-line bg-card px-4 py-1.5 text-sm"
        />
      </div>
      <p className="text-xs text-ink-3">{list.length}자</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-8">
        {list.slice(0, limit).map((c) => {
          const p = progress.items[`c:${c.s}`];
          let hangul = "";
          try { hangul = syllableToHangul(c.py, settings.hangulStyle); } catch {}
          return (
            <li key={c.s}>
              <Link
                href={`/chars/${c.s}`}
                className="relative flex flex-col items-center rounded-xl border border-line bg-card px-1 py-2 transition-transform duration-150 hover:z-10 hover:scale-150 hover:border-ink-3 hover:shadow-xl focus-visible:z-10 focus-visible:scale-150 motion-reduce:transition-none"
              >
                <span className="absolute left-1.5 top-1 text-[10px] text-ink-3">{c.rank}</span>
                {p && <span className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${p.reps >= 3 ? "bg-tone-2" : "bg-tone-0"}`} title={p.reps >= 3 ? "익숙함" : "배우는 중"} />}
                <span className="hanzi text-4xl leading-tight" lang="zh-CN">{c.s}</span>
                <span className={`text-sm font-semibold tone-${c.tone}`}>{hangul}</span>
                <span className="break-keep text-center text-[11px] leading-tight text-ink-2 sm:truncate">
                  {c.t && <span className="hanja" lang="ko">{c.t} </span>}
                  {c.eum}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {list.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} className="w-full rounded-xl border border-line bg-card py-3 text-sm">
          더 보기 ({list.length - limit}자 남음)
        </button>
      )}
    </div>
  );
}
