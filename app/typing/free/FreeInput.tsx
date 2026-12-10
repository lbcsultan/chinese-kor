"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Pron } from "@/components/Pron";
import { useSettings, type PronStage } from "@/components/settings";
import { deleteSentence, notePicked, readDraft, saveDraft, saveSentence, textOf, useFreeStore, type SavedSentence } from "@/lib/free-sentences";
import { buildImeDict, candidates, type ImeCandidate, type ImeDict, type ImeSegment, type ImeTuple } from "@/lib/ime";
import { useLite } from "@/lib/lite";
import { applySandhi, parseSyllable, type Tone } from "@/lib/pinyin";
import { markSeen, useProgress } from "@/lib/progress";
import { hasRecording, loadAudioIndex, speak, speakSyllables } from "@/lib/speech";
import { expectedAnswer } from "@/lib/typing";

// ---------- 사전 (앱을 처음 열 때 서비스 워커가 미리 받아 둠) ----------

let imePromise: Promise<ImeDict> | null = null;
function loadIme(): Promise<ImeDict> {
  imePromise ??= fetch("/data/ime.json")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<ImeTuple[]>;
    })
    .then(buildImeDict)
    .catch((e) => {
      imePromise = null; // 다음에 다시 시도
      throw e;
    });
  return imePromise;
}

/** 사전 불러오기. onSettled: 처음 한 번 결과가 났을 때 (쓰던 문장 되살리기용) */
function useIme(onSettled: () => void): { dict: ImeDict | null; error: boolean; retry: () => void } {
  const [dict, setDict] = useState<ImeDict | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const settled = useEffectEvent(onSettled);
  useEffect(() => {
    let alive = true;
    loadIme().then(
      (d) => {
        if (!alive) return;
        setDict(d);
        settled();
      },
      () => {
        if (!alive) return;
        setError(true);
        settled();
      },
    );
    return () => {
      alive = false;
    };
  }, [attempt]);
  return {
    dict,
    error,
    retry: () => {
      setError(false);
      setAttempt((a) => a + 1);
    },
  };
}

// ---------- 소리 ----------

const tonesOf = (py: string[]): Tone[] => py.map((p) => parseSyllable(p).tone);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 단어마다 실제로 읽는 성조: 문장 부호 사이 덩어리 전체로 변조 계산 (你好 ní hǎo, 我很好 wó hén hǎo) */
function spokenOf(segs: ImeSegment[]): Tone[][] {
  const out: Tone[][] = segs.map(() => []);
  let run: number[] = [];
  const flush = () => {
    const chars: string[] = [];
    const tones: Tone[] = [];
    for (const i of run) {
      const s = segs[i] as Extract<ImeSegment, { kind: "word" }>;
      chars.push(...[...s.text].slice(0, s.py.length)); // 儿化: 음절 수에 맞춤
      tones.push(...tonesOf(s.py));
    }
    const spoken = applySandhi(chars, tones);
    let k = 0;
    for (const i of run) {
      const n = (segs[i] as Extract<ImeSegment, { kind: "word" }>).py.length;
      out[i] = spoken.slice(k, k + n);
      k += n;
    }
    run = [];
  };
  segs.forEach((s, i) => (s.kind === "word" ? run.push(i) : flush()));
  flush();
  return out;
}

// ---------- 화면 ----------

const PUNCTS = ["，", "。", "？", "！"];
const SHORT = 9;

/** 단어를 다시 입력칸으로 꺼낼 때의 모양 (예: 니3하오3) */
const readingOf = (s: ImeSegment, style: "learner" | "standard") =>
  s.kind === "word" ? expectedAnswer({ chars: s.text, py: s.py }, style) : "";

const pinyinOf = (segs: ImeSegment[]) =>
  segs.map((s) => (s.kind === "word" ? s.py.join("") : s.text)).join(" ").replace(/ ([，。？！])/g, "$1");

export function FreeInput() {
  const { settings, update } = useSettings();
  const style = settings.hangulStyle;
  const stage: PronStage = settings.stage === "auto" ? 1 : settings.stage;
  const progress = useProgress();
  const lite = useLite();
  const store = useFreeStore();

  const [segs, setSegs] = useState<ImeSegment[]>([]);
  const [input, setInput] = useState("");
  const [hi, setHi] = useState(0); // 고를 후보
  const [more, setMore] = useState(false);
  const [editing, setEditing] = useState<number | null>(null); // 다시 고를 단어
  const [status, setStatus] = useState("");
  const [toneHint, setToneHint] = useState(""); // 성조까지 친 모양 (성조 안내를 켰을 때)
  const inputRef = useRef<HTMLInputElement>(null);
  const pending = useRef<"select" | null>(null);
  const restored = useRef(false);
  const playing = useRef(0);

  // 쓰던 문장 되살리기 (사전을 불러온 뒤 한 번), 그 뒤로는 바뀔 때마다 저장
  const { dict, error, retry } = useIme(() => {
    if (restored.current) return;
    restored.current = true;
    const d = readDraft();
    if (!d) return;
    setSegs((cur) => (cur.length ? cur : d.segs));
    setInput((cur) => cur || d.input);
  });
  useEffect(() => {
    if (restored.current) saveDraft(segs, input);
  }, [segs, input]);

  // 배운 글자: 글자 진도가 있거나, 공부한 단어(문장 연습·복습)에 든 글자. 배운 글자로만 된 단어를 후보에서 조금 위로
  const learned = useMemo(
    () => new Set(Object.keys(progress.items).flatMap((k) => (k.startsWith("c:") || k.startsWith("w:") ? [...k.slice(2)] : []))),
    [progress],
  );
  // 배운 글자로만 된 단어 +0.3, 자주 고른 단어 +0.5 × 고른 횟수(최대 3). 빈도는 log10이라 +1이면 10배로 침
  const recent = store.recent;
  const boost = useMemo(
    () => (w: string) => ([...w].every((c) => learned.has(c)) ? 0.3 : 0) + Math.min(3, recent?.[w] ?? 0) * 0.5,
    [learned, recent],
  );

  // 다시 고르기: 그 단어의 발음으로 후보를 찾고, 발음 전체를 덮는 한 단어만
  const editReading = editing !== null ? readingOf(segs[editing], style) : "";
  const query = editing !== null ? editReading : input;
  const list: ImeCandidate[] = useMemo(() => {
    if (!dict || !query.trim()) return [];
    const all = candidates(query, dict, { boost, limit: 40 });
    return editing !== null ? all.filter((c) => !c.segments && c.consumed >= editReading.trimEnd().length) : all;
  }, [dict, query, boost, editing, editReading]);
  const shown = more ? list : list.slice(0, SHORT);
  const cur = Math.min(hi, Math.max(0, shown.length - 1));

  const focus = () => inputRef.current?.focus();
  const flash = (msg: string) => {
    setStatus(msg);
    setTimeout(() => setStatus((s) => (s === msg ? "" : s)), 2500);
  };

  const segsOf = (c: ImeCandidate): ImeSegment[] =>
    c.segments ?? [c.py.length ? { kind: "word", text: c.text, py: c.py, ko: c.ko } : { kind: "punct", text: c.text }];

  const choose = (c: ImeCandidate | undefined, value = input) => {
    if (!c) return;
    const picked = segsOf(c).filter((s) => s.kind === "word");
    notePicked(picked.map((s) => s.text));
    // 성조 안내: 성조 숫자·부호 없이 쳐서 고른 경우 성조까지 친 모양을 보여 줌
    const typed = editing !== null ? "" : value.slice(0, c.consumed);
    setToneHint(
      settings.freeToneHint && typed && !/[0-5āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(typed)
        ? picked.map((s) => `${s.text} ${readingOf(s, style)}`).join(" · ")
        : "",
    );
    if (editing !== null) {
      const next = [...segs];
      next.splice(editing, 1, ...segsOf(c));
      setSegs(next);
      setEditing(null);
    } else {
      setSegs([...segs, ...segsOf(c)]);
      setInput(value.slice(c.consumed).trimStart());
    }
    setHi(0);
    setMore(false);
    focus();
  };

  /** 지금 입력의 후보를 다시 계산해 고름 (한글 조합이 끝난 직후용) */
  const chooseFor = (value: string, idx: number) => {
    if (!dict || !value.trim()) return;
    const cs = candidates(value, dict, { boost, limit: 40 });
    choose(cs[Math.min(idx, cs.length - 1)], value);
  };

  const onChange = (v: string) => {
    // 휴대폰 자판은 스페이스를 키 이벤트 없이 글자로 넣기도 함: 끝에 스페이스가 하나 더해지면 고르기로
    if (editing === null && v === input + " " && input.trim() && dict) {
      pending.current = null;
      chooseFor(input, cur);
      return;
    }
    setInput(v);
    setHi(0);
    setMore(false);
    setEditing(null);
  };

  const addText = (t: string) => {
    if (!input.trim() && PUNCTS.includes(t)) {
      setSegs([...segs, { kind: "punct", text: t }]);
    } else onChange(input + t);
    focus();
  };

  /** 초기화: 쓰던 문장·입력칸·바꾸던 단어를 모두 지움 (저장한 문장은 그대로) */
  const resetAll = () => {
    if (segs.length > 1 && !window.confirm("쓰던 문장을 모두 지울까요? (저장한 문장은 그대로예요)")) return;
    setSegs([]);
    setInput("");
    setHi(0);
    setMore(false);
    setEditing(null);
    setToneHint("");
    setStatus("");
    focus();
  };

  /** 입력이 비었을 때 ⌫: 마지막 단어를 입력칸으로 꺼냄 */
  const popLast = () => {
    const last = segs[segs.length - 1];
    if (!last) return;
    setSegs(segs.slice(0, -1));
    setInput(readingOf(last, style));
    setEditing(null);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const composing = e.nativeEvent.isComposing;
    const hasQuery = query.trim().length > 0;
    if ((e.key === " " || e.key === "Enter") && hasQuery) {
      e.preventDefault();
      // 한글 조합 중이면 조합이 끝난 뒤 고름 (크롬은 조합 중 키를 먼저 보냄)
      if (composing) pending.current = "select";
      else choose(shown[cur]);
      return;
    }
    if (composing) return;
    if (hasQuery && (e.key === "ArrowRight" || e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey))) {
      e.preventDefault();
      setHi((cur + 1) % Math.max(1, shown.length));
    } else if (hasQuery && (e.key === "ArrowLeft" || e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey))) {
      e.preventDefault();
      setHi((cur - 1 + shown.length) % Math.max(1, shown.length));
    } else if (e.key === "Escape") {
      if (editing !== null) setEditing(null);
      else onChange("");
    } else if (e.key === "Backspace" && !input && editing === null) {
      e.preventDefault();
      popLast();
    }
  };

  // ----- 듣기 -----

  const sayWord = async (s: ImeSegment, spoken: Tone[]): Promise<number> => {
    if (s.kind !== "word") return 0;
    await loadAudioIndex();
    // 단어 녹음이 없거나, 문장 속에서 성조가 바뀌면(我很好 wó hén hǎo) 실제 성조로 음절 녹음을 이어 읽음
    const changed = tonesOf(s.py).some((t, i) => t !== spoken[i]);
    if ((changed || !hasRecording(s.text)) && (await speakSyllables(s.py, spoken, settings.speechRate))) return s.py.length * 0.7;
    return speak(s.text, settings.speechRate);
  };

  const play = async (list: ImeSegment[]) => {
    const my = ++playing.current;
    const spoken = spokenOf(list);
    for (const [i, s] of list.entries()) {
      if (playing.current !== my) return;
      if (s.kind === "punct") {
        await sleep(250);
        continue;
      }
      const d = await sayWord(s, spoken[i]);
      await sleep(Math.max(300, d * 1000));
    }
  };

  // ----- 저장·복사·복습 -----

  const copy = async (t: string, what: string) => {
    try {
      await navigator.clipboard.writeText(t);
      flash(`${what}을 복사했어요`);
    } catch {
      flash("복사하지 못했어요");
    }
  };

  const reviewKeys = [...new Set(segs.flatMap((s) => (s.kind === "word" && lite?.wordMap.has(s.text) ? [`w:${s.text}`] : [])))].filter(
    (k) => !progress.items[k],
  );

  const openSaved = (it: SavedSentence) => {
    if (segs.length && textOf(segs) !== textOf(it.segs) && !window.confirm("지금 쓰던 문장 대신 이 문장을 열까요?")) return;
    setSegs(it.segs);
    setInput("");
    setEditing(null);
    focus();
  };

  const text = textOf(segs);
  const noMatch = !!dict && query.trim().length > 0 && list.length === 0;
  const unlearned = [...new Set([...text].filter((ch) => /\p{Script=Han}/u.test(ch) && !learned.has(ch)))];
  const editSeg = editing !== null ? segs[editing] : null;
  const allSpoken = spokenOf(segs);

  return (
    <div className="space-y-4">
      <label className="flex items-center justify-end gap-1.5 text-sm text-ink-2">
        <input type="checkbox" checked={settings.freeToneHint} onChange={(e) => update({ freeToneHint: e.target.checked })} />
        성조 안내 <span className="text-xs text-ink-3">(성조 없이 쳤을 때 성조까지 보여 주기)</span>
      </label>
      {/* 쓴 문장 */}
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5">
        {segs.length === 0 && !input ? (
          <p className="text-ink-3">
            아래 칸에 한글 발음을 치고 <b>스페이스</b>나 <b>Enter</b>로 고르세요. 예: <b className="text-ink">워3샹3취4베이3징1</b> →
            我想去北京. 성조 숫자는 안 쳐도 돼요.
          </p>
        ) : (
          <div className="flex min-h-20 flex-wrap items-end gap-x-1.5 gap-y-4" lang="zh-CN">
            {segs.map((s, i) =>
              s.kind === "punct" ? (
                <span key={i} className="hanzi self-start text-2xl text-ink-3 sm:text-3xl">
                  {s.text}
                </span>
              ) : (
                <button
                  key={i}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setEditing(editing === i ? null : i);
                    setHi(0);
                    setMore(false);
                    focus();
                  }}
                  title={s.ko ? `${s.ko} · 눌러서 듣기·바꾸기` : "눌러서 듣기·바꾸기"}
                  className={`flex flex-col items-center rounded-lg border-b-4 px-1 pt-1 pb-1 ${
                    editing === i ? "border-accent bg-accent-soft" : "border-transparent hover:border-line"
                  }`}
                >
                  <span className="hanzi text-2xl leading-tight sm:text-3xl">
                    {[...s.text].map((ch, k) => (
                      <span
                        key={k}
                        className={learned.has(ch) || ch === "儿" ? "" : "underline decoration-ink-3/60 decoration-dotted underline-offset-4"}
                      >
                        {ch}
                      </span>
                    ))}
                  </span>
                  <span lang="ko">
                    <Pron py={s.py} tones={tonesOf(s.py)} forceStage={stage} size="sm" />
                  </span>
                </button>
              ),
            )}
            {input && (
              <span className="self-start rounded bg-line/50 px-1.5 py-1 text-lg text-ink-2" lang="ko">
                {input}
              </span>
            )}
          </div>
        )}

        {segs.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <button onClick={() => void play(segs)} className="rounded-full bg-ink px-4 py-1.5 font-semibold text-paper">
                ▶ 문장 듣기
              </button>
              <button
                onClick={() => {
                  saveSentence(segs);
                  flash("내 문장에 저장했어요");
                }}
                className="rounded-full border border-line px-3 py-1.5"
              >
                저장
              </button>
              <button onClick={() => void copy(text, "한자")} className="rounded-full border border-line px-3 py-1.5">
                복사
              </button>
              <button onClick={() => void copy(`${text}\n${pinyinOf(segs)}`, "한자와 병음")} className="rounded-full border border-line px-3 py-1.5">
                병음까지 복사
              </button>
              {reviewKeys.length > 0 && (
                <button
                  onClick={() => {
                    markSeen(reviewKeys);
                    flash(`단어 ${reviewKeys.length}개를 복습에 넣었어요`);
                  }}
                  className="rounded-full border border-line px-3 py-1.5"
                  title="단어 목록에 있는 단어 중 아직 공부하지 않은 것"
                >
                  복습에 넣기 ({reviewKeys.length})
                </button>
              )}
              {status && (
                <span className="text-tone-2" role="status">
                  {status}
                </span>
              )}
            </div>
            <p className="text-sm text-ink-3">{pinyinOf(segs)}</p>
            {unlearned.length > 0 && (
              <p className="text-sm text-ink-2">
                <span className="text-ink-3">아직 안 배운 글자 (점선):</span>{" "}
                {unlearned.map((ch) => (
                  <Link key={ch} href={`/chars/${ch}`} className="hanzi mr-1.5 text-lg underline decoration-dotted" lang="zh-CN">
                    {ch}
                  </Link>
                ))}
              </p>
            )}
          </>
        )}
      </section>

      {/* 입력: 휴대폰에서는 화면 아래에 붙임 */}
      <section className="sticky bottom-2 z-10 space-y-2 rounded-2xl border border-line bg-card p-3 shadow-lg sm:static sm:space-y-3 sm:p-5 sm:shadow-none">
        {editSeg?.kind === "word" && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
            <b className="hanzi text-xl text-ink" lang="zh-CN">
              {editSeg.text}
            </b>
            {editSeg.ko && <span>{editSeg.ko}</span>}
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void sayWord(editSeg, allSpoken[editing!])}
              className="rounded-full border border-line px-3 py-0.5"
            >
              ▶ 듣기
            </button>
            <span className="text-ink-3">글자:</span>
            {[...editSeg.text].map((ch, k) => (
              <Link key={k} href={`/chars/${ch}`} className="hanzi underline" lang="zh-CN">
                {ch}
              </Link>
            ))}
            <span className="text-ink-3">· 아래에서 다른 글자로 바꿀 수 있어요</span>
            <button className="ml-auto underline" onClick={() => setEditing(null)}>
              닫기
            </button>
          </div>
        )}

        {/* 후보 */}
        {dict && shown.length > 0 && (
          // 휴대폰: 한 줄로 옆으로 밀어 보기 (문장을 덜 가리도록), 넓은 화면: 여러 줄
          <ol className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible" aria-label="후보">
            {shown.map((c, i) => (
              <li key={c.text + i} className="shrink-0">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(c)}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left ${
                    i === cur ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink-3"
                  }`}
                >
                  <span className={`text-xs ${i === cur ? "text-paper/70" : "text-ink-3"}`}>{i + 1}</span>
                  <span className="hanzi text-xl" lang="zh-CN">
                    {c.text}
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className={`text-xs ${i === cur ? "text-paper/80" : "text-ink-3"}`}>{c.py.join(" ")}</span>
                    {c.ko && <span className="max-w-40 truncate text-xs">{c.ko}</span>}
                  </span>
                </button>
              </li>
            ))}
            {list.length > SHORT && (
              <li className="shrink-0">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setMore(!more)}
                  className="h-full rounded-xl px-3 text-sm text-ink-3 underline"
                >
                  {more ? "접기" : `더 보기 (${list.length - SHORT})`}
                </button>
              </li>
            )}
          </ol>
        )}
        {toneHint && !input && (
          <p className="text-sm text-ink-2" lang="ko">
            성조까지 치면: <b className="text-ink">{toneHint}</b>
          </p>
        )}
        {noMatch && <p className="text-sm text-tone-1">이 발음으로 된 글자를 찾지 못했어요. 발음이나 성조를 확인해 보세요.</p>}
        {!dict && !error && <p className="text-sm text-ink-3">사전을 불러오는 중…</p>}
        {error && (
          <p className="text-sm text-tone-1">
            사전을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.{" "}
            <button className="underline" onClick={retry}>
              다시 시도
            </button>
          </p>
        )}

        {/* 버튼 줄은 입력칸 위에: 휴대폰 자판이 올라와도 가려지지 않게 */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          {([1, 2, 3, 4, 5] as const).map((d) => (
            <button
              key={d}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addText(String(d))}
              className={`tone-${d === 5 ? 0 : d} h-10 min-w-9 rounded-xl border-2 border-current px-2 text-lg font-bold active:scale-95 sm:h-11 sm:min-w-11 sm:px-3`}
              aria-label={`${d === 5 ? "경성" : `${d}성`} 숫자 넣기`}
            >
              {d === 5 ? "경" : d}
            </button>
          ))}
          {PUNCTS.map((p) => (
            <button
              key={p}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addText(p)}
              className="hanzi hidden h-11 min-w-9 rounded-xl border-2 border-line px-2 text-lg text-ink-2 sm:block"
              aria-label={`${p} 넣기`}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (input) onChange(input.slice(0, -1));
              else popLast();
              focus();
            }}
            className="h-10 rounded-xl border-2 border-line px-2.5 text-ink-2 sm:h-11 sm:px-3"
            aria-label={input ? "한 글자 지우기" : "마지막 단어 되돌리기"}
          >
            ⌫
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={resetAll}
            disabled={!segs.length && !input}
            className="ml-auto h-10 min-w-10 rounded-xl border-2 border-line px-2.5 text-lg font-semibold sm:px-3 sm:text-sm text-ink-2 disabled:opacity-40 sm:h-11"
            title="쓰던 문장과 입력칸을 모두 지워요 (저장한 문장은 그대로예요)"
            aria-label="초기화"
          >
            ↺<span className="hidden sm:inline"> 초기화</span>
          </button>
        </div>
        <input
          ref={inputRef}
          autoFocus
          value={input}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onCompositionEnd={(e) => {
            if (pending.current === "select") {
              const v = e.currentTarget.value;
              setTimeout(() => {
                if (pending.current !== "select") return; // 그사이 스페이스 글자로 이미 고름
                pending.current = null;
                if (editing !== null) choose(shown[cur]);
                else chooseFor(v, cur);
              }, 0);
            }
          }}
          placeholder="한글 발음 (예: 니3하오3 또는 니하오)"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          enterKeyHint="done"
          spellCheck={false}
          className="w-full rounded-xl border-2 border-line bg-paper px-4 py-3 text-xl outline-none focus:border-ink-3"
          aria-label="한글 발음 입력"
        />

        {/* 휴대폰에서는 자판에 가려지고 입력 영역만 키우므로 넓은 화면에서만 */}
        <p className="hidden text-xs text-ink-3 sm:block">
          스페이스·Enter: 고르기 · ←→: 후보 옮기기 · 빈 칸에서 ⌫: 마지막 단어 되돌리기 · 쓴 단어를 누르면 듣거나 다른 글자로 바꿀 수 있어요
        </p>
      </section>

      {/* 내 문장 */}
      {store.items.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold">
            내 문장 <span className="text-sm font-normal text-ink-3">{store.items.length}개 · 최근 50개까지 저장</span>
          </h2>
          <ul className="space-y-2">
            {store.items.map((it) => (
              <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-line bg-card px-4 py-3">
                <button onClick={() => openSaved(it)} className="min-w-0 flex-1 text-left" title="열어서 이어 쓰기">
                  <span className="hanzi block text-xl" lang="zh-CN">
                    {textOf(it.segs)}
                  </span>
                  <span className="block truncate text-xs text-ink-3">{pinyinOf(it.segs)}</span>
                </button>
                <span className="flex items-center gap-1 text-sm">
                  <button onClick={() => void play(it.segs)} className="rounded-full border border-line px-3 py-1" aria-label="듣기">
                    ▶
                  </button>
                  <button onClick={() => void copy(textOf(it.segs), "한자")} className="rounded-full border border-line px-3 py-1">
                    복사
                  </button>
                  <button
                    onClick={() => window.confirm("이 문장을 지울까요?") && deleteSentence(it.id)}
                    className="rounded-full px-2 py-1 text-ink-3"
                    aria-label="지우기"
                  >
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
