"use client";

import { useMemo, useState } from "react";
import { CharGrid } from "@/components/Previews";
import { parseSyllable } from "@/lib/pinyin";
import { useLite } from "@/lib/lite";
import { SIMPLIFICATION_LABEL, type SimplificationType } from "@/lib/types";

const PAGE = 200;

export function CharBrowser() {
  const data = useLite();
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
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {([1, 2, 3, 0] as const).map((t) => (
          <button
            key={t}
            onClick={() => { setTier(t); setLimit(PAGE); }}
            className={`rounded-full px-3 py-1.5 text-sm ${tier === t ? "bg-ink text-paper" : "border border-line bg-card"}`}
          >
            {t === 0 ? "전체" : t === 1 ? "~1000위" : t === 2 ? "~2500위" : "2501위~"}
          </button>
        ))}
        <select
          value={type}
          onChange={(e) => setType(e.target.value as SimplificationType | "")}
          aria-label="간화 유형"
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
          aria-label="글자 검색"
          className="min-w-48 flex-1 rounded-full border border-line bg-card px-4 py-1.5"
        />
        <span className="text-sm text-ink-2">{list.length}자</span>
      </div>
      <CharGrid list={list.slice(0, limit)} data={data} />
      {list.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} className="w-full rounded-xl border border-line bg-card py-3">
          더 보기 ({list.length - limit}자 남음)
        </button>
      )}
    </div>
  );
}
