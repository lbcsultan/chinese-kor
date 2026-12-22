"use client";

import Link from "next/link";
import type { CharLiteEx, LiteData } from "@/lib/lite";
import { autoStage, useProgress } from "@/lib/progress";
import type { WordLite } from "@/lib/types";
import { SIMPLIFICATION_LABEL } from "@/lib/types";
import { FourFacts } from "./FourFacts";
import { charFacts, isEnglish, wordFacts } from "./Previews";
import { Pron } from "./Pron";
import { useSettings, type PronStage } from "./settings";
import { WordGloss } from "./WordGloss";
import { SpeakButton } from "./ui";

/** 배우기 카드의 발음 단계: 처음에는 한글만, 익숙해지면 병음까지 */
function useStage(key: string): PronStage {
  const { settings } = useSettings();
  const progress = useProgress();
  return settings.stage === "auto" ? autoStage(progress.items[key]) : settings.stage;
}

export function CharCard({ c, data }: { c: CharLiteEx; data: LiteData }) {
  const stage = useStage(`c:${c.s}`);
  const examples = c.ex.map((id) => data.wordMap.get(id)).filter((w): w is WordLite => !!w);
  // 한 글자 단어로서의 중국어 뜻 (的 → ~의)
  const own = data.wordMap.get(c.s);
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-card p-3">
      <FourFacts {...charFacts(c)} stage={stage} />
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 break-keep text-xl font-semibold leading-snug">{own?.ko && !isEnglish(own.ko) ? own.ko : ""}</p>
        <SpeakButton text={c.s} label="듣기" />
      </div>
      {examples.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {examples.map((w) => (
            <WordRow key={w.s} w={w} />
          ))}
        </ul>
      )}
      <p className="flex items-center justify-between text-sm text-ink-2">
        {SIMPLIFICATION_LABEL[c.st]}
        <Link href={`/chars/${c.s}`} className="underline" target="_blank">자세히 보기</Link>
      </p>
    </div>
  );
}

function WordRow({ w }: { w: WordLite }) {
  const stage = useStage(`w:${w.s}`);
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span className="hanzi shrink-0 text-3xl sm:w-28" lang="zh-CN">{w.s}</span>
      <Pron py={w.py} tones={w.spoken} forceStage={stage} size="lg" />
      <WordGloss ko={w.ko} t={w.t} sk={w.sk} />
      <SpeakButton text={w.s} />
    </li>
  );
}

export function WordCard({ w, data }: { w: WordLite; data: LiteData }) {
  const stage = useStage(`w:${w.s}`);
  const parts = [...new Set(w.s)].map((ch) => data.charMap.get(ch)).filter((c) => !!c);
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-card p-3">
      <FourFacts {...wordFacts(w, data)} stage={stage} />
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 break-keep text-2xl font-semibold leading-snug">{w.ko}</p>
        <SpeakButton text={w.s} label="듣기" />
      </div>
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {parts.map((c) => (
          <li key={c.s}>
            <Link href={`/chars/${c.s}`} target="_blank" className="flex h-full items-center gap-2 rounded-lg border border-line px-2 py-1 hover:border-ink">
              <span className="hanzi text-3xl" lang="zh-CN">{c.s}</span>
              <span className="min-w-0 break-keep leading-tight">
                {c.hun} <b>{c.eum}</b>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
