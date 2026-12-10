import Link from "next/link";
import { GUIDE } from "@/content/guide/pages";

export const metadata = { title: "기초 가이드" };

export default function GuideIndex() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">기초 가이드</h1>
      <p className="text-ink-2">중국어 발음과 간체자를 처음 공부할 때 알아 두면 좋은 것들이에요. 순서대로 읽는 걸 추천해요.</p>
      <ol className="space-y-2">
        {GUIDE.map((g, i) => (
          <li key={g.slug}>
            <Link href={`/guide/${g.slug}`} className="flex items-center gap-4 rounded-2xl border border-line bg-card p-4 hover:border-ink-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent">{i + 1}</span>
              <span>
                <span className="block font-bold">{g.title}</span>
                <span className="text-sm text-ink-2">{g.summary}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
