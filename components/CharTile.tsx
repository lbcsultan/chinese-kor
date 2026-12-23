import Link from "next/link";
import { Pron } from "@/components/Pron";
import { SpeakButton } from "@/components/ui";
import { getChar, getWord } from "@/lib/data";

/** 그 글자 하나의 중국어 뜻 (한국어 뜻이 있을 때만) */
export function zhMeaning(s: string): string {
  const w = getWord(s);
  return w?.ko && !w.ko.startsWith("(영)") ? w.ko : "";
}

/** 모음 페이지용 글자 칸: 글자, 발음, 중국어 뜻, 한국 정자·훈음, 설명 */
export function CharTile({ s, note, ex, showKw = false }: { s: string; note?: string; ex?: string; showKw?: boolean }) {
  const c = getChar(s);
  const meaning = zhMeaning(s);
  const h = c?.hun[0];
  return (
    <li className="flex gap-3 rounded-xl border border-line bg-card px-3 py-2">
      <div className="flex w-16 shrink-0 flex-col items-center gap-1">
        {c ? (
          <Link href={`/chars/${s}`} className="hanzi text-6xl leading-none hover:text-accent" lang="zh-CN">
            {s}
          </Link>
        ) : (
          <span className="hanzi text-6xl leading-none" lang="zh-CN">
            {s}
          </span>
        )}
        <SpeakButton text={s} />
      </div>
      <div className="min-w-0 flex-1 leading-snug">
        {c && <Pron py={[c.py[0]]} tones={[c.tones[0]]} forceStage={2} size="lg" className="!items-start" />}
        {note && <p className="break-keep text-lg font-semibold leading-snug">{note}</p>}
        {!note && meaning && <p className="break-keep text-lg font-semibold leading-snug">{meaning}</p>}
        {ex && (
          <p className="text-ink-2">
            <span className="hanzi" lang="zh-CN">{ex}</span>
          </p>
        )}
        {h && (
          <p className="text-ink-2">
            <span className="hanja text-xl" lang="ko">{h.t}</span> {h.hun} {h.eum}
            {showKw && c && <span className="text-sm"> · 한자어 {c.kw}개</span>}
          </p>
        )}
      </div>
    </li>
  );
}
