"use client";

import Link from "next/link";
import type { CharLiteEx, LiteData } from "@/lib/lite";
import { autoStage, useProgress } from "@/lib/progress";
import type { WordLite } from "@/lib/types";
import { SIMPLIFICATION_LABEL } from "@/lib/types";
import { Pron } from "./Pron";
import { WordGloss } from "./WordGloss";
import { SpeakButton } from "./ui";

export function CharCard({ c, data }: { c: CharLiteEx; data: LiteData }) {
  const progress = useProgress();
  const stage = autoStage(progress.items[`c:${c.s}`]);
  const examples = c.ex.map((id) => data.wordMap.get(id)).filter((w): w is WordLite => !!w);
  // 한 글자 단어로서의 중국어 뜻 (的 → ~의)
  const own = data.wordMap.get(c.s);
  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className={`hanzi text-8xl leading-none`} lang="zh-CN">{c.s}</div>
        <Pron py={[c.py]} tones={[c.tone]} size="xl" autoStage={stage} />
        <SpeakButton text={c.s} label="듣기" />
        <div className="mt-2 flex items-baseline gap-3">
          {c.t ? (
            <span className="hanja text-4xl" lang="ko">{c.t}</span>
          ) : (
            <span className="text-xs text-ink-3">정자와 같음</span>
          )}
          <span className="text-xl">
            {c.hun} <b>{c.eum}</b>
          </span>
        </div>
        {own?.ko && !own.ko.startsWith("(영)") && (
          <p className="text-ink-2">
            <span className="mr-2 rounded bg-paper px-1.5 py-0.5 text-xs">중국어 뜻</span>
            {own.ko}
          </p>
        )}
        {c.st !== "same" && (
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">{SIMPLIFICATION_LABEL[c.st]}</span>
        )}
      </div>
      {examples.length > 0 && (
        <ul className="mt-6 space-y-2 border-t border-line pt-4">
          {examples.map((w) => (
            <WordRow key={w.s} w={w} />
          ))}
        </ul>
      )}
      <p className="mt-4 text-center text-xs">
        <Link href={`/chars/${c.s}`} className="text-ink-3 underline" target="_blank">
          획순과 자세한 설명 보기
        </Link>
      </p>
    </div>
  );
}

export function WordRow({ w }: { w: WordLite }) {
  const progress = useProgress();
  return (
    <li className="flex items-center gap-3">
      <span className="hanzi shrink-0 text-2xl sm:w-24" lang="zh-CN">{w.s}</span>
      <Pron py={w.py} tones={w.spoken} autoStage={autoStage(progress.items[`w:${w.s}`])} />
      <WordGloss ko={w.ko} t={w.t} sk={w.sk} />
      <SpeakButton text={w.s} />
    </li>
  );
}

export function WordCard({ w, data }: { w: WordLite; data: LiteData }) {
  const progress = useProgress();
  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="hanzi text-7xl leading-none" lang="zh-CN">{w.s}</div>
        <Pron py={w.py} tones={w.spoken} size="xl" autoStage={autoStage(progress.items[`w:${w.s}`])} />
        <div className="flex gap-2">
          <SpeakButton text={w.s} label="듣기" />
          <SpeakButton text={w.s} label="또박또박" syllables={{ py: w.py, tones: w.spoken }} />
        </div>
        <p className="text-2xl font-semibold">{w.ko}</p>
        {w.sk && (
          <p className="text-ink-2">
            한국식 한자 <span className="hanja text-xl" lang="ko">{w.t}</span> <b>{w.sk}</b>
          </p>
        )}
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-2 border-t border-line pt-4 sm:grid-cols-4">
        {[...w.s].map((ch, i) => {
          const c = data.charMap.get(ch);
          if (!c) return null;
          return (
            <li key={i}>
              <Link href={`/chars/${ch}`} target="_blank" className="flex items-center gap-2 rounded-lg border border-line p-2 hover:border-ink-3">
                <span className="hanzi text-2xl" lang="zh-CN">{ch}</span>
                <span className="text-xs">
                  {c.t && <span className="hanja" lang="ko">{c.t} </span>}
                  {c.hun} {c.eum}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
