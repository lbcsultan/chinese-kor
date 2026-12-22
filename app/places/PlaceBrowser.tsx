"use client";

import Link from "next/link";
import { useMemo } from "react";
import { WordGrid } from "@/components/Previews";
import { useSettings } from "@/components/settings";
import { useLite } from "@/lib/lite";
import type { PlaceGroup, WordLite } from "@/lib/types";

export function PlaceBrowser({ groups }: { groups: PlaceGroup[] }) {
  const data = useLite();
  const { update } = useSettings();
  const notes = useMemo(() => new Map(groups.flatMap((g) => g.items.map((i) => [i.s, i.note] as const))), [groups]);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-sm">
        {groups.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="rounded-full border border-line bg-card px-3 py-1.5 hover:border-ink">
            {g.title}
          </a>
        ))}
        <Link href="/study" onClick={() => update({ studyDeck: "place" })} className="rounded-full bg-accent px-3 py-1.5 font-semibold text-white">
          카드와 퀴즈로 배우기
        </Link>
      </nav>
      {!data ? (
        <p className="text-ink-3">불러오는 중…</p>
      ) : (
        groups.map((g) => (
          <section key={g.id} id={g.id} className="scroll-mt-28 space-y-2">
            <h2 className="text-xl font-bold">
              {g.title} <span className="text-base font-normal text-ink-2">{g.desc}</span>
            </h2>
            <WordGrid list={g.items.map((i) => data.wordMap.get(i.s)).filter((w): w is WordLite => !!w)} data={data} notes={notes} />
          </section>
        ))
      )}
    </div>
  );
}
