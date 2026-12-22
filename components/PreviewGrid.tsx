"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface PreviewItem {
  key: string;
  href: string;
  /** 읽어 주는 이름 (화면 낭독기) */
  label: string;
  tile: React.ReactNode;
}

const POP_WIDTH = 384;

type Open = { i: number; mode: "sheet" } | { i: number; mode: "hover"; left: number; top?: number; bottom?: number };

/**
 * 카드 격자. 마우스를 올리면(또는 키보드로 옮기면) 옆에 상세 정보가 뜨고, 누르면 상세 페이지로 간다.
 * 손가락으로 누르면 화면 아래에 상세 정보가 올라오고, 거기서 앞뒤로 넘기거나 상세 페이지로 갈 수 있다.
 */
export function PreviewGrid({
  items, preview, className,
}: {
  items: PreviewItem[];
  preview: (key: string) => React.ReactNode;
  className: string;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const touch = useRef(false);

  const hover = (i: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(document.documentElement.clientWidth - POP_WIDTH - 8, r.left + r.width / 2 - POP_WIDTH / 2));
    const below = r.top + r.height / 2 < window.innerHeight / 2;
    setOpen({ i, mode: "hover", left, ...(below ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }) });
  };
  const closeHover = () => setOpen((o) => (o?.mode === "hover" ? null : o));

  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onScroll = () => setOpen((o) => (o?.mode === "hover" ? null : o));
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [isOpen]);

  const item = open ? items[open.i] : undefined;

  return (
    <>
      <ul className={className}>
        {items.map((it, i) => (
          <li key={it.key} className="min-w-0">
            <Link
              href={it.href}
              prefetch={false}
              aria-label={it.label}
              onPointerEnter={(e) => e.pointerType === "mouse" && hover(i, e.currentTarget)}
              onPointerLeave={closeHover}
              onPointerDown={(e) => {
                touch.current = e.pointerType !== "mouse";
              }}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && hover(i, e.currentTarget)}
              onBlur={closeHover}
              onClick={(e) => {
                // detail 0: 키보드로 누름 → 바로 이동
                if (!touch.current || e.detail === 0) return;
                e.preventDefault();
                setOpen({ i, mode: "sheet" });
              }}
              className="relative flex h-full flex-col items-center justify-center rounded-xl border border-line bg-card px-1 py-1.5 text-center hover:border-ink focus-visible:border-ink"
            >
              {it.tile}
            </Link>
          </li>
        ))}
      </ul>

      {open?.mode === "hover" && item && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-40 rounded-2xl border border-ink-3 bg-card p-3 shadow-2xl"
          style={{ width: POP_WIDTH, maxWidth: "calc(100vw - 16px)", left: open.left, top: open.top, bottom: open.bottom }}
        >
          {preview(item.key)}
        </div>
      )}

      {open?.mode === "sheet" && item && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={() => setOpen(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={item.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl bg-card p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          >
            {preview(item.key)}
            <div className="mt-3 grid grid-cols-[1fr_1fr_2fr_1fr] gap-2">
              <button
                onClick={() => setOpen({ i: open.i - 1, mode: "sheet" })}
                disabled={open.i === 0}
                aria-label="이전"
                className="rounded-xl border border-line py-3 text-lg disabled:opacity-30"
              >
                ←
              </button>
              <button
                onClick={() => setOpen({ i: open.i + 1, mode: "sheet" })}
                disabled={open.i + 1 >= items.length}
                aria-label="다음"
                className="rounded-xl border border-line py-3 text-lg disabled:opacity-30"
              >
                →
              </button>
              <Link href={item.href} className="rounded-xl bg-ink py-3 text-center font-semibold text-paper">
                자세히
              </Link>
              <button onClick={() => setOpen(null)} className="rounded-xl border border-line py-3">
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
