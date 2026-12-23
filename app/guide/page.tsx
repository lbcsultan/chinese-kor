import Link from "next/link";
import { TOC, TOC_FLAT } from "@/content/guide/toc";

export const metadata = { title: "기초 가이드" };

export default function GuideIndex() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">
        중국어 기초 가이드 <span className="text-base font-normal text-ink-2">순서대로 읽는 걸 추천해요</span>
      </h1>
      {TOC.map((s) => (
        <section key={s.id} className="space-y-1.5">
          <h2 className="text-xl font-bold">
            {s.title} <span className="text-base font-normal text-ink-2">{s.desc}</span>
          </h2>
          <ol className="space-y-1.5">
            {s.items.map((g) => (
              <li key={g.href}>
                <Link href={g.href} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2 hover:border-ink-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent">{TOC_FLAT.indexOf(g) + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-keep text-lg font-bold leading-snug">{g.title}</span>
                    <span className="block break-keep text-sm leading-snug text-ink-2">{g.summary}</span>
                  </span>
                  {g.sample && <span className="hanzi shrink-0 text-3xl" lang="zh-CN">{g.sample}</span>}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
