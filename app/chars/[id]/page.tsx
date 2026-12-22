import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FourFacts } from "@/components/FourFacts";
import { Pron } from "@/components/Pron";
import { SpeakButton } from "@/components/ui";
import { WordLinks } from "@/components/WordLinks";
import { chars, getChar, getWord } from "@/lib/data";
import { SIMPLIFICATION_LABEL } from "@/lib/types";

export function generateStaticParams() {
  return chars.map((c) => ({ id: c.s }));
}

export async function generateMetadata({ params }: PageProps<"/chars/[id]">) {
  const { id } = await params;
  const c = getChar(decodeURIComponent(id));
  return { title: c ? `${c.s} ${c.hun[0]?.hun ?? ""} ${c.hun[0]?.eum ?? ""}` : "글자" };
}

// params 를 읽는 부분은 Suspense 안에 둔다 (Cache Components 즉시 이동 규칙)
export default function CharPage({ params }: PageProps<"/chars/[id]">) {
  return (
    <Suspense fallback={<p className="text-ink-3">불러오는 중…</p>}>
      <CharDetail params={params} />
    </Suspense>
  );
}

async function CharDetail({ params }: { params: PageProps<"/chars/[id]">["params"] }) {
  const { id } = await params;
  const c = getChar(decodeURIComponent(id));
  if (!c) notFound();
  const own = getWord(c.s)?.ko;
  const prev = chars[c.rank - 2];
  const next = chars[c.rank];
  const eums = [...new Set(c.hun.map((h) => h.eum).filter(Boolean))].join("·");

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-ink-2">
        <Link href="/chars" className="py-1 hover:underline">← 글자 목록</Link>
        <SpeakButton text={c.s} label="듣기" />
        <div className="flex gap-1.5">
          {prev && (
            <Link href={`/chars/${prev.s}`} aria-label={`이전 글자 ${prev.s}`} className="rounded-lg border border-line bg-card px-3 py-1">
              ← <span className="hanzi text-xl" lang="zh-CN">{prev.s}</span>
            </Link>
          )}
          {next && (
            <Link href={`/chars/${next.s}`} aria-label={`다음 글자 ${next.s}`} className="rounded-lg border border-line bg-card px-3 py-1">
              <span className="hanzi text-xl" lang="zh-CN">{next.s}</span> →
            </Link>
          )}
        </div>
      </div>

      <FourFacts
        s={c.s}
        trad={c.t}
        py={[c.py[0]]}
        tones={[c.tones[0]]}
        ko={eums}
        koSub={c.hun.map((h) => `${c.hun.length > 1 ? `${h.t} ` : ""}${h.hun} ${h.eum}`.trim()).join(" · ")}
      />

      <section className="space-y-1.5 rounded-xl border border-line bg-card px-4 py-3">
        {own && <p className="break-keep text-xl font-semibold leading-snug">{own}</p>}
        {c.py.length > 1 && (
          <p className="flex flex-wrap items-center gap-x-4 text-ink-2">
            다른 발음
            {c.py.slice(1, 4).map((p, i) => (
              <Pron key={p} py={[p]} tones={[c.tones[i + 1]]} size="lg" forceStage={2} />
            ))}
          </p>
        )}
        {c.note && <p className="break-keep text-lg leading-snug">💡 {c.note}</p>}
        <p className="text-sm text-ink-2">
          {SIMPLIFICATION_LABEL[c.st]} · 빈도 {c.rank}위 · HSK {c.lv === 7 ? "7~9" : c.lv}급{c.strokes > 0 && ` · ${c.strokes}획`}
        </p>
      </section>

      {c.words.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">이 글자가 들어간 단어</h2>
          <WordLinks ids={c.words} />
        </section>
      )}
    </div>
  );
}
