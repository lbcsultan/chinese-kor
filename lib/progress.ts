"use client";

import { useSyncExternalStore } from "react";

/**
 * 학습 진도 (브라우저 localStorage). 2단계에서 DB로 옮길 때 이 파일만 바꾸면 되도록
 * 읽기·쓰기를 여기에 모아 둔다.
 *
 * 간격 반복은 SM-2를 단순화한 방식:
 * - 맞히면 간격을 1일 → 3일 → 간격 × ease 로 늘리고
 * - 틀리면 간격을 0(오늘 다시)으로, ease를 조금 낮춘다.
 */

export interface ItemProgress {
  reps: number; // 연속으로 맞힌 횟수
  ease: number;
  interval: number; // 일
  due: number; // 다음 복습 시각 (ms)
  correct: number;
  wrong: number;
  last: number;
}

export interface ProgressData {
  items: Record<string, ItemProgress>; // key: "c:学" 또는 "w:学生"
  days: string[]; // 공부한 날짜 (YYYY-MM-DD)
}

const KEY = "lc.progress.v1";
const EMPTY: ProgressData = { items: {}, days: [] };
const listeners = new Set<() => void>();
let cache: ProgressData = EMPTY;
let cacheRaw: string | null = null;

function read(): ProgressData {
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

function write(data: ProgressData) {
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

export function useProgress(): ProgressData {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

const DAY = 24 * 60 * 60 * 1000;
const today = () => new Date().toISOString().slice(0, 10);

export function newItem(): ItemProgress {
  return { reps: 0, ease: 2.5, interval: 0, due: 0, correct: 0, wrong: 0, last: 0 };
}

/** 한 번 답한 결과를 기록 */
export function recordAnswer(key: string, correct: boolean) {
  const data = read();
  const now = Date.now();
  const p = { ...(data.items[key] ?? newItem()) };
  if (correct) {
    p.correct++;
    p.reps++;
    p.interval = p.reps === 1 ? 1 : p.reps === 2 ? 3 : Math.round(p.interval * p.ease);
    p.ease = Math.min(3, p.ease + 0.05);
  } else {
    p.wrong++;
    p.reps = 0;
    p.interval = 0;
    p.ease = Math.max(1.3, p.ease - 0.2);
  }
  p.due = now + p.interval * DAY;
  p.last = now;
  const days = data.days.includes(today()) ? data.days : [...data.days, today()];
  write({ items: { ...data.items, [key]: p }, days });
}

/** 처음 본 항목을 '배운 것'으로 표시 (바로 복습 대상) */
export function markSeen(keys: string[]) {
  const data = read();
  const items = { ...data.items };
  for (const k of keys) if (!items[k]) items[k] = { ...newItem(), last: Date.now() };
  const days = data.days.includes(today()) ? data.days : [...data.days, today()];
  write({ items, days });
}

export function resetProgress() {
  write(EMPTY);
}

export const isDue = (p: ItemProgress, now = Date.now()) => p.due <= now;

/** 연속 학습일 */
export function streak(days: string[], now: number): number {
  if (!now) return 0;
  const set = new Set(days);
  let n = 0;
  const d = new Date(now);
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** 자동 발음 표시 단계: 많이 맞힐수록 한글을 줄이고 병음으로 */
export function autoStage(p: ItemProgress | undefined): 1 | 2 | 3 {
  if (!p || p.correct < 2) return 1;
  if (p.correct < 5) return 2;
  return 3;
}

// 현재 시각 (분 단위로 갱신). 서버 사전 렌더링에서는 0.
const nowSubscribe = (cb: () => void) => {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
};
const nowSnapshot = () => Math.floor(Date.now() / 60_000) * 60_000;
export function useNow(): number {
  return useSyncExternalStore(nowSubscribe, nowSnapshot, () => 0);
}
