"use client";

import { useEffect, useState } from "react";
import type { CharLite, WordLite } from "./types";

export interface CharLiteEx extends CharLite {
  ex: string[];
}

export interface LiteData {
  chars: CharLiteEx[];
  words: WordLite[];
  charMap: Map<string, CharLiteEx>;
  wordMap: Map<string, WordLite>;
}

let promise: Promise<LiteData> | null = null;

export function loadLite(): Promise<LiteData> {
  promise ??= Promise.all([
    fetch("/data/chars-lite.json").then((r) => r.json() as Promise<CharLiteEx[]>),
    fetch("/data/words-lite.json").then((r) => r.json() as Promise<WordLite[]>),
  ]).then(([chars, words]) => ({
    chars,
    words,
    charMap: new Map(chars.map((c) => [c.s, c])),
    wordMap: new Map(words.map((w) => [w.s, w])),
  }));
  return promise;
}

export function useLite(): LiteData | null {
  const [data, setData] = useState<LiteData | null>(null);
  useEffect(() => {
    let alive = true;
    loadLite().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return data;
}
