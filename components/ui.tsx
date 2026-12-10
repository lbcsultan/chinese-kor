"use client";

import { speak, speakSyllables } from "@/lib/speech";
import { useSettings } from "./settings";

/** syllables 를 주면 한 음절씩 또박또박(음절 녹음) 읽는다 */
export function SpeakButton({
  text,
  label,
  className = "",
  syllables,
}: {
  text: string;
  label?: string;
  className?: string;
  syllables?: { py: string[]; tones: number[] };
}) {
  const { settings } = useSettings();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (syllables) {
          void speakSyllables(syllables.py, syllables.tones, settings.speechRate).then((ok) => {
            if (!ok) void speak(text, settings.speechRate);
          });
        } else {
          void speak(text, settings.speechRate);
        }
      }}
      className={`inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-sm text-ink-2 hover:border-ink-3 hover:text-ink active:scale-95 ${className}`}
      aria-label={`${text} 발음 듣기`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M19 5a10 10 0 0 1 0 14" />
      </svg>
      {label}
    </button>
  );
}
