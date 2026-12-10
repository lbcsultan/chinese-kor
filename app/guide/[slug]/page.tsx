import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GUIDE, getGuide } from "@/content/guide/pages";

export function generateStaticParams() {
  return GUIDE.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/guide/[slug]">) {
  const { slug } = await params;
  return { title: `${getGuide(slug)?.title ?? "가이드"}` };
}

// params 를 읽는 부분은 Suspense 안에 둔다 (Cache Components 즉시 이동 규칙)
export default function GuidePage({ params }: PageProps<"/guide/[slug]">) {
  return (
    <Suspense fallback={<p className="text-ink-3">불러오는 중…</p>}>
      <GuideArticle params={params} />
    </Suspense>
  );
}

async function GuideArticle({ params }: { params: PageProps<"/guide/[slug]">["params"] }) {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) notFound();
  const idx = GUIDE.indexOf(g);
  const prev = GUIDE[idx - 1];
  const next = GUIDE[idx + 1];
  const Body = g.Body;
  return (
    <article className="mx-auto max-w-2xl">
      <Link href="/guide" className="text-sm text-ink-2 hover:underline">← 기초 가이드</Link>
      <p className="mt-4 text-sm text-accent">가이드 {idx + 1} / {GUIDE.length}</p>
      <h1 className="text-3xl font-bold">{g.title}</h1>
      <div className="mt-4">
        <Body />
      </div>
      <nav className="mt-10 grid grid-cols-2 gap-3 text-sm">
        {prev ? (
          <Link href={`/guide/${prev.slug}`} className="rounded-xl border border-line p-3 hover:border-ink-3">← {prev.title}</Link>
        ) : <span />}
        {next && (
          <Link href={`/guide/${next.slug}`} className="rounded-xl border border-line p-3 text-right hover:border-ink-3">{next.title} →</Link>
        )}
      </nav>
    </article>
  );
}
