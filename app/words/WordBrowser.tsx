"use client";

import { useMemo, useState } from "react";
import { WordGrid } from "@/components/Previews";
import { DECK_LABEL, listWords, wordsOfDeck, type WordDeck } from "@/lib/decks";
import { useLite } from "@/lib/lite";
import { parseSyllable } from "@/lib/pinyin";

const PAGE = 120;
const TABS: WordDeck[] = ["1", "2", "3", "4", "5", "6", "long"];

export function WordBrowser() {
  const data = useLite();
  const [deck, setDeck] = useState<WordDeck>("1");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const list = useMemo(() => {
    if (!data) return [];
    const query = q.trim().toLowerCase();
    if (!query) return wordsOfDeck(data, deck);
    const plainQ = query.replace(/\s+/g, "");
    return listWords(data).filter((w) => {
      const py = w.py.map((p) => parseSyllable(p).plain).join("");
      return w.s.includes(query) || w.t.includes(query) || w.ko.includes(query) || (w.sk ?? "").includes(query) || py === plainQ;
    });
  }, [data, deck, q]);

  if (!data) return <p className="text-ink-3">불러오는 중…</p>;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((l) => (
          <button
            key={l}
            onClick={() => { setDeck(l); setQ(""); setLimit(PAGE); }}
            aria-pressed={!q && deck === l}
            className={`rounded-full px-3 py-1.5 text-sm ${!q && deck === l ? "bg-ink text-paper" : "border border-line bg-card"}`}
          >
            {l === "long" ? DECK_LABEL.long : `${l}급`}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }}
          placeholder="검색: 学生, 학생, xuesheng"
          aria-label="단어 검색"
          className="min-w-48 flex-1 rounded-full border border-line bg-card px-4 py-1.5"
        />
        <span className="text-sm text-ink-2">{list.length}개</span>
      </div>
      <WordGrid list={list.slice(0, limit)} data={data} />
      {list.length > limit && (
        <button onClick={() => setLimit(limit + PAGE)} className="w-full rounded-xl border border-line bg-card py-3">
          더 보기 ({list.length - limit}개 남음)
        </button>
      )}
    </div>
  );
}
