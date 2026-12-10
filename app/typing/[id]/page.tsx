import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSentence, sentences } from "@/lib/data";
import { TypingSession } from "../TypingSession";

export function generateStaticParams() {
  return sentences.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: PageProps<"/typing/[id]">) {
  const { id } = await params;
  const s = getSentence(id);
  return { title: s ? `${s.title} · 문장 입력` : "문장 입력" };
}

// params 를 읽는 부분은 Suspense 안에 둔다 (Cache Components 즉시 이동 규칙)
export default function TypingSentencePage({ params }: PageProps<"/typing/[id]">) {
  return (
    <Suspense fallback={<p className="text-ink-3">불러오는 중…</p>}>
      <SentenceDetail params={params} />
    </Suspense>
  );
}

async function SentenceDetail({ params }: { params: PageProps<"/typing/[id]">["params"] }) {
  const { id } = await params;
  const s = getSentence(id);
  if (!s) notFound();
  const i = sentences.indexOf(s);
  const next = sentences[i + 1];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between text-sm text-ink-2">
        <Link href="/typing" className="hover:underline">
          ← 문장 목록
        </Link>
        <span className="text-ink-3">
          {i + 1} / {sentences.length} · {s.theme}
        </span>
      </div>
      {/* key: 다른 문장으로 넘어가면 입력 상태를 새로 */}
      <TypingSession key={s.id} sentence={s} nextId={next?.id ?? null} />
    </div>
  );
}
