import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { BottomTabs, Nav } from "@/components/Nav";
import { RegisterServiceWorker } from "@/components/Pwa";
import { SettingsProvider } from "@/components/settings";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "중국어 첫걸음 · 한글로 배우는 중국어", template: "%s · 중국어 첫걸음" },
  description: "아는 한자로 간체자·단어를 익히고, 한글 발음과 성조 숫자로 문장을 쳐 보며 배우는 중국어 학습 앱",
  applicationName: "중국어 첫걸음",
  appleWebApp: { capable: true, title: "중국어 첫걸음", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#b42318",
  // 휴대폰 자판이 올라오면 화면을 줄여서, 화면 아래에 붙인 입력 영역(성조 버튼 등)이 자판에 가려지지 않게 (안드로이드 크롬)
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <RegisterServiceWorker />
        <SettingsProvider>
          <Nav />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
          <footer className="border-t border-line py-6 text-center text-xs text-ink-3">
            <p>
              데이터 출처: HSK 3.0 목록, Unicode Unihan, libhangul 한자 사전, wordfreq, CC-CEDICT, audio-cmn 녹음, Make Me a Hanzi ·{" "}
              <Link href="/about" className="underline">
                출처와 라이선스
              </Link>
            </p>
          </footer>
          <BottomTabs />
        </SettingsProvider>
      </body>
    </html>
  );
}
