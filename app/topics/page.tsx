import Link from "next/link";
import { topics } from "@/lib/data";
import { DECK_GROUPS } from "@/lib/decks";
import type { Topic } from "@/lib/types";

export const metadata = { title: "분류별 단어" };

const TECH = new Set<string>(DECK_GROUPS[3].decks);

export default function TopicsPage() {
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h1 className="text-2xl font-bold">분류별 단어</h1>
        <TopicGrid list={topics.filter((t) => !TECH.has(t.id))} />
      </section>
      <section id="tech" className="scroll-mt-28 space-y-2">
        <h2 className="text-2xl font-bold">
          전문용어 <span className="break-keep text-base font-normal text-ink-2">IT 분야별로 자주 쓰는 말</span>
        </h2>
        <TopicGrid list={topics.filter((t) => TECH.has(t.id))} />
      </section>
    </div>
  );
}

function TopicGrid({ list }: { list: Topic[] }) {
  return (
    <ul className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
      {list.map((t) => (
        <li key={t.id}>
          <Link href={`/topics/${t.id}`} className="block h-full rounded-xl border border-line bg-card px-3 py-2 hover:border-ink">
            <span className="hanzi block text-4xl leading-tight" lang="zh-CN">{t.sample}</span>
            <span className="mt-1 block break-keep text-lg font-bold leading-snug">
              {t.title} <span className="text-base font-normal text-ink-2">{t.groups.reduce((n, g) => n + g.items.length, 0)}개</span>
            </span>
            <span className="block break-keep text-sm leading-snug text-ink-2">{t.desc}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
