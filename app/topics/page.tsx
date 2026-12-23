import Link from "next/link";
import { topics } from "@/lib/data";

export const metadata = { title: "분류별 단어" };

export default function TopicsPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">분류별 단어</h1>
      <ul className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
        {topics.map((t) => (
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
    </div>
  );
}
