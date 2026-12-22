"use client";

import { speak, useHasRecording } from "@/lib/speech";

/** 발음 듣기 버튼. 사람 녹음이 있는 글자·단어에만 나온다 */
export function SpeakButton({ text, label, className = "" }: { text: string; label?: string; className?: string }) {
  const ok = useHasRecording(text);
  if (!ok) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        void speak(text);
      }}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5 text-sm text-ink-2 hover:border-ink-3 hover:text-ink active:scale-95 ${className}`}
      aria-label={`${text} 발음 듣기`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M19 5a10 10 0 0 1 0 14" />
      </svg>
      {label}
    </button>
  );
}
