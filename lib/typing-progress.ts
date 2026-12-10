"use client";

import { useSyncExternalStore } from "react";

/**
 * 문장 입력 진도 (브라우저 localStorage). 글자·단어 진도(progress.ts)와 따로 둔다:
 * 복습 목록은 글자·단어만 다루기 때문.
 */

export interface SentenceRecord {
  /** 끝까지 친 횟수 */
  n: number;
  /** 마지막으로 칠 때 한 번에 맞힌 단어 비율 (0~1) */
  score: number;
  /** 가장 좋았던 비율 */
  best: number;
  last: number;
  /** 끝까지 친 모드들 (follow, recall, compose, dictation) */
  modes?: string[];
}

export interface TypingProgress {
  done: Record<string, SentenceRecord>;
}

const KEY = "lc.typing.v1";
const EMPTY: TypingProgress = { done: {} };
const listeners = new Set<() => void>();
let cache: TypingProgress = EMPTY;
let cacheRaw: string | null = null;

function read(): TypingProgress {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    cache = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTypingProgress(): TypingProgress {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** keepBest: 성조 없이 연습한 것처럼 최고 기록에 넣지 않을 때 false */
export function recordSentence(id: string, score: number, mode: string, keepBest = true) {
  const data = read();
  const prev = data.done[id];
  const rec: SentenceRecord = {
    n: (prev?.n ?? 0) + 1,
    score,
    best: keepBest ? Math.max(prev?.best ?? 0, score) : (prev?.best ?? 0),
    last: Date.now(),
    modes: [...new Set([...(prev?.modes ?? []), mode])],
  };
  window.localStorage.setItem(KEY, JSON.stringify({ ...data, done: { ...data.done, [id]: rec } }));
  listeners.forEach((l) => l());
}
