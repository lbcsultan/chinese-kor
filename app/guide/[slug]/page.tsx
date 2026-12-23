import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GuideHeader, GuidePager } from "@/components/GuideNav";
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
  const Body = g.Body;
  return (
    <article className="mx-auto max-w-2xl">
      <GuideHeader href={`/guide/${slug}`} />
      <Body />
      <GuidePager href={`/guide/${slug}`} />
    </article>
  );
}
