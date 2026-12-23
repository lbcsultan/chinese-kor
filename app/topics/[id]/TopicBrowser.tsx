"use client";

import Link from "next/link";
import { CharGrid, WordGrid } from "@/components/Previews";
import { useSettings } from "@/components/settings";
import type { TopicDeck } from "@/lib/decks";
import { useLite } from "@/lib/lite";
import type { Topic } from "@/lib/types";

export function TopicBrowser({ topic }: { topic: Topic }) {
  const data = useLite();
  const { update } = useSettings();
  const start = "shrink-0 rounded-full bg-accent px-3 py-1.5 font-semibold text-white";

  return (
    <div className="space-y-5">
      <nav aria-label="묶음" className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 text-sm [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href="/study" onClick={() => update({ studyDeck: topic.id as TopicDeck })} className={start}>
          배우기
        </Link>
        <Link href="/quiz" onClick={() => update({ quizDeck: topic.id as TopicDeck })} className={start}>
          퀴즈
        </Link>
        {topic.groups.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="shrink-0 px-1.5 py-1.5 text-ink-2 underline underline-offset-4 hover:text-ink">
            {g.title}
          </a>
        ))}
      </nav>
      {!data ? (
        <p className="text-ink-3">불러오는 중…</p>
      ) : (
        topic.groups.map((g) => {
          const notes = new Map(g.items.map((i) => [i.s, i.note]));
          // 성씨·推·拉 같은 한 글자 묶음은 글자 카드로
          const single = g.items.every((i) => [...i.s].length === 1);
          return (
            <section key={g.id} id={g.id} className="scroll-mt-28 space-y-2">
              <h2 className="text-xl font-bold">
                {g.title} <span className="break-keep text-base font-normal text-ink-2">{g.desc}</span>
              </h2>
              {single ? (
                <CharGrid list={g.items.map((i) => data.charMap.get(i.s)).filter((c) => !!c)} data={data} notes={notes} />
              ) : (
                <WordGrid list={g.items.map((i) => data.wordMap.get(i.s)).filter((w) => !!w)} data={data} notes={notes} />
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
