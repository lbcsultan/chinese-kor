import Link from "next/link";
import { CharSetQuiz } from "@/components/CharSetQuiz";
import { SOUND_GROUPS } from "@/content/sound-chars";
import { CharTile } from "../CharTile";

export const metadata = { title: "소리를 적는 한자" };

export default function SoundCharsPage() {
  const all = SOUND_GROUPS.flatMap((g) => g.items.map((i) => i.s));
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm text-ink-3">
          <Link href="/collections" className="hover:underline">← 한자 모음</Link>
        </p>
        <h1 className="text-2xl font-bold">소리를 적는 한자</h1>
        <p className="text-ink-2">
          한자는 보통 뜻을 나타내지만, 중국어에는 <b>소리만</b> 적으려고 만든 글자나 소리만 빌려 쓰는 글자가 많아요. 말투를 나타내는 吗·呢·吧,
          커피의 咖啡, 산소의 氧 같은 글자예요. 한국 한자 뜻으로 풀면 엉뚱해지니 &quot;이건 소리구나&quot; 하고 알아보는 게 중요해요.
        </p>
        <p className="text-sm text-ink-2">
          알아보는 요령: 처음 보는 글자에 <b className="hanzi" lang="zh-CN">口</b>(입 구)가 붙어 있으면 말소리를 적은 글자일 가능성이 커요.
        </p>
        <nav className="flex flex-wrap gap-2 text-sm">
          {SOUND_GROUPS.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="rounded-full border border-line bg-card px-3 py-1 hover:border-ink-3">
              {g.title.replace(/ \(.+\)$/, "")}
            </a>
          ))}
        </nav>
        <CharSetQuiz chars={all} label="뜻·발음 퀴즈 10문제" />
      </div>
      {SOUND_GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="scroll-mt-16 space-y-2">
          <div>
            <h2 className="text-xl font-bold">{g.title}</h2>
            <p className="text-sm text-ink-2">{g.desc}</p>
          </div>
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((i) => (
              <CharTile key={i.s} s={i.s} note={i.note} ex={i.ex} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
