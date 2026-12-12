"use client";

import { Pron } from "@/components/Pron";
import { InstallGuide } from "@/components/Pwa";
import { useSettings, type Settings } from "@/components/settings";
import { resetProgress } from "@/lib/progress";
import { speak } from "@/lib/speech";

const SAMPLE = { py: ["zhōng", "guó"], tones: [1, 2] as const };
const SAMPLE2 = { py: ["běi", "jīng"], tones: [3, 1] as const };

function Option<T extends string | number>({
  value, current, onPick, children,
}: { value: T; current: T; onPick: (v: T) => void; children: React.ReactNode }) {
  return (
    <button
      onClick={() => onPick(value)}
      className={`rounded-xl border-2 p-3 text-left ${current === value ? "border-ink bg-card" : "border-line"}`}
    >
      {children}
    </button>
  );
}

export default function SettingsPage() {
  const { settings, update } = useSettings();
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => update({ [k]: v } as Partial<Settings>);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold">설정</h1>

      <section className="space-y-3">
        <h2 className="font-bold">발음 표시 단계</h2>
        <p className="text-sm text-ink-2">처음엔 한글 발음만 보다가, 익숙해질수록 병음으로 넘어가요. 자동은 글자마다 맞힌 횟수에 따라 바뀝니다.</p>
        <div className="grid gap-2 sm:grid-cols-5">
          {(["auto", 1, 2, 3, 4] as const).map((s) => (
            <Option key={s} value={s} current={settings.stage} onPick={set("stage")}>
              <p className="text-sm font-bold">{s === "auto" ? "자동" : s === 1 ? "한글" : s === 2 ? "한글+병음" : s === 3 ? "병음(눌러 한글)" : "병음만"}</p>
              <div className="mt-2 flex justify-center">
                {s === "auto" ? <span className="text-xs text-ink-3">숙련도에 따라</span> : <Pron py={SAMPLE.py} tones={[...SAMPLE.tones]} forceStage={s} size="sm" />}
              </div>
            </Option>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">한글 발음 표기 방식</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <Option value="learner" current={settings.hangulStyle} onPick={set("hangulStyle")}>
            <p className="font-bold">학습용 (기본)</p>
            <p className="text-xs text-ink-2">b·d·g·j·zh를 된소리(ㅃ ㄸ ㄲ ㅉ)로 적어 실제 소리에 더 가깝게</p>
            <p className="mt-2 text-lg">
              <span className="tone-1">쭝</span><span className="tone-2">꿔</span> · <span className="tone-3">뻬이</span><span className="tone-1">찡</span>
            </p>
          </Option>
          <Option value="standard" current={settings.hangulStyle} onPick={set("hangulStyle")}>
            <p className="font-bold">외래어 표기법</p>
            <p className="text-xs text-ink-2">국립국어원 중국어 표기법 그대로 (신문·지도에서 보는 표기)</p>
            <p className="mt-2 text-lg">
              <span className="tone-1">중</span><span className="tone-2">궈</span> · <span className="tone-3">베이</span><span className="tone-1">징</span>
            </p>
          </Option>
        </div>
        <button onClick={() => speak("中国，北京", settings.speechRate)} className="text-sm underline">실제 소리 들어 보기</button>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">성조 색</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["default", "colorblind"] as const).map((p) => (
            <Option key={p} value={p} current={settings.palette} onPick={set("palette")}>
              <p className="font-bold">{p === "default" ? "기본" : "색약 친화"}</p>
              <div data-palette={p} className="mt-2 flex gap-1.5">
                {[1, 2, 3, 4, 0].map((t) => (
                  <span key={t} className={`bg-tone-${t} flex h-9 flex-1 items-center justify-center rounded-md text-xs font-bold text-white`}>
                    {t === 0 ? "경성" : `${t}성`}
                  </span>
                ))}
              </div>
            </Option>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={settings.toneMarks} onChange={(e) => update({ toneMarks: e.target.checked })} />
          색과 함께 성조 기호(‾ ↗ ⌄ ↘) 표시
        </label>
        <div className="flex justify-center rounded-xl bg-card p-3">
          <Pron py={SAMPLE2.py} tones={[...SAMPLE2.tones]} forceStage={2} size="lg" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">읽기 속도</h2>
        <input
          type="range" min={0.5} max={1.2} step={0.1} value={settings.speechRate}
          onChange={(e) => update({ speechRate: Number(e.target.value) })}
          className="w-full"
        />
        <p className="text-sm text-ink-2">
          {settings.speechRate.toFixed(1)}배 ·{" "}
          <button onClick={() => speak("你好，我是学生。", settings.speechRate)} className="underline">들어 보기</button>
        </p>
        <p className="text-xs text-ink-3">발음은 브라우저의 중국어 음성을 사용해요. 기기에 따라 음질이 다를 수 있어요.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">퀴즈</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={settings.quizTyping} onChange={(e) => update({ quizTyping: e.target.checked })} />
          발음을 직접 치는 문제 섞기 (한글+성조 숫자 쉐2, 병음 xue2·xué)
        </label>
        <p className="text-xs text-ink-3">끄면 보기를 고르는 문제만 나와요. 이미 만든 퀴즈에는 다음 퀴즈부터 적용돼요.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">앱으로 설치</h2>
        <InstallGuide />
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">학습 기록</h2>
        <p className="text-sm text-ink-2">학습 기록은 이 브라우저에만 저장돼요.</p>
        <button
          onClick={() => confirm("학습 기록을 모두 지울까요? 되돌릴 수 없어요.") && resetProgress()}
          className="rounded-xl border border-tone-1 px-4 py-2 text-sm tone-1"
        >
          학습 기록 초기화
        </button>
      </section>
    </div>
  );
}
