"use client";

import { loadLite } from "./lite";
import { parseSyllable, toNumbered } from "./pinyin";

/**
 * 중국어 소리 내기.
 * 1순위: 사람이 녹음한 파일 (public/audio, scripts/build-audio.ts 로 생성)
 *   - 한 글자: 그 글자 대표 발음의 음절 녹음 (성조가 가장 또렷함)
 *   - 단어: 단어 녹음
 * 2순위: 브라우저 음성 합성 (녹음이 없을 때). 합성 음성은 한 글자의 성조가 평평하게 들리는 일이 많다.
 */

interface AudioIndex {
  s: Set<string>; // 음절 "ma1"
  c: Record<string, string>; // 글자 → 음절 키, "" 이면 글자 녹음
  w: Set<string>; // 단어 녹음
}

const EMPTY: AudioIndex = { s: new Set(), c: {}, w: new Set() };
let index: AudioIndex | null = null;
let indexPromise: Promise<AudioIndex> | null = null;

export function loadAudioIndex(): Promise<AudioIndex> {
  if (index) return Promise.resolve(index);
  indexPromise ??= fetch("/data/audio.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (index = j ? { s: new Set(j.s), c: j.c, w: new Set(j.w) } : EMPTY))
    .catch(() => (index = EMPTY));
  return indexPromise;
}

if (typeof window !== "undefined") void loadAudioIndex();

/** 녹음 파일이 있는지 (색인을 아직 못 읽었으면 false) */
export function hasRecording(text: string): boolean {
  if (!index) return false;
  return [...text].length === 1 ? text in index.c : index.w.has(text);
}

function recordingUrl(text: string): string | null {
  if (!index) return null;
  if ([...text].length === 1) {
    const k = index.c[text];
    if (k === undefined) return null;
    return k ? `/audio/s/${k}.mp3` : `/audio/w/${encodeURIComponent(text)}.mp3`;
  }
  return index.w.has(text) ? `/audio/w/${encodeURIComponent(text)}.mp3` : null;
}

// 가벼운 목록에 없는 단어의 발음 { 단어: "he2 jie3" }
let extraPy: Promise<Record<string, string>> | null = null;
function loadExtraPy(): Promise<Record<string, string>> {
  extraPy ??= fetch("/data/words-py.json")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  return extraPy;
}

// ---- 브라우저 음성 합성 ----
let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const zh = voices.filter((v) => /^zh[-_](CN|Hans)/i.test(v.lang) || v.lang === "zh");
  return zh.find((v) => /natural|neural|online/i.test(v.name)) ?? zh[0] ?? null;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    voice = pickVoice();
  };
}

/** 중국어 음성이 있는지 (목록이 늦게 채워지는 브라우저가 있어 잠깐 기다린다) */
async function chineseVoice(): Promise<SpeechSynthesisVoice | null> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  for (let i = 0; i < 5 && !voice; i++) {
    voice = pickVoice();
    if (!voice && window.speechSynthesis.getVoices().length) break; // 목록은 있는데 중국어가 없음
    if (!voice) await new Promise((r) => setTimeout(r, 100));
  }
  return voice ?? null;
}

/**
 * 합성 음성으로 읽기. 중국어 음성이 없는 컴퓨터에서 lang만 zh-CN으로 주면
 * 한국어 음성이 한자를 한국 한자음(和解 → 화해)으로 읽어 버리므로, 그때는 읽지 않는다.
 */
function tts(text: string, rate: number): number {
  if (!voice) return 0;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-CN";
  u.rate = rate;
  if (voice) u.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return (0.45 * [...text].length) / rate; // 대략적인 길이(초)
}

// ---- 녹음 재생 ----
// 녹음 파일은 빌드할 때(scripts/build-audio.ts) 음량을 맞춰 두었으므로 그냥 <audio>로 재생한다.
// 예전처럼 Web Audio로 키우고 리미터로 누르면 휴대폰 스피커에서 소리가 찢어지고,
// iOS에서는 AudioContext를 거치면 지직거리는 문제도 있다.

let current: HTMLAudioElement | null = null;
let playId = 0;

interface Playing {
  /** 소리가 나기 시작하면 길이(초), 실패하면 null */
  started: Promise<number | null>;
  ended: Promise<void>;
}

function playUrl(url: string, rate: number, volume = 1): Playing {
  current?.pause();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  const my = ++playId;
  const a = new Audio();
  a.preservesPitch = true;
  current = a;
  let endedResolve: () => void = () => {};
  const ended = new Promise<void>((r) => (endedResolve = r));
  a.addEventListener("ended", () => endedResolve(), { once: true });
  a.addEventListener("pause", () => endedResolve(), { once: true });
  const started = (async () => {
    if (my !== playId) return null; // 그사이 다른 소리를 눌렀다
    a.src = url;
    a.playbackRate = rate;
    a.volume = Math.min(1, volume); // iOS는 무시한다 (경성 음절이 덜 작아질 뿐)
    return new Promise<number | null>((resolve) => {
      a.addEventListener("playing", () => resolve(Number.isFinite(a.duration) ? a.duration / rate : 0.8 / rate), { once: true });
      a.addEventListener("error", () => { resolve(null); endedResolve(); }, { once: true });
      a.play().catch(() => { resolve(null); endedResolve(); });
    });
  })();
  return { started, ended };
}

/**
 * 설정의 말하기 속도(0.5~1.2, 기본 0.7)는 합성 음성 기준이다.
 * 녹음은 기본값 0.7을 1배로 맞춘다. 녹음을 늘이거나 줄이면(음높이 유지 처리) 휴대폰에서 소리가 거칠어지므로
 * 기본 속도에서는 원래 빠르기 그대로 재생한다.
 */
const recRate = (rate: number) => Math.min(1.2, Math.max(0.5, Math.round((rate / 0.7) * 100) / 100));

const sylKey = (pinyin: string, tone: number) => {
  // 儿化 음절(huār)은 r을 뺀 음절 녹음으로 읽는다
  return parseSyllable(pinyin).plain.replace("ü", "v") + String(tone);
};

/**
 * 단어를 음절 녹음으로 한 음절씩 또박또박 읽는다 (실제 읽는 성조로).
 * 경성은 1성 녹음을 작고 빠르게 붙인다. 녹음이 없는 음절이 있으면 false.
 */
export async function speakSyllables(py: string[], tones: number[], rate = 0.7): Promise<boolean> {
  await loadAudioIndex();
  const parts = py
    .map((p, i) => ({ p, t: tones[i] ?? 0 }))
    .filter(({ p }) => p !== "r")
    .map(({ p, t }) => ({ key: sylKey(p, t || 1), neutral: t === 0 }));
  if (!parts.length || parts.some((x) => !index?.s.has(x.key))) return false;
  const my = playId + 1;
  const r = recRate(rate);
  for (const [i, x] of parts.entries()) {
    if (i > 0 && playId !== my + i - 1) return true; // 다른 소리로 끊김
    const h = playUrl(`/audio/s/${x.key}.mp3`, x.neutral ? r * 1.5 : r, x.neutral ? 0.55 : 1);
    const d = await h.started;
    if (d === null) return i > 0;
    // 음절 녹음 끝의 여운은 건너뛰고 다음 음절으로
    if (i < parts.length - 1) await Promise.race([h.ended, new Promise((res) => setTimeout(res, d * 650))]);
  }
  return true;
}

/** 글자나 단어를 읽는다. 사람 녹음 → (단어) 음절 녹음 이어 읽기 → 합성 음성 순서. 돌려주는 값은 소리 길이(초, 대략). */
export async function speak(text: string, rate = 0.7): Promise<number> {
  await loadAudioIndex();
  const url = recordingUrl(text);
  if (url) {
    const d = await playUrl(url, recRate(rate)).started;
    if (d !== null) return d;
  }
  const lite = await loadLite();
  if ([...text].length > 1) {
    const w = lite.wordMap.get(text);
    if (w && (await speakSyllables(w.py, w.spoken, rate))) return w.py.length * 0.7;
    const extra = (await loadExtraPy())[text];
    if (extra) {
      const py = extra.split(" ");
      if (await speakSyllables(py, py.map((x) => (x === "r" ? 0 : Number(x.slice(-1)))), rate)) return py.length * 0.7;
    }
  }
  if (await chineseVoice()) return tts(text, rate);
  // 중국어 음성이 없으면 글자마다 대표 발음의 음절 녹음으로 (문장 부호 등은 건너뜀)
  const cs = [...text].map((ch) => lite.charMap.get(ch)).filter((c) => !!c);
  if (cs.length && (await speakSyllables(cs.map((c) => c.py), cs.map((c) => c.tone), rate))) return cs.length * 0.7;
  return 0;
}

/** 음절 하나를 정해진 성조로 읽는다 (예: "mā" 또는 "ma", 1). 녹음이 없으면 null. */
export async function playSyllable(pinyin: string, tone?: number, rate = 1): Promise<number | null> {
  await loadAudioIndex();
  const key = tone === undefined ? toNumbered(pinyin) : sylKey(pinyin, tone);
  if (!index?.s.has(key)) return null;
  return playUrl(`/audio/s/${key}.mp3`, rate).started;
}

export function syllableHasRecording(pinyin: string, tone: number): boolean {
  return !!index?.s.has(sylKey(pinyin, tone));
}
