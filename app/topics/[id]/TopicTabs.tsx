"use client";

import Link from "next/link";
import { useActiveInView } from "@/components/useActiveInView";

export function TopicTabs({ topics, current }: { topics: { id: string; title: string }[]; current: string }) {
  const ref = useActiveInView<HTMLElement>(current);
  return (
    <nav ref={ref} aria-label="분류" className="-mx-3 flex gap-1.5 overflow-x-auto px-3 text-sm [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {topics.map((t) => (
        <Link
          key={t.id}
          href={`/topics/${t.id}`}
          aria-current={t.id === current ? "page" : undefined}
          className={`shrink-0 rounded-full px-3 py-1 ${t.id === current ? "bg-ink text-paper" : "border border-line bg-card hover:border-ink"}`}
        >
          {t.title}
        </Link>
      ))}
    </nav>
  );
}
