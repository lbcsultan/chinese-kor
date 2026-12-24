"use client";

import { useEffect, useMemo, useState } from "react";
import { Pron } from "@/components/Pron";
import { useSettings } from "@/components/settings";
import type { ImeTuple } from "@/lib/ime";
import { useLite } from "@/lib/lite";
import { parseSyllable, type Tone } from "@/lib/pinyin";
import { READER_EXAMPLES } from "@/lib/reader-examples";
import { koreanOrder, unknownWords } from "@/lib/ko-order";
import { analyze, makeReaderDict, type ReaderChar, type ReaderDict, type ReaderToken, type ReaderWord } from "@/lib/reader";
import { isHanzi } from "@/lib/sentences";

type PinyinFn = typeof import("pinyin-pro").pinyin;

// ---------- 사전과 병음 엔진 (처음 열 때 한 번 받음, 서비스 워커가 저장해 둠) ----------

let enginePromise: Promise<{ dict: ReaderDict; pinyin: PinyinFn }> | null = null;
function loadEngine() {
  enginePromise ??= Promise.all([
    fetch("/data/ime.json").then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<ImeTuple[]>;
    }),
    import("pinyin-pro"),
  ])
    .then(([tuples, m]) => ({ dict: makeReaderDict(tuples), pinyin: m.pinyin }))
    .catch((e) => {
      enginePromise = null;
      throw e;
    });
  return enginePromise;
}

function useEngine() {
  const [engine, setEngine] = useState<{ dict: ReaderDict; pinyin: PinyinFn } | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadEngine().then(
      (e) => alive && setEngine(e),
      () => alive && setError(true),
    );
    return () => {
      alive = false;
    };
  }, [attempt]);
  return {
    engine,
    error,
    retry: () => {
      setError(false);
      setAttempt((a) => a + 1);
    },
  };
}

const tonesOf = (py: string[]): Tone[] => py.map((p) => (p === "r" ? 0 : parseSyllable(p).tone));

// 툴팁에 보일 뜻: 단어 뜻, 없으면 글자별 훈음
const glossOf = (t: ReaderToken) => t.ko ?? t.parts?.map((p) => `${p.s} ${p.ko ?? "?"}`).join(" · ");

const THEMES =[...new Set(READER_EXAMPLES.map((ex) => ex.theme))];

/** 문장 비교용: 띄어쓰기와 문장 부호를 뺀다 */
const bare = (zh: string) => zh.replace(/[\s\p{P}]/gu, "");
/** 문장을 넘겨서 여는 번역 사이트 */
const TRANSLATORS = [
  { label: "파파고", url: (zh: string) => `https://papago.naver.com/?sk=zh-CN&tk=ko&st=${encodeURIComponent(zh)}` },
  { label: "구글 번역", url: (zh: string) => `https://translate.google.com/?sl=zh-CN&tl=ko&op=translate&text=${encodeURIComponent(zh)}` },
  { label: "바이두 번역", url: (zh: string) => `https://fanyi.baidu.com/#zh/kor/${encodeURIComponent(zh)}` },
  { label: "유다오 번역", url: (zh: string) => `https://www.youdao.com/result?word=${encodeURIComponent(zh)}&lang=ko` },
];

/** 토큰을 문장(。？！ 줄바꿈)마다 나눈다. i 는 전체에서의 자리 */
function bySentence(tokens: ReaderToken[]): { t: ReaderToken; i: number }[][] {
  const out: { t: ReaderToken; i: number }[][] = [[]];
  tokens.forEach((t, i) => {
    const last = out[out.length - 1];
    // 문장 끝 부호 뒤의 닫는 따옴표까지는 같은 문장
    const ended = last.length > 0 && !last[last.length - 1].t.py && /[。？！?!…]/.test(last.map((x) => x.t.s).slice(-2).join(""));
    if (ended && t.py) out.push([{ t, i }]);
    else last.push({ t, i });
  });
  return out.filter((s) => s.some((x) => x.t.py));
}

/** known: 한국어 번역이 있는 예문 [중국어, 한국어] */
export function Reader({ known }: { known: [string, string][] }) {
  const { settings } = useSettings();
  const lite = useLite();
  const { engine, error, retry } = useEngine();
  const [text, setText] = useState("");
  const [theme, setTheme] = useState<string | null>(null);
  const [tip, setTip] = useState<number | null>(null);

  const maps = useMemo(() => {
    if (!lite) return null;
    const words = new Map<string, ReaderWord>(lite.words.map((w) => [w.s, { py: w.py, ko: w.ko }]));
    const chars = new Map<string, ReaderChar>(lite.chars.map((c) => [c.s, { hunEum: c.hun && c.eum ? `${c.hun} ${c.eum}` : undefined }]));
    return { words, chars, adj: new Set(lite.words.filter((w) => w.a).map((w) => w.s)) };
  }, [lite]);

  const tokens = useMemo<ReaderToken[] | null>(() => {
    if (!engine || !maps || !text.trim()) return null;
    const zh = text.trim();
    const all = engine.pinyin(zh, { type: "all", toneSandhi: false }) as { pinyin: string; isZh: boolean; origin: string }[];
    const py = all.filter((x) => x.isZh && isHanzi(x.origin)).map((x) => x.pinyin);
    try {
      return analyze(zh, py, engine.dict, maps.words, maps.chars);
    } catch {
      return null;
    }
  }, [engine, maps, text]);

  // 문장마다 단어 뜻을 한국어 어순으로 늘어놓은 풀이
  const lines = useMemo(() => {
    if (!tokens || !engine || !maps) return [];
    const look = (s: string) => {
      const ko = maps.words.get(s)?.ko || engine.dict.ko.get(s);
      return { ko, adj: maps.adj.has(s), known: maps.words.has(s) || ([...s].length > 1 && !!ko && !ko.startsWith("(영)")) };
    };
    return bySentence(tokens).map((items) => {
      const list = items.map(({ t }) => ({ s: t.s, ko: t.ko, punct: !t.py && !/[\p{L}\p{N}]/u.test(t.s) }));
      return { items, ko: koreanOrder(list, look), unknown: unknownWords(list, look) };
    });
  }, [tokens, engine, maps]);

  // 앱에 있는 예문이면 준비해 둔 한국어 문장을 보여 준다
  const korean = useMemo(() => new Map([...known, ...READER_EXAMPLES.map((ex) => [ex.zh, ex.ko] as const)].map(([zh, ko]) => [bare(zh), ko])), [known]);
  const translated = korean.get(bare(text));

  const stage = settings.stage === "auto" ? 1 : settings.stage;
  const wordTokens = tokens?.filter((t) => t.py) ?? [];
  const hasHanzi = [...text].some(isHanzi);
  const ready = !!engine && !!maps;

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-line bg-card p-3 sm:p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          lang="zh-CN"
          placeholder="중국어 문장을 붙여 넣거나 쳐 보세요. 예: 我想去银行取钱。"
          className="hanzi w-full resize-y rounded-xl border border-line bg-paper px-3 py-2 text-xl outline-none focus:border-ink-3"
        />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-3">예문:</span>
          {THEMES.map((th) => (
            <button
              key={th}
              onClick={() => setTheme(theme === th ? null : th)}
              aria-expanded={theme === th}
              className={`rounded-full border px-3 py-1 ${theme === th ? "border-ink bg-ink text-paper" : "border-line hover:border-ink-3"}`}
            >
              {th}
            </button>
          ))}
          <button
            onClick={() => {
              const others = READER_EXAMPLES.filter((ex) => ex.zh !== text.trim());
              setText(others[Math.floor(Math.random() * others.length)].zh);
              setTheme(null);
            }}
            className="rounded-full border border-line px-3 py-1 hover:border-ink-3"
          >
            🎲 아무거나
          </button>
          {text && (
            <button onClick={() => setText("")} className="ml-auto rounded-full px-3 py-1 text-ink-2 hover:bg-line/60">
              지우기
            </button>
          )}
        </div>
        {theme && (
          <ul className="space-y-1.5">
            {READER_EXAMPLES.filter((ex) => ex.theme === theme).map((ex) => (
              <li key={ex.zh}>
                <button
                  onClick={() => {
                    setText(ex.zh);
                    setTheme(null);
                  }}
                  className={`hanzi w-full rounded-xl border px-3 py-2 text-left text-lg ${ex.zh === text.trim() ? "border-ink-3 bg-line/40" : "border-line hover:border-ink-3"}`}
                  lang="zh-CN"
                >
                  {ex.zh}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p className="rounded-xl bg-accent-soft p-3 text-sm">
          사전을 받지 못했어요. 인터넷 연결을 확인해 주세요.{" "}
          <button onClick={retry} className="font-semibold underline">
            다시 시도
          </button>
        </p>
      )}
      {!error && !ready && hasHanzi && <p className="text-sm text-ink-3">사전을 불러오는 중…</p>}
      {ready && text.trim() && !hasHanzi && <p className="text-sm text-ink-3">한자가 들어간 문장을 넣어 주세요.</p>}

      {tokens && wordTokens.length > 0 && (
        <>
          {/* 문장마다: 중국어 → 발음 → 한국어 어순 풀이 */}
          <section className="divide-y divide-line rounded-2xl border border-line bg-card">
            {lines.map(({ items, ko, unknown }, n) => (
              <div key={n} className="space-y-3 p-3 sm:p-4">
                <div className="flex flex-wrap items-end gap-x-1.5 gap-y-11 pt-10" lang="zh-CN">
                  {items.map(({ t, i }, k) => {
                    // 단어 바로 뒤의 문장 부호는 단어에 붙여서 혼자 다음 줄로 넘어가지 않게 한다
                    if (!t.py && k > 0 && items[k - 1].t.py) return null;
                    const mark = t.py && items[k + 1] && !items[k + 1].t.py ? items[k + 1].t.s : "";
                    if (!t.py)
                      return (
                        <span key={i} className="hanzi self-start text-2xl text-ink-3 sm:text-3xl">
                          {t.s}
                        </span>
                      );
                    const gloss = glossOf(t);
                    const word = (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setTip(i)}
                        onMouseEnter={() => setTip(i)}
                        onFocus={() => setTip(i)}
                        onMouseLeave={() => setTip(null)}
                        onBlur={() => setTip(null)}
                        aria-label={gloss ? `${t.s}: ${gloss}` : t.s}
                        className="group relative flex flex-col items-center rounded-lg border-b-4 border-transparent px-1 pt-1 pb-1 hover:border-line"
                      >
                        <span className="hanzi text-3xl leading-tight sm:text-4xl">{t.s}</span>
                        <span lang="ko">
                          <Pron py={t.py} tones={tonesOf(t.py)} forceStage={stage} />
                        </span>
                        {gloss && (
                          <span
                            lang="ko"
                            role="tooltip"
                            className={`pointer-events-none absolute bottom-full left-1/2 z-20 mb-0.5 w-max max-w-[min(18rem,80vw)] -translate-x-1/2 break-keep rounded-lg bg-ink px-3 py-1 text-center text-lg leading-tight font-semibold text-paper shadow-lg [.group:hover_&]:block ${tip === i ? "block" : "hidden"}`}
                          >
                            {gloss}
                          </span>
                        )}
                      </button>
                    );
                    if (!mark) return word;
                    return (
                      <span key={i} className="flex">
                        {word}
                        <span className="hanzi pt-1 text-2xl text-ink-3 sm:text-3xl">{mark}</span>
                      </span>
                    );
                  })}
                </div>
                {ko && (
                  <div className="rounded-xl bg-line/40 px-3 py-2">
                    <p className="text-sm text-ink-3">한국어 어순 풀이</p>
                    <p className="break-keep text-xl leading-snug font-semibold sm:text-2xl">{ko}</p>
                    {unknown.length > 0 && (
                      <p className="mt-1 break-keep text-sm text-ink-2">
                        <b className="text-accent">사전에 없는 단어</b>{" "}
                        <span className="hanzi text-lg" lang="zh-CN">
                          {unknown.join(" · ")}
                        </span>{" "}
                        때문에 풀이가 틀릴 수 있어요. 아래 번역으로 확인해 보세요.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>

          <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-card px-4 py-3">
            {translated && (
              <p className="min-w-60 flex-1 break-keep text-lg leading-snug">
                <span className="mr-2 text-sm text-ink-3">자연스러운 번역</span>
                {translated}
              </p>
            )}
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:items-center">
              <span className="col-span-2 break-keep text-ink-2">정확한 뜻은 번역 사이트에서 확인하세요</span>
              {TRANSLATORS.map(({ label, url }) => (
                <a
                  key={label}
                  href={url(text.trim())}
                  target="_blank"
                  rel="noreferrer"
                  className="whitespace-nowrap rounded-full bg-ink px-4 py-2 text-center font-semibold text-paper"
                >
                  {label} ↗
                </a>
              ))}
            </div>
          </section>

          {/* 단어별 뜻 */}
          <section className="rounded-2xl border border-line bg-card">
            <h2 className="border-b border-line px-5 py-3 font-semibold">단어별 뜻</h2>
            <ul className="divide-y divide-line">
              {wordTokens.map((t, i) => (
                <li key={i} className="flex flex-col px-4 py-2 text-lg sm:flex-row sm:items-center sm:gap-4">
                  <span className="flex shrink-0 items-center gap-3 sm:w-72">
                    <span className="hanzi text-3xl sm:w-32" lang="zh-CN">
                      {t.s}
                    </span>
                    <span lang="ko">
                      <Pron py={t.py!} tones={tonesOf(t.py!)} forceStage={stage === 3 ? 2 : stage} />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 break-keep">
                    {t.ko ? (
                      <span className={t.ko.startsWith("(영)") ? "text-ink-3" : ""}>{t.ko}</span>
                    ) : t.parts ? (
                      <span className="text-ink-2">
                        {t.parts.map((p, k) => (
                          <span key={k} className="mr-3 inline-block">
                            <span className="hanzi" lang="zh-CN">
                              {p.s}
                            </span>{" "}
                            {p.ko ?? "?"}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-ink-3">사전에 없음</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-xs leading-relaxed text-ink-3">
            한국어 어순 풀이는 단어 뜻을 한국어 순서로 늘어놓은 것이라 정확한 번역이 아니에요. 긴 문장이나 뜻이 여러 개인 단어는 어색하거나 틀릴 수
            있어요. 병음은 문맥으로 자동으로 고른 것이라 여러 음이 있는 글자(行·还·得 등)는 틀릴 수 있어요. 단어 뜻은 HSK 단어 목록의 뜻이고, 목록에
            없는 단어는 글자마다 훈음을 보여 줘요. 번역 버튼을 누르면 넣은 문장이 그 사이트(파파고, 구글, 중국의 바이두·유다오)로 전달돼요.
          </p>
        </>
      )}
    </div>
  );
}
