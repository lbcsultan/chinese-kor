"use client";

import { useSyncExternalStore } from "react";
import type { ImeSegment } from "./ime";

/**
 * 자유 입력으로 쓴 문장 (브라우저 localStorage).
 * - items: 저장한 문장, 최근 것이 앞. 최대 MAX개
 * - draft: 쓰고 있던 문장과 입력칸 (다른 화면에 다녀와도 이어서 쓰도록)
 */

export interface SavedSentence {
  id: string;
  segs: ImeSegment[];
  at: number;
}

export interface FreeStore {
  items: SavedSentence[];
  /** 고른 단어 → 고른 횟수 (자주 고른 단어를 후보에서 위로). 최근 MAX_RECENT개 */
  recent?: Record<string, number>;
  draft?: { segs: ImeSegment[]; input: string };
}

export const MAX_SAVED = 50;
const MAX_RECENT = 500;
const KEY = "lc.free.v1";
const EMPTY: FreeStore = { items: [] };
const listeners = new Set<() => void>();
let cache: FreeStore = EMPTY;
let cacheRaw: string | null = null;

function read(): FreeStore {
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

function write(data: FreeStore) {
  window.localStorage.setItem(KEY, JSON.stringify(data));
  listeners.forEach((l) => l());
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

export function useFreeStore(): FreeStore {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const textOf = (segs: ImeSegment[]) => segs.map((s) => s.text).join("");

/** 문장 저장. 같은 문장이 있으면 맨 앞으로 옮김 */
export function saveSentence(segs: ImeSegment[]) {
  const data = read();
  const text = textOf(segs);
  if (!text) return;
  const items = [{ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, segs, at: Date.now() }];
  for (const it of data.items) if (textOf(it.segs) !== text) items.push(it);
  write({ ...data, items: items.slice(0, MAX_SAVED) });
}

export function deleteSentence(id: string) {
  const data = read();
  write({ ...data, items: data.items.filter((it) => it.id !== id) });
}

/** 고른 단어 기록 (최근 것이 뒤로 가도록 지웠다가 다시 넣음) */
export function notePicked(words: string[]) {
  if (!words.length) return;
  const data = read();
  const recent = { ...data.recent };
  for (const w of words) {
    const n = (recent[w] ?? 0) + 1;
    delete recent[w];
    recent[w] = n;
  }
  const keys = Object.keys(recent);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_RECENT))) delete recent[k];
  write({ ...data, recent });
}

export function readDraft(): FreeStore["draft"] {
  return read().draft;
}

export function saveDraft(segs: ImeSegment[], input: string) {
  const data = read();
  const draft = segs.length || input ? { segs, input } : undefined;
  if (JSON.stringify(draft) === JSON.stringify(data.draft)) return;
  write({ ...data, draft });
}
