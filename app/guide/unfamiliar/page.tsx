import Link from "next/link";
import { CharSetQuiz } from "@/components/CharSetQuiz";
import { chars } from "@/lib/data";
import { CharTile } from "@/components/CharTile";
import { GuideHeader, GuidePager } from "@/components/GuideNav";
import { SOUND_CHARS } from "@/content/sound-chars";

export const metadata = { title: "낯선 한자" };

// 중국어 상용 2,500자 안에서 한국 한자어 사전에 거의 안 나오는 글자.
// '소리를 적는 한자', '헷갈리는 간체자'에 있는 글자는 거기서 설명하므로 뺀다
const HERE = chars.filter((c) => c.rank <= 2500 && !SOUND_CHARS.has(c.s) && c.st !== "homophone-merge" && c.st !== "phonetic-swap");
const RARE = HERE.filter((c) => c.kw <= 2);
const UNCOMMON = HERE.filter((c) => c.kw >= 3 && c.kw <= 15);

function Section({ title, desc, list }: { title: string; desc: string; list: typeof chars }) {
  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-xl font-bold">
          {title} <span className="text-base font-normal text-ink-3">{list.length}자</span>
        </h2>
        <p className="text-sm text-ink-2">{desc}</p>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <CharTile key={c.s} s={c.s} showKw />
        ))}
      </ul>
    </section>
  );
}

export default function ChinaOnlyPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <GuideHeader href="/guide/unfamiliar" />
        <p className="text-ink-2">
          중국어에서 자주 쓰는 2,500자 가운데, 한국 한자어 사전에 거의 나오지 않는 글자를 빈도순으로 모았어요. 한자를 아는 한국인도 처음
          보는 글자라 따로 외워야 해요. 你(너), 找(찾다), 跑(달리다)처럼 일상 회화에 바로 나오는 글자가 많아요.
        </p>
        <p className="text-xs text-ink-3">
          기준: libhangul 한자 사전의 한자어 약 30만 개에서 그 글자(한국식 자형 포함)가 들어간 단어 수. 큰 글씨 뜻은 그 글자 하나를 단어로
          쓸 때의 중국어 뜻이에요.
        </p>
        <CharSetQuiz chars={[...RARE, ...UNCOMMON].map((c) => c.s)} label="뜻·발음 퀴즈 10문제" />
      </div>
      <Section title="한국에서는 거의 안 쓰는 글자" desc="한국 한자어에 0~2번 나오는 글자예요." list={RARE} />
      <Section title="한국에서는 드물게 쓰는 글자" desc="한국 한자어에 3~15번 나오지만 일상에서 보기 힘든 글자예요." list={UNCOMMON} />
      <p className="text-sm text-ink-2">
        낯선 글자 가운데 吗·呢·吧·咖처럼 소리를 적는 글자는 <Link href="/guide/sound" className="underline">소리를 적는 한자</Link>에, 정자가
        바뀌어 낯설어 보이는 글자는 <Link href="/guide/tricky" className="underline">헷갈리는 간체자</Link>에 따로 모았어요.
      </p>
      <GuidePager href="/guide/unfamiliar" />
    </div>
  );
}
