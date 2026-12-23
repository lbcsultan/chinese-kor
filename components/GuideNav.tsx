import Link from "next/link";
import { TOC, TOC_FLAT } from "@/content/guide/toc";

/** 가이드 화면 제목: 어느 주제의 몇 번째 글인지 */
export function GuideHeader({ href }: { href: string }) {
  const section = TOC.find((s) => s.items.some((i) => i.href === href))!;
  const idx = TOC_FLAT.findIndex((i) => i.href === href);
  return (
    <div>
      <p className="text-sm text-ink-2">
        <Link href="/guide" className="underline">기초 가이드</Link> · {section.title} · {idx + 1} / {TOC_FLAT.length}
      </p>
      <h1 className="break-keep text-2xl font-bold">{TOC_FLAT[idx].title}</h1>
    </div>
  );
}

/** 앞뒤 글로 가기 */
export function GuidePager({ href }: { href: string }) {
  const idx = TOC_FLAT.findIndex((i) => i.href === href);
  const prev = TOC_FLAT[idx - 1];
  const next = TOC_FLAT[idx + 1];
  const cls = "break-keep rounded-xl border border-line bg-card p-3 hover:border-ink-3";
  return (
    <nav className="mt-6 grid grid-cols-2 gap-2 text-sm">
      {prev ? <Link href={prev.href} className={cls}>← {prev.title}</Link> : <span />}
      {next && <Link href={next.href} className={`${cls} text-right`}>{next.title} →</Link>}
    </nav>
  );
}
