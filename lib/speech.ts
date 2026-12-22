"use client";

import { useSyncExternalStore } from "react";
import { parseSyllable, toNumbered } from "./pinyin";

/**
 * 중국어 소리 내기: 사람이 녹음한 파일만 쓴다 (public/audio, scripts/build-audio.ts 로 생성).
 *   - 한 글자: 그 글자 대표 발음의 음절 녹음
 *   - 단어: 단어 녹음
 * 녹음이 없는 말은 소리를 내지 않는다. 브라우저 합성 음성과 음절 녹음을 이어 붙인 소리는
 * 기기마다 품질이 들쭉날쭉하고 성조가 어색해서 뺐다 (2026-12).
 */

interface AudioIndex {
  s: Set<string>; // 음절 "ma1"
  c: Record<string, string>; // 글자 → 음절 키, "" 이면 글자 녹음
  w: Set<string>; // 단어 녹음
}

let index: AudioIndex | null = null;
let indexPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadAudioIndex(): Promise<void> {
  indexPromise ??= fetch("/data/audio.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j) => {
      index = { s: new Set(j.s), c: j.c, w: new Set(j.w) };
      listeners.forEach((l) => l());
    })
    .catch(() => {
      indexPromise = null; // 다음에 다시 시도
    });
  return indexPromise;
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  void loadAudioIndex();
  return () => {
    listeners.delete(cb);
  };
};

/** 녹음 색인을 다 읽었는지 */
export const useAudioReady = () => useSyncExternalStore(subscribe, () => index !== null, () => false);

/** 이 글자·단어의 녹음이 있는지 (색인을 읽기 전에는 false) */
export const useHasRecording = (text: string) => useSyncExternalStore(subscribe, () => hasRecording(text), () => false);

function recordingUrl(text: string): string | null {
  if (!index) return null;
  if ([...text].length === 1) {
    const k = index.c[text];
    if (k === undefined) return null;
    return k ? `/audio/s/${k}.mp3` : `/audio/w/${encodeURIComponent(text)}.mp3`;
  }
  return index.w.has(text) ? `/audio/w/${encodeURIComponent(text)}.mp3` : null;
}

export const hasRecording = (text: string): boolean => recordingUrl(text) !== null;

// 녹음 파일은 빌드할 때(scripts/build-audio.ts) 음량을 맞춰 두었으므로 그냥 <audio>로, 원래 빠르기로 재생한다.
let current: HTMLAudioElement | null = null;

/** 재생을 시작하면 소리 길이(초), 실패하면 null */
function playUrl(url: string): Promise<number | null> {
  current?.pause();
  const a = new Audio(url);
  current = a;
  return new Promise((resolve) => {
    a.addEventListener("playing", () => resolve(Number.isFinite(a.duration) ? a.duration : 0.8), { once: true });
    a.addEventListener("error", () => resolve(null), { once: true });
    a.play().catch(() => resolve(null));
  });
}

/** 글자나 단어의 녹음을 재생한다. 녹음이 없으면 조용히 넘어간다. */
export async function speak(text: string): Promise<void> {
  await loadAudioIndex();
  const url = recordingUrl(text);
  if (url) await playUrl(url);
}

const sylKey = (pinyin: string, tone: number) => parseSyllable(pinyin).plain.replace("ü", "v") + String(tone);

/** 음절 하나를 정해진 성조로 읽는다 (예: "mā" 또는 "ma", 1). 녹음이 없으면 null. */
export async function playSyllable(pinyin: string, tone?: number): Promise<number | null> {
  await loadAudioIndex();
  const key = tone === undefined ? toNumbered(pinyin) : sylKey(pinyin, tone);
  if (!index?.s.has(key)) return null;
  return playUrl(`/audio/s/${key}.mp3`);
}

export function syllableHasRecording(pinyin: string, tone: number): boolean {
  return !!index?.s.has(sylKey(pinyin, tone));
}
