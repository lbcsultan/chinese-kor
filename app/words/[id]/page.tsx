import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FourFacts } from "@/components/FourFacts";
import { Pron } from "@/components/Pron";
import { SpeakButton } from "@/components/ui";
import { WordLinks } from "@/components/WordLinks";
import { getChar, getWord, getWordTopics, shortEn, words, wordsWithChar } from "@/lib/data";

// 자주 찾는 1급 단어만 미리 만들고, 나머지는 처음 열 때 만든다 (단어가 1만 개가 넘어서)
export function generateStaticParams() {
  return words.filter((w) => w.lv === 1 && [...w.s].length > 1).map((w) => ({ id: w.s }));
}

export async function generateMetadata({ params }: PageProps<"/words/[id]">) {
  const { id } = await params;
  const w = getWord(decodeURIComponent(id));
  return { title: w ? `${w.s} ${w.ko || w.sk || ""}` : "단어" };
}

// params 를 읽는 부분은 Suspense 안에 둔다 (Cache Components 즉시 이동 규칙)
export default function WordPage({ params }: PageProps<"/words/[id]">) {
  return (
    <Suspense fallback={<p className="text-ink-3">불러오는 중…</p>}>
      <WordDetail params={params} />
    </Suspense>
  );
}

async function WordDetail({ params }: { params: PageProps<"/words/[id]">["params"] }) {
  const { id } = await params;
  const w = getWord(decodeURIComponent(id));
  if (!w) notFound();
  const parts = [...new Set(w.s)].map(getChar).filter((c) => !!c);
  const eums = [...w.s].map((ch) => getChar(ch)?.hun[0]?.eum);
  const ko = w.sk || (eums.every(Boolean) ? eums.join("") : "");
  const inTopics = getWordTopics(w.s);
  const notes = [...new Set(inTopics.map((t) => t.note).filter(Boolean))];
  const related = [...new Set(parts.flatMap((c) => wordsWithChar(c.s, 5).map((x) => x.s)))].filter((s) => s !== w.s).slice(0, 9);
  // 분류별 단어로 더한 이름은 그 분류로, 급수가 있는 단어는 급수별 목록으로 돌아간다
  const home = inTopics.find((t) => t.id === "place" || w.lv > 7);
  const back = home ? { href: `/topics/${home.id}`, label: home.title } : { href: "/words", label: "급수별 단어" };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-ink-2">
        <Link href={back.href} className="py-1 hover:underline">← {back.label}</Link>
        <SpeakButton text={w.s} label="듣기" />
      </div>

      <FourFacts s={w.s} trad={[w.t]} py={w.py} tones={w.spoken} ko={ko} />

      <section className="space-y-1 rounded-xl border border-line bg-card px-4 py-3">
        <p className={`break-keep text-2xl font-semibold leading-snug ${w.ko ? "" : "text-ink-2"}`}>{w.ko || shortEn(w.en)}</p>
        {notes.map((n) => <p key={n} className="break-keep text-lg leading-snug text-ink-2">{n}</p>)}
        <p className="flex flex-wrap gap-x-3 text-sm text-ink-2">
          {w.lv <= 7 && <span>HSK {w.lv === 7 ? "7~9" : w.lv}급</span>}
          {inTopics.map((t) => <Link key={t.id} href={`/topics/${t.id}`} className="underline">{t.title}</Link>)}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">글자 풀이</h2>
        <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {parts.map((c) => {
            const trad = c.t.filter((t) => t !== c.s && w.t.includes(t));
            const at = [...w.s].indexOf(c.s);
            const h = c.hun.find((x) => trad.includes(x.t)) ?? c.hun[0];
            return (
              <li key={c.s}>
                <Link href={`/chars/${c.s}`} className="flex h-full items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 hover:border-ink">
                  <span className="hanzi text-4xl leading-tight" lang="zh-CN">{c.s}</span>
                  <span className="min-w-0 leading-tight">
                    <Pron py={[w.py[at]]} tones={[w.tones[at]]} forceStage={1} />
                    <span className="block break-keep">
                      {trad.length > 0 && <span className="hanja" lang="ko">{trad[0]} </span>}
                      {h?.hun} <b>{h?.eum}</b>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {related.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">같은 글자가 들어간 단어</h2>
          <WordLinks ids={related} />
        </section>
      )}
    </div>
  );
}
