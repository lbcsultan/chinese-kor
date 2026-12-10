import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Pron } from "@/components/Pron";
import { StrokeOrder } from "@/components/StrokeOrder";
import { WordGloss } from "@/components/WordGloss";
import { ToneCompare } from "@/components/ToneContour";
import { SpeakButton } from "@/components/ui";
import { chars, getChar, getWord, shortEn } from "@/lib/data";
import { SIMPLIFICATION_LABEL } from "@/lib/types";

export function generateStaticParams() {
  return chars.map((c) => ({ id: c.s }));
}

export async function generateMetadata({ params }: PageProps<"/chars/[id]">) {
  const { id } = await params;
  const c = getChar(decodeURIComponent(id));
  return { title: c ? `${c.s} ${c.hun[0]?.hun ?? ""} ${c.hun[0]?.eum ?? ""}` : "글자" };
}

const TIER_LABEL = { 1: "1구간 (상위 1,000자)", 2: "2구간 (상위 2,500자)", 3: "3구간" };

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
  const examples = c.words.map((w) => getWord(w)).filter((w) => !!w);
  const prev = chars[c.rank - 2];
  const next = chars[c.rank];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between text-sm text-ink-2">
        <Link href="/chars" className="hover:underline">
          ← 글자 목록
        </Link>
        <div className="flex gap-3">
          {prev && (
            <Link href={`/chars/${prev.s}`} className="hover:underline">
              ← <span className="hanzi" lang="zh-CN">{prev.s}</span>
            </Link>
          )}
          {next && (
            <Link href={`/chars/${next.s}`} className="hover:underline">
              <span className="hanzi" lang="zh-CN">{next.s}</span> →
            </Link>
          )}
        </div>
      </div>

      <section className="grid gap-6 rounded-2xl border border-line bg-card p-6 md:grid-cols-[auto_1fr_auto]">
        <div className="flex flex-col items-center gap-2">
          <div className="hanzi text-8xl leading-none" lang="zh-CN">
            {c.s}
          </div>
          <SpeakButton text={c.s} label="듣기" />
        </div>

        <div className="space-y-4">
          <div>
            <p className="mb-1 text-xs text-ink-3">중국어 발음</p>
            <div className="flex flex-wrap items-end gap-5">
              {c.py.slice(0, 4).map((p, i) => (
                <Pron key={p} py={[p]} tones={[c.tones[i]]} size={i === 0 ? "xl" : "lg"} forceStage={2} />
              ))}
            </div>
            {c.py.length > 1 && <p className="mt-1 text-xs text-ink-3">읽는 법이 여러 개인 글자예요 (다음자). 첫 번째가 가장 많이 쓰는 발음입니다.</p>}
          </div>

          <div>
            <p className="mb-1 text-xs text-ink-3">한국식 한자 (정자) · 훈음</p>
            {c.hun.length ? (
              <ul className="space-y-1">
                {c.hun.map((h) => (
                  <li key={h.t} className="flex items-baseline gap-3">
                    <span className="hanja text-3xl" lang="ko">
                      {h.t}
                    </span>
                    <span className="text-lg">
                      {h.hun} <b>{h.eum}</b>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-2">한국 한자 사전에 없는 글자예요.</p>
            )}
          </div>

          {c.tones[0] !== 0 && <ToneCompare pinyin={c.py[0]} highlight={c.tones[0]} />}

          {(() => {
            const own = getWord(c.s);
            return own?.ko ? (
              <div>
                <p className="mb-1 text-xs text-ink-3">중국어에서 이 글자 하나의 뜻</p>
                <p>{own.ko}</p>
              </div>
            ) : null;
          })()}

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-accent">{SIMPLIFICATION_LABEL[c.st]}</span>
            <span className="rounded-full border border-line px-2.5 py-1">빈도 {c.rank}위</span>
            <span className="rounded-full border border-line px-2.5 py-1">{TIER_LABEL[c.tier]}</span>
            <span className="rounded-full border border-line px-2.5 py-1">HSK {c.lv === 7 ? "7~9" : c.lv}급</span>
            {c.strokes > 0 && <span className="rounded-full border border-line px-2.5 py-1">{c.strokes}획</span>}
          </div>
          {c.note && <p className="rounded-lg bg-paper p-3 text-sm text-ink-2">💡 {c.note}</p>}
        </div>

        <StrokeOrder char={c.s} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">이 글자가 들어간 자주 쓰는 단어</h2>
        {examples.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {examples.map((w) => (
              <li key={w.s} className="flex items-center gap-3 rounded-xl border border-line bg-card p-3 sm:gap-4">
                <span className="hanzi text-3xl" lang="zh-CN">
                  {w.s}
                </span>
                <Pron py={w.py} tones={w.spoken} forceStage={2} />
                <WordGloss ko={w.ko || shortEn(w.en)} t={w.t} sk={w.sk} />
                <SpeakButton text={w.s} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">HSK 단어 목록에 예시 단어가 없어요.</p>
        )}
      </section>
    </div>
  );
}
