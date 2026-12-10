"use client";

import { useEffect, useRef, useState } from "react";
import type HanziWriterType from "hanzi-writer";

/** 획순 애니메이션 (Hanzi Writer, 획 데이터는 Make Me a Hanzi / Arphic Public License) */
export function StrokeOrder({ char, size = 160 }: { char: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriterType | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<"animate" | "quiz">("animate");

  useEffect(() => {
    let cancelled = false;
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    import("hanzi-writer").then(({ default: HanziWriter }) => {
      if (cancelled) return;
      const color = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#1c1917";
      writer.current = HanziWriter.create(el, char, {
        width: size,
        height: size,
        padding: 8,
        strokeColor: color,
        radicalColor: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
        outlineColor: "rgba(128,128,128,0.25)",
        delayBetweenStrokes: 250,
        showCharacter: false,
        onLoadCharDataError: () => setFailed(true),
      });
      writer.current.loopCharacterAnimation();
    });
    return () => {
      cancelled = true;
    };
  }, [char, size]);

  const startQuiz = () => {
    setMode("quiz");
    writer.current?.cancelQuiz?.();
    writer.current?.quiz({ showHintAfterMisses: 2 });
  };
  const startAnim = () => {
    setMode("animate");
    writer.current?.cancelQuiz?.();
    writer.current?.loopCharacterAnimation();
  };

  if (failed) return <p className="text-sm text-ink-3">획순 데이터를 불러오지 못했어요 (인터넷 연결 필요).</p>;
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={ref}
        style={{ width: size, height: size }}
        className="rounded-xl border border-line bg-card [background-image:linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] [background-position:center] [background-size:50%_50%]"
      />
      <div className="flex gap-2 text-xs">
        <button onClick={startAnim} className={`rounded-full px-3 py-1 ${mode === "animate" ? "bg-ink text-paper" : "border border-line"}`}>
          획순 보기
        </button>
        <button onClick={startQuiz} className={`rounded-full px-3 py-1 ${mode === "quiz" ? "bg-ink text-paper" : "border border-line"}`}>
          따라 쓰기
        </button>
      </div>
    </div>
  );
}
