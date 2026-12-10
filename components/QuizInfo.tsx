"use client";

import Link from "next/link";
import { useLite, type LiteData } from "@/lib/lite";
import { SIMPLIFICATION_LABEL } from "@/lib/types";
import { speak } from "@/lib/speech";
import { Pron } from "./Pron";
import { useSettings } from "./settings";

/** 퀴즈 키("c:发" / "w:发展")로 그 글자·단어의 정보를 가능한 만큼 보여 주는 카드 */
export function QuizInfo({ itemKey, compact = false }: { itemKey: string; compact?: boolean }) {
  const data = useLite();
  if (!data) return null;
  const isWord = itemKey.startsWith("w:");
  const s = itemKey.slice(2);
  return isWord ? <WordInfo s={s} data={data} compact={compact} /> : <CharInfo s={s} data={data} compact={compact} />;
}

function SayButton({ text }: { text: string }) {
  const { settings } = useSettings();
  return (
    <button
      type="button"
      onClick={() => void speak(text, settings.speechRate)}
      className="rounded-full border border-line px-2 py-0.5 text-sm text-ink-2"
      aria-label={`${text} 듣기`}
    >
      ▶
    </button>
  );
}

function CharInfo({ s, data, compact }: { s: string; data: LiteData; compact: boolean }) {
  const c = data.charMap.get(s);
  if (!c) return null;
  const ex = (c.ex ?? []).map((w) => data.wordMap.get(w)).filter((w) => !!w);
  return (
    <div className="flex items-start gap-3 rounded-xl bg-card p-3 text-left">
      <Link href={`/chars/${c.s}`} className="hanzi text-5xl leading-none hover:text-accent" lang="zh-CN">
        {c.s}
      </Link>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Pron py={[c.py]} tones={[c.tone]} forceStage={2} />
          {c.t && c.t !== c.s && (
            <span>
              정자 <span className="hanja text-2xl" lang="ko">{c.t}</span>
            </span>
          )}
          {(c.hun || c.eum) && <span className="font-semibold">{[c.hun, c.eum].filter(Boolean).join(" ")}</span>}
          <SayButton text={c.s} />
        </div>
        {!compact && c.st !== "same" && <p className="text-xs text-ink-3">간화 방식: {SIMPLIFICATION_LABEL[c.st]}</p>}
        {!compact && ex.length > 0 && (
          <p className="text-sm">
            {ex.map((w) => (
              <span key={w.s} className="mr-3 inline-block">
                <span className="hanzi" lang="zh-CN">{w.s}</span>{" "}
                {w.t && w.t !== w.s && (
                  <span className="hanja text-ink-2" lang="ko">
                    {w.t}
                  </span>
                )}{" "}
                <span className="text-ink-3">{w.ko}</span>
              </span>
            ))}
          </p>
        )}
        {!compact && (
          <Link href={`/chars/${c.s}`} className="text-xs text-ink-3 underline">
            글자 자세히 보기
          </Link>
        )}
      </div>
    </div>
  );
}

function WordInfo({ s, data, compact }: { s: string; data: LiteData; compact: boolean }) {
  const w = data.wordMap.get(s);
  if (!w) return null;
  const parts = [...w.s].map((ch) => data.charMap.get(ch)).filter((c) => !!c);
  return (
    <div className="space-y-1 rounded-xl bg-card p-3 text-left">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="hanzi text-4xl leading-none" lang="zh-CN">
          {w.s}
        </span>
        <Pron py={w.py} tones={w.spoken} forceStage={2} />
        {w.t && w.t !== w.s && (
          <span className="hanja text-2xl" lang="ko">
            {w.t}
          </span>
        )}
        <SayButton text={w.s} />
      </div>
      <p className="font-semibold">
        {w.ko}
        {w.sk && <span className="ml-2 font-normal text-ink-2">({w.sk})</span>}
      </p>
      {!compact && parts.length > 1 && (
        <p className="text-sm text-ink-2">
          {parts.map((c) => (
            <Link key={c.s} href={`/chars/${c.s}`} className="mr-3 inline-block hover:text-accent">
              <span className="hanzi" lang="zh-CN">{c.s}</span>
              {c.t && c.t !== c.s && (
                <span className="hanja" lang="ko">
                  ({c.t})
                </span>
              )}{" "}
              {[c.hun, c.eum].filter(Boolean).join(" ")}
            </Link>
          ))}
        </p>
      )}
    </div>
  );
}
