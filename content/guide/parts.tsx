"use client";

import { useState } from "react";
import { Pron } from "@/components/Pron";
import { SpeakButton } from "@/components/ui";
import type { Tone } from "@/lib/pinyin";

/** 가이드 본문에서 쓰는 작은 부품들 */

export function Say({ zh, py, tones, ko }: { zh: string; py: string[]; tones: Tone[]; ko?: string }) {
  return (
    <span className="mx-1 inline-flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-1.5 align-middle">
      <span className="hanzi text-2xl" lang="zh-CN">{zh}</span>
      <Pron py={py} tones={tones} forceStage={2} size="sm" />
      {ko && <span className="text-sm text-ink-2">{ko}</span>}
      <SpeakButton text={zh} />
    </span>
  );
}

export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>{head.map((h) => <th key={h} className="border-b-2 border-line px-3 py-2 text-left">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-line px-3 py-2 align-middle">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Tip({ children }: { children: React.ReactNode }) {
  return <div className="my-4 rounded-xl bg-accent-soft p-4 text-sm">{children}</div>;
}

export interface CheckItem {
  q: string;
  choices: string[];
  answer: number;
  why?: string;
}

/** 페이지 끝 확인 문제 */
export function Check({ items }: { items: CheckItem[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <div className="mt-10 space-y-4 rounded-2xl border border-line bg-card p-5">
      <h2 className="text-lg font-bold">확인 문제</h2>
      {items.map((it, i) => {
        const p = picked[i];
        return (
          <div key={i}>
            <p className="font-medium">{i + 1}. {it.q}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {it.choices.map((c, j) => {
                const state = p === undefined ? "border-line" : j === it.answer ? "border-tone-2 bg-tone-2/10" : j === p ? "border-tone-1 bg-tone-1/10" : "border-line opacity-50";
                return (
                  <button key={j} onClick={() => p === undefined && setPicked({ ...picked, [i]: j })} className={`rounded-lg border-2 px-3 py-1.5 text-sm ${state}`}>
                    {c}
                  </button>
                );
              })}
            </div>
            {p !== undefined && it.why && <p className="mt-1 text-sm text-ink-2">{it.why}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function ToneSwatches() {
  const tones: { t: Tone; name: string; desc: string; mark: string; ex: string; py: string }[] = [
    { t: 1, name: "1성", desc: "높고 평평하게 쭉", mark: "‾", ex: "妈", py: "mā" },
    { t: 2, name: "2성", desc: "아래에서 위로 올라감 (\"응?\" 하고 되물을 때처럼)", mark: "↗", ex: "麻", py: "má" },
    { t: 3, name: "3성", desc: "낮게 깔았다가 살짝 올림 (말 중간에선 낮게만)", mark: "⌄", ex: "马", py: "mǎ" },
    { t: 4, name: "4성", desc: "위에서 아래로 뚝 떨어짐 (\"야!\" 하고 부를 때처럼)", mark: "↘", ex: "骂", py: "mà" },
    { t: 0, name: "경성", desc: "짧고 가볍게, 앞 음절에 붙여서", mark: "·", ex: "吗", py: "ma" },
  ];
  return (
    <div className="my-4 grid gap-2 sm:grid-cols-5">
      {tones.map((x) => (
        <div key={x.t} className="rounded-xl border border-line bg-card p-3 text-center">
          <div className={`bg-tone-${x.t} mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full text-xl text-white`}>{x.mark}</div>
          <p className={`font-bold tone-${x.t}`}>{x.name}</p>
          <p className="text-xs text-ink-2">{x.desc}</p>
          <div className="mt-2 flex items-center justify-center gap-1">
            <span className="hanzi text-xl" lang="zh-CN">{x.ex}</span>
            <span className={`tone-${x.t}`}>{x.py}</span>
            <SpeakButton text={x.ex} />
          </div>
        </div>
      ))}
    </div>
  );
}
