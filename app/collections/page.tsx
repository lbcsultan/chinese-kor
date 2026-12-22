import Link from "next/link";
import { chars } from "@/lib/data";
import { SOUND_GROUPS } from "@/content/sound-chars";

export const metadata = { title: "한자 모음" };

export default function CollectionsPage() {
  const rare = chars.filter((c) => c.rank <= 2500 && c.kw <= 15).length;
  const sound = SOUND_GROUPS.reduce((n, g) => n + g.items.length, 0);
  const tricky = chars.filter((c) => (c.st === "homophone-merge" || c.st === "phonetic-swap") && c.tier <= 2).length;
  const cards = [
    {
      href: "/collections/china-only",
      title: "중국어에서 많이 쓰지만 한국에선 낯선 한자",
      desc: "你·吗·找·跑처럼 한자를 알아도 처음 보는 상용자",
      sample: "你吗找跑",
      count: `${rare}자`,
    },
    {
      href: "/collections/sound",
      title: "소리를 적는 한자",
      desc: "말투(吗·呢·吧), 의성어, 외래어(咖啡), 원소(氧) 글자",
      sample: "吧咖啡氧",
      count: `${sound}자`,
    },
    {
      href: "/guide/simplified",
      title: "간체자를 만든 방법",
      desc: "부수 간화부터 동음 대체까지, 간화 방법 9가지와 예",
      sample: "说门书发",
      count: "가이드",
    },
    {
      href: "/tricky",
      title: "헷갈리는 간체자",
      desc: "여러 정자를 하나로 합친 글자, 소리 부분을 바꾼 글자",
      sample: "后发认灯",
      count: `${tricky}자`,
    },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">한자 모음</h1>
      <p className="text-ink-2">주제별로 모아 보면 더 잘 보이는 글자들이에요.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {cards.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="block h-full rounded-2xl border border-line bg-card px-4 py-3 hover:border-ink-3">
              <span className="hanzi block text-5xl tracking-wider" lang="zh-CN">
                {c.sample}
              </span>
              <span className="mt-1 block text-lg font-bold">{c.title}</span>
              <span className="block text-sm text-ink-2">{c.desc}</span>
              <span className="mt-2 inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-xs text-accent">{c.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
