"use client";

import Image from "next/image";
import { useEffect, useSyncExternalStore } from "react";

/** 배포(production)에서만 서비스 워커 등록. 개발 중에는 캐시가 헷갈리게 하므로 등록하지 않는다. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // 같은 주소(localhost:3000)에서 배포 빌드를 돌렸을 때 등록된 서비스 워커가 남아 있으면
      // 개발 중에도 옛 JS를 캐시에서 내주므로, 개발 모드에서는 지우고 캐시도 비운 뒤 새로 불러온다
      void (async () => {
        const regs = await navigator.serviceWorker.getRegistrations();
        if (regs.length === 0) return;
        await Promise.all(regs.map((r) => r.unregister()));
        if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k);
        location.reload();
      })().catch(() => {});
      return;
    }
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

// ---- 설치 안내 ----
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // 브라우저 기본 안내 대신 우리 버튼으로
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    notify();
  });
}

type InstallState = "server" | "installed" | "android" | "ios" | "other";

function snapshot(): InstallState {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (installed || standalone) return "installed";
  if (deferred) return "android";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "other";
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, snapshot, () => "server");
}

/** 홈 화면에 설치하는 방법 안내 (이미 설치해서 앱으로 열었으면 숨김) */
export function InstallGuide({ compact = false }: { compact?: boolean }) {
  const state = useInstallState();
  if (state === "server" || state === "installed") return null;
  if (compact && state === "other") return null;

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Image src="/icons/icon-192.png" alt="" width={40} height={40} className="rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">휴대폰 홈 화면에 앱으로 설치하기</p>
          <p className="text-sm text-ink-2">설치하면 주소창 없이 앱처럼 열리고, 한 번 본 화면과 들어 본 발음은 인터넷이 없어도 쓸 수 있어요.</p>
        </div>
        {state === "android" && (
          <button
            onClick={async () => {
              if (!deferred) return;
              await deferred.prompt();
              await deferred.userChoice;
              deferred = null;
              notify();
            }}
            className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white"
          >
            앱 설치
          </button>
        )}
      </div>
      {state === "ios" && (
        <ol className="mt-3 list-decimal space-y-1 pl-6 text-sm">
          <li>Safari로 이 사이트를 열어 주세요 (다른 브라우저에서는 안 될 수 있어요).</li>
          <li>
            아래쪽(아이패드는 위쪽)의 <b>공유 버튼</b>
            <svg className="mx-1 inline h-4 w-4 align-[-2px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="공유">
              <path d="M12 3v12M8 7l4-4 4 4" />
              <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
            </svg>
            을 누르세요.
          </li>
          <li>
            <b>홈 화면에 추가</b>를 누르고 <b>추가</b>를 누르면 끝이에요.
          </li>
        </ol>
      )}
      {state === "other" && (
        <ul className="mt-3 list-disc space-y-1 pl-6 text-sm">
          <li>안드로이드: Chrome으로 열고 오른쪽 위 ⋮ 메뉴에서 <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>.</li>
          <li>아이폰·아이패드: Safari로 열고 공유 버튼 → <b>홈 화면에 추가</b>.</li>
          <li>컴퓨터: Chrome·Edge 주소창 오른쪽의 설치 아이콘.</li>
        </ul>
      )}
    </div>
  );
}
