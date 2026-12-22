"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { isDue, useNow, useProgress } from "@/lib/progress";

type Item = { href: string; label: string };
/** direct: 맨 위 메뉴에서 펼침 없이 바로 이동 (묶음 안 탭 줄은 그대로) */
type Group = { key: "learn" | "typing" | "explore"; label: string; short: string; href: string; items: Item[]; direct?: boolean };

/** 메뉴: 왼쪽 매일 하는 공부, 가운데 문장 입력, 오른쪽 설명·자료 */
export const GROUPS: Group[] = [
  {
    key: "learn",
    label: "배우기",
    short: "배우기",
    href: "/study",
    items: [
      { href: "/study", label: "오늘 학습" },
      { href: "/review", label: "복습" },
      { href: "/tones", label: "성조 훈련" },
    ],
  },
  {
    key: "typing",
    label: "문장 입력",
    short: "문장",
    href: "/typing",
    direct: true,
    items: [
      { href: "/typing", label: "문장 연습" },
      { href: "/typing/free", label: "자유 입력" },
      { href: "/reader", label: "문장 풀이" },
    ],
  },
  {
    key: "explore",
    label: "알아보기",
    short: "알아보기",
    href: "/guide",
    items: [
      { href: "/guide", label: "기초 가이드" },
      { href: "/chars", label: "글자 목록" },
      { href: "/words", label: "단어 목록" },
      { href: "/places", label: "지명·나라" },
      { href: "/tricky", label: "헷갈리는 간체자" },
      { href: "/collections", label: "한자 모음" },
    ],
  },
];

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");
/** 묶음 안에서 지금 화면에 맞는 항목: 가장 길게 맞는 주소 (/typing/free 는 문장 연습이 아니라 자유 입력) */
const activeItem = (path: string, items: Item[]) =>
  items.filter((it) => isActive(path, it.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
const groupOf = (path: string) => GROUPS.find((g) => isActive(path, g.href) || g.items.some((it) => isActive(path, it.href)));

/** 복습할 개수 (배우기 메뉴에 표시) */
function useDueCount() {
  const progress = useProgress();
  const now = useNow();
  return useMemo(() => Object.values(progress.items).filter((p) => isDue(p, now)).length, [progress, now]);
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="ml-1 inline-block min-w-5 rounded-full bg-accent px-1.5 text-center text-xs font-bold leading-5 text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Nav() {
  const path = usePathname();
  const group = groupOf(path);
  const due = useDueCount();
  // 좁은 화면에서 지금 탭이 옆으로 가려지지 않게
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (el && tabs.current) tabs.current.scrollLeft = el.offsetLeft - (tabs.current.clientWidth - el.offsetWidth) / 2;
  }, [path]);

  return (
    <header className="z-20 border-b md:sticky md:top-0 border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
        <Link href="/" className="mr-2 flex shrink-0 items-baseline gap-1.5 font-bold">
          <span className="hanzi text-xl text-accent" lang="zh-CN">
            中
          </span>
          <span className="text-sm">중국어 첫걸음</span>
        </Link>

        <nav className="hidden flex-1 items-center justify-center gap-1 text-sm md:flex">
          {GROUPS.map((g) =>
            g.items.length && !g.direct ? (
              <Dropdown key={g.key} group={g} active={group?.key === g.key} path={path} due={g.key === "learn" ? due : 0} />
            ) : (
              <Link
                key={g.key}
                href={g.href}
                className={`rounded-full px-4 py-1.5 font-semibold ${group?.key === g.key ? "bg-ink text-paper" : "text-ink hover:bg-line/60"}`}
              >
                {g.label}
              </Link>
            ),
          )}
        </nav>

        <Link
          href="/settings"
          aria-label="설정"
          title="설정"
          className={`ml-auto rounded-full p-2 md:ml-0 ${isActive(path, "/settings") ? "bg-ink text-paper" : "text-ink-2 hover:bg-line/60"}`}
        >
          <GearIcon />
        </Link>
      </div>

      {group && group.items.length > 0 && (
        <div className="border-t border-line/60">
          <nav ref={tabs} className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 py-1 text-sm [scrollbar-width:none]">
            {group.items.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                aria-current={activeItem(path, group.items) === it.href ? "page" : undefined}
                className={`shrink-0 rounded-full px-3 py-1 ${activeItem(path, group.items) === it.href ? "bg-ink text-paper" : "text-ink-2 hover:bg-line/60"}`}
              >
                {it.label}
                {it.href === "/review" && <Badge n={due} />}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

function Dropdown({ group, active, path, due }: { group: Group; active: boolean; path: string; due: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`rounded-full px-4 py-1.5 font-semibold ${active ? "bg-ink text-paper" : "text-ink hover:bg-line/60"}`}
      >
        {group.label}
        <Badge n={due} />
        <span className="ml-1 text-xs opacity-60">▾</span>
      </button>
      {open && (
        <div className="absolute left-1/2 top-full mt-2 w-48 -translate-x-1/2 rounded-2xl border border-line bg-card p-1.5 shadow-lg">
          {group.items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              onClick={() => setOpen(false)}
              className={`flex items-center rounded-xl px-3 py-2 ${activeItem(path, group.items) === it.href ? "bg-line/60 font-semibold" : "hover:bg-line/40"}`}
            >
              {it.label}
              {it.href === "/review" && <Badge n={due} />}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** 모바일 아래 탭바 (문장을 치는 화면에선 입력창이 아래에 있으므로 숨김) */
export function BottomTabs() {
  const path = usePathname();
  const group = groupOf(path);
  const due = useDueCount();
  if (/^\/typing\/[^/]+/.test(path)) return null;

  const tabs = [
    { key: "home", label: "홈", href: "/", active: path === "/", icon: <HomeIcon /> },
    ...GROUPS.map((g) => ({
      key: g.key,
      label: g.short,
      href: g.href,
      active: group?.key === g.key,
      icon: g.key === "learn" ? <BookIcon /> : g.key === "typing" ? <KeyboardIcon /> : <CompassIcon />,
    })),
  ];

  return (
    <>
      <div className="h-16 md:hidden" aria-hidden />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              className={`relative flex flex-col items-center gap-0.5 py-2 text-xs ${t.active ? "font-semibold text-accent" : "text-ink-2"}`}
            >
              {t.icon}
              {t.label}
              {t.key === "learn" && due > 0 && (
                <span className="absolute right-[calc(50%-20px)] top-1 h-2 w-2 rounded-full bg-accent" aria-label={`복습 ${due}개`} />
              )}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}

const svg = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function GearIcon() {
  return (
    <svg {...svg} width={20} height={20} aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}
function HomeIcon() {
  return (
    <svg {...svg} aria-hidden>
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}
function BookIcon() {
  return (
    <svg {...svg} aria-hidden>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" />
      <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
    </svg>
  );
}
function KeyboardIcon() {
  return (
    <svg {...svg} aria-hidden>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
    </svg>
  );
}
function CompassIcon() {
  return (
    <svg {...svg} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </svg>
  );
}
