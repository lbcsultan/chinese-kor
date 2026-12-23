"use client";

import type { CharLiteEx, LiteData } from "@/lib/lite";
import { autoStage, useProgress } from "@/lib/progress";
import { SIMPLIFICATION_LABEL, type WordLite } from "@/lib/types";
import { FourFacts } from "./FourFacts";
import { Pron } from "./Pron";
import { PreviewGrid, type PreviewItem } from "./PreviewGrid";
import { useSettings, type PronStage } from "./settings";
import { SpeakButton } from "./ui";

export const isEnglish = (ko: string) => ko.startsWith("(영)");

/** 단어의 한국 한자음. 목록에 없으면(儿化 등) 글자마다의 음을 이어 붙인다 */
export function wordEum(w: WordLite, data: LiteData): string {
  if (w.sk) return w.sk;
  const each = [...w.s].map((ch) => data.charMap.get(ch)?.eum);
  return each.every(Boolean) ? each.join("") : "";
}

export const charFacts = (c: CharLiteEx) => ({
  s: c.s, trad: c.t ? [c.t] : [], py: [c.py], tones: [c.tone], ko: c.eum, koSub: c.hun ? `${c.hun} ${c.eum}` : undefined,
});
export const wordFacts = (w: WordLite, data: LiteData) => ({ s: w.s, trad: [w.t], py: w.py, tones: w.spoken, ko: wordEum(w, data) });

/** 목록 카드의 발음 단계: 눌러서 보는 단계는 카드에서 쓸 수 없으므로 병음만으로 */
function useTileStage() {
  const { settings } = useSettings();
  const progress = useProgress();
  return (key: string): PronStage => {
    const st = settings.stage === "auto" ? autoStage(progress.items[key]) : settings.stage;
    return st === 3 ? 4 : st;
  };
}

function LearnDot({ k }: { k: string }) {
  const p = useProgress().items[k];
  if (!p) return null;
  const known = p.reps >= 3;
  return <span className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ${known ? "bg-tone-2" : "bg-tone-0"}`} title={known ? "익숙함" : "배우는 중"} />;
}

// ---------- 글자 ----------

function CharPreview({ c, data, note }: { c: CharLiteEx; data: LiteData; note?: string }) {
  const own = data.wordMap.get(c.s);
  const ex = c.ex.map((id) => data.wordMap.get(id)).filter((w): w is WordLite => !!w);
  return (
    <div className="space-y-2">
      <FourFacts {...charFacts(c)} compact />
      {note && <p className="break-keep text-lg font-semibold leading-snug">{note}</p>}
      {!note && own?.ko && !isEnglish(own.ko) && <p className="break-keep text-lg font-semibold leading-snug">{own.ko}</p>}
      {ex.length > 0 && (
        <ul className="space-y-1">
          {ex.map((w) => (
            <li key={w.s} className="flex items-baseline gap-2 leading-snug">
              <span className="hanzi shrink-0 text-2xl" lang="zh-CN">{w.s}</span>
              <Pron py={w.py} tones={w.spoken} forceStage={1} className="shrink-0" />
              <span className={`min-w-0 truncate ${isEnglish(w.ko) ? "text-ink-2" : ""}`}>{w.ko}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="flex items-center gap-2 text-sm text-ink-2">
        빈도 {c.rank}위 · {SIMPLIFICATION_LABEL[c.st]}
        <SpeakButton text={c.s} className="ml-auto [[role=tooltip]_&]:hidden" />
      </p>
    </div>
  );
}

/** 글자 카드 격자. notes: 훈음 대신 보일 설명 (성씨, 문에 적힌 推·拉의 뜻 등) */
export function CharGrid({ list, data, notes }: { list: CharLiteEx[]; data: LiteData; notes?: Map<string, string> }) {
  const stageOf = useTileStage();
  const items: PreviewItem[] = list.map((c) => ({
    key: c.s,
    href: `/chars/${c.s}`,
    label: `${c.s} ${notes?.get(c.s) ?? `${c.hun} ${c.eum}`}`,
    tile: (
      <>
        <LearnDot k={`c:${c.s}`} />
        <span className="flex items-end justify-center gap-0.5">
          <span className="hanzi text-5xl leading-tight" lang="zh-CN">{c.s}</span>
          {c.t && <span className="hanja text-2xl leading-snug text-ink-2" lang="ko">{c.t}</span>}
        </span>
        <Pron py={[c.py]} tones={[c.tone]} forceStage={stageOf(`c:${c.s}`)} size="lg" />
        <span className="break-keep text-base leading-tight">
          {notes?.has(c.s) ? <b>{notes.get(c.s)!.split(" · ")[0]}</b> : <>{c.hun} <b>{c.eum}</b></>}
        </span>
      </>
    ),
  }));
  return (
    <PreviewGrid
      items={items}
      preview={(k) => <CharPreview c={data.charMap.get(k)!} data={data} note={notes?.get(k)} />}
      className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8"
    />
  );
}

// ---------- 단어 ----------

function WordPreview({ w, data, note }: { w: WordLite; data: LiteData; note?: string }) {
  const parts = [...new Set(w.s)].map((ch) => data.charMap.get(ch)).filter((c) => !!c);
  return (
    <div className="space-y-2">
      <FourFacts {...wordFacts(w, data)} compact />
      <div className="flex items-start gap-2">
        <p className={`min-w-0 flex-1 break-keep text-xl font-semibold leading-snug ${isEnglish(w.ko) ? "text-ink-2" : ""}`}>{w.ko}</p>
        <SpeakButton text={w.s} className="[[role=tooltip]_&]:hidden" />
      </div>
      {note && <p className="break-keep leading-snug text-ink-2">{note}</p>}
      {!w.tp?.some((t) => t === "place" || t === "person") && (
        <p className="flex flex-wrap gap-x-3 leading-snug">
          {parts.map((c) => (
            <span key={c.s}>
              <span className="hanzi text-xl" lang="zh-CN">{c.s}</span> {c.hun} {c.eum}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** 단어 카드 격자. notes: 단어마다 덧붙일 설명 (지명의 성도·수도 등) */
export function WordGrid({ list, data, notes }: { list: WordLite[]; data: LiteData; notes?: Map<string, string> }) {
  const stageOf = useTileStage();
  const long = list.some((w) => [...w.s].length >= 5);
  const items: PreviewItem[] = list.map((w) => {
    const n = [...w.s].length;
    return {
      key: w.s,
      href: `/words/${w.s}`,
      label: `${w.s} ${w.ko}`,
      tile: (
        <>
          <LearnDot k={`w:${w.s}`} />
          <span className={`hanzi whitespace-nowrap leading-tight ${n <= 3 ? "text-4xl" : n === 4 ? "text-3xl" : n === 5 ? "text-2xl" : "text-xl"}`} lang="zh-CN">
            {w.s}
          </span>
          <Pron py={w.py} tones={w.spoken} forceStage={stageOf(`w:${w.s}`)} size={n <= 4 ? "lg" : "md"} />
          <span className={`line-clamp-2 break-keep text-base leading-tight ${isEnglish(w.ko) ? "text-ink-2" : "font-medium"}`}>{w.ko}</span>
        </>
      ),
    };
  });
  return (
    <PreviewGrid
      items={items}
      preview={(k) => <WordPreview w={data.wordMap.get(k)!} data={data} note={notes?.get(k)} />}
      className={`grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 ${long ? "lg:grid-cols-5" : "lg:grid-cols-6"}`}
    />
  );
}
