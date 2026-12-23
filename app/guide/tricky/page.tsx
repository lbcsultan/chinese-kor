import Link from "next/link";
import { Pron } from "@/components/Pron";
import { SOUND_CHARS } from "@/content/sound-chars";
import { chars, getWord } from "@/lib/data";
import { GuideHeader, GuidePager } from "@/components/GuideNav";
import { TrickyQuiz } from "./TrickyQuiz";

export const metadata = { title: "헷갈리는 간체자" };

function Section({ title, desc, list }: { title: string; desc: string; list: typeof chars }) {
return (
  <section className="space-y-3">
    <div>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-sm text-ink-2">{desc}</p>
    </div>
    <ul className="grid gap-1.5 md:grid-cols-2">
      {list.map((c) => {
        const ex = c.words.slice(0, 3).map(getWord).filter((w) => !!w);
        return (
          <li key={c.s} className="rounded-xl border border-line bg-card px-3 py-2">
            <div className="flex items-start gap-4">
              <Link href={`/chars/${c.s}`} className="hanzi text-7xl leading-none hover:text-accent" lang="zh-CN">
                {c.s}
              </Link>
              <div className="min-w-0 flex-1 space-y-1">
                <Pron py={[c.py[0]]} tones={[c.tones[0]]} forceStage={2} size="lg" />
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {c.hun.map((h) => (
                    <li key={h.t}>
                      <span className="hanja text-4xl" lang="ko">{h.t}</span> <span className="text-lg">{h.hun} {h.eum}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {c.note && <p className="mt-1 break-keep leading-snug">💡 {c.note}</p>}
            {ex.length > 0 && (
              <p className="mt-1">
                {ex.map((w) => (
                  <span key={w.s} className="mr-3 inline-block">
                    <span className="hanzi text-xl" lang="zh-CN">{w.s}</span>{" "}
                    <span className="hanja text-ink-2" lang="ko">{w.t}</span>{" "}
                    <span className="text-ink-3">{w.ko}</span>
                  </span>
                ))}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  </section>
);
}

export default function TrickyPage() {
  const merged = chars.filter((c) => c.st === "homophone-merge" && c.tier <= 2 && !SOUND_CHARS.has(c.s));
  const swapped = chars.filter((c) => c.st === "phonetic-swap" && c.tier <= 2 && !SOUND_CHARS.has(c.s));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <GuideHeader href="/guide/tricky" />
        <p className="text-ink-2">
          한자를 알아도 정자로 짐작하기 어려운 글자들이에요. 자주 쓰는 2,500자 안에서 골랐어요. 합쳐진 글자는 단어마다 원래 정자가 다르니
          <b> 단어로</b> 익히세요. 이렇게 바뀐 까닭은 <Link href="/guide/simplified" className="underline">간체자는 어떻게 만들어졌나</Link>에 있어요.
        </p>
      </div>
      <TrickyQuiz
        keys={[...merged, ...swapped].map((c) => `c:${c.s}`)}
        info={Object.fromEntries([...merged, ...swapped].map((c) => [c.s, { note: c.note, hun: c.hun }]))}
      />
      <Section
        title={`여러 글자를 하나로 합친 글자 (${merged.length})`}
        desc="소리가 같은 여러 정자를 간체자 하나로 합쳤어요. 发 = 發(필 발) + 髮(터럭 발)처럼요."
        list={merged}
      />
      <Section
        title={`소리 부분을 바꾼 글자 (${swapped.length})`}
        desc="글자의 소리를 나타내는 부분을 더 간단한, 소리가 비슷한 글자로 바꿨어요. 認 → 认 (忍 rěn → 人 rén)처럼요."
        list={swapped}
      />
      <GuidePager href="/guide/tricky" />
    </div>
  );
}
