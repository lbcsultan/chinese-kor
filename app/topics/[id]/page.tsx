import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTopic, topics } from "@/lib/data";
import { TopicBrowser } from "./TopicBrowser";
import { TopicTabs } from "./TopicTabs";

export function generateStaticParams() {
  return topics.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: PageProps<"/topics/[id]">) {
  const { id } = await params;
  return { title: getTopic(id)?.title ?? "분류별 단어" };
}

// params 를 읽는 부분은 Suspense 안에 둔다 (Cache Components 즉시 이동 규칙)
export default function TopicPage({ params }: PageProps<"/topics/[id]">) {
  return (
    <Suspense fallback={<p className="text-ink-3">불러오는 중…</p>}>
      <TopicDetail params={params} />
    </Suspense>
  );
}

async function TopicDetail({ params }: { params: PageProps<"/topics/[id]">["params"] }) {
  const { id } = await params;
  const topic = getTopic(id);
  if (!topic) notFound();
  return (
    <div className="space-y-3">
      <TopicTabs topics={topics.map(({ id, title }) => ({ id, title }))} current={id} />
      <h1 className="text-2xl font-bold">
        {topic.title} <span className="break-keep text-base font-normal text-ink-2">{topic.desc}</span>
      </h1>
      <TopicBrowser topic={topic} />
    </div>
  );
}
