"use client";

import { DECK_GROUPS, DECK_LABEL, type Deck } from "@/lib/decks";

export const chip = (on: boolean) => `rounded-full px-3.5 py-1.5 ${on ? "bg-ink text-paper" : "border border-line bg-card"}`;

/** 배울 묶음 고르기: 글자 / 급수별 단어 / 분류별 단어 / 전문용어를 먼저 고르고, 그 안에서 묶음을 고른다 */
export function DeckPicker({ deck, onPick }: { deck: Deck; onPick: (d: Deck) => void }) {
  const group = DECK_GROUPS.find((g) => g.decks.includes(deck)) ?? DECK_GROUPS[0];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 rounded-xl bg-line/60 p-1">
        {DECK_GROUPS.map((g) => (
          <button
            key={g.label}
            onClick={() => g !== group && onPick(g.decks[0])}
            aria-pressed={g === group}
            className={`whitespace-nowrap rounded-lg py-2 font-semibold ${g === group ? "bg-card shadow-sm" : "text-ink-2"}`}
          >
            {g.label}
          </button>
        ))}
      </div>
      {group.decks.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {group.decks.map((d) => (
            <button key={d} onClick={() => onPick(d)} aria-pressed={deck === d} className={chip(deck === d)}>
              {DECK_LABEL[d].replace("HSK ", "")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
