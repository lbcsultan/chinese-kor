import Link from "next/link";
import { getWord, shortEn } from "@/lib/data";
import { Pron } from "./Pron";

/** 상세 페이지의 관련 단어 카드 (서버 컴포넌트) */
export function WordLinks({ ids }: { ids: string[] }) {
  const list = ids.map(getWord).filter((w) => !!w);
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((w) => (
        <li key={w.s}>
          <Link href={`/words/${w.s}`} prefetch={false} className="flex h-full items-center gap-3 rounded-xl border border-line bg-card px-3 py-2 hover:border-ink">
            <span className="shrink-0 text-center">
              <span className="hanzi block text-3xl leading-tight" lang="zh-CN">{w.s}</span>
              {w.t !== w.s && <span className="hanja block text-xl leading-tight text-ink-2" lang="ko">{w.t}</span>}
            </span>
            <span className="min-w-0 flex-1">
              <Pron py={w.py} tones={w.spoken} forceStage={2} className="!items-start" />
              <span className="line-clamp-2 break-keep leading-snug">
                {w.sk && <b className="mr-1.5">{w.sk}</b>}
                <span className={w.ko ? "" : "text-ink-2"}>{w.ko || shortEn(w.en)}</span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
