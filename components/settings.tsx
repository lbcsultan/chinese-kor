"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import type { Deck } from "@/lib/decks";
import type { HangulStyle } from "@/lib/pinyin";

/**
 * 발음 표시 단계
 * 1: 한글만  2: 한글 + 병음  3: 병음 (한글은 눌러서 보기)  4: 병음만
 * "auto": 글자별 숙련도에 따라 자동
 */
export type PronStage = 1 | 2 | 3 | 4;

export interface Settings {
  stage: PronStage | "auto";
  hangulStyle: HangulStyle;
  palette: "default" | "colorblind";
  toneMarks: boolean; // 색과 함께 성조 기호(‾ ↗ ⌄ ↘) 표시
  /** 문장 입력 모드: 따라 치기, 보고 치기(발음 숨김), 조립하기(한국어 뜻만) */
  typingMode: "follow" | "recall" | "compose";
  /** 문장 입력: 성조 없이 연습 (발음만 맞으면 넘어가고 정답 성조를 보여 줌) */
  typingNoTone: boolean;
  /** 문장 입력: 한글 발음으로 칠지 병음으로 칠지 */
  typingInput: "hangul" | "pinyin";
  /** 퀴즈: 발음을 직접 치는 문제(성조 입력)를 섞기 */
  quizTyping: boolean;
  /** 자유 입력: 성조 숫자 없이 고르면 성조까지 친 모양을 알려 주기 */
  freeToneHint: boolean;
  /** 배우기: 고른 묶음, 한 뭉치의 개수, 묶음마다 지금 위치(몇 번째 항목부터인지) */
  studyDeck: Deck;
  studySize: number;
  /** 퀴즈 화면에서 고른 묶음 */
  quizDeck: Deck;
  studyPos: Partial<Record<Deck, number>>;
}

const DEFAULTS: Settings = {
  stage: "auto",
  hangulStyle: "learner",
  palette: "default",
  toneMarks: false,
  typingMode: "follow",
  typingNoTone: false,
  typingInput: "hangul",
  freeToneHint: false,
  quizTyping: true,
  studyDeck: "chars",
  studySize: 5,
  quizDeck: "chars",
  studyPos: {},
};

const KEY = "lc.settings.v1";
const listeners = new Set<() => void>();
let cache: Settings | null = null;
let cacheRaw: string | null = null;

function read(): Settings {
  if (typeof window === "undefined") return DEFAULTS;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cacheRaw && cache) return cache;
  cacheRaw = raw;
  try {
    const saved = raw ? JSON.parse(raw) : {};
    cache = { ...DEFAULTS, ...saved };
  } catch {
    cache = DEFAULTS;
  }
  return cache!;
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

const Ctx = createContext<{ settings: Settings; update: (p: Partial<Settings>) => void }>({
  settings: DEFAULTS,
  update: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const settings = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  const update = useCallback((p: Partial<Settings>) => {
    window.localStorage.setItem(KEY, JSON.stringify({ ...read(), ...p, rv: 2 }));
    listeners.forEach((l) => l());
  }, []);

  useEffect(() => {
    document.documentElement.dataset.palette = settings.palette;
  }, [settings.palette]);

  return <Ctx.Provider value={{ settings, update }}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
