import Link from "next/link";
import { InstallGuide } from "@/components/Pwa";
import { Dashboard } from "./Dashboard";

export default function Home() {
  return (
    <div className="space-y-4">
      <Dashboard />

      <section className="rounded-2xl border border-line bg-card px-4 py-3">
        <h1 className="text-2xl font-bold leading-snug md:text-3xl">
          아는 한자로, 중국어를 더 빨리.
        </h1>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
          <Example s="学生" t="學生" ko="쉐" ko2="성" t1={2} t2={1} py="xuéshēng" mean="학생" />
          <Example s="中国" t="中國" ko="쭝" ko2="꿔" t1={1} t2={2} py="Zhōngguó" mean="중국" />
          <Example s="银行" t="銀行" ko="인" ko2="항" t1={2} t2={2} py="yínháng" mean="은행" />
        </div>
      </section>

      <InstallGuide compact />

      <section className="grid gap-4 md:grid-cols-3">
        <Column title="배우기" desc="매일 조금씩, 글자와 단어를 익혀요">
          <Tile href="/study" title="오늘 학습" desc="글자·단어·사자성어·지명을 원하는 곳부터" />
          <Tile href="/review" title="복습" desc="잊을 때쯤 다시 나오는 간격 반복" />
          <Tile href="/tones" title="성조 훈련" desc="소리를 듣고 성조 색 맞히기" />
        </Column>
        <Column title="문장 입력" desc="배운 글자로 실제 문장을 쳐 봐요">
          <Tile href="/typing" title="문장 300개" desc="인사·음식·교통 등 주제별, 쉬움부터 어려움까지" />
          <Tile href="/typing" title="한글 + 성조 숫자" desc="你好 → 니3하오3, 병음(ni3hao3)도 돼요" />
          <Tile href="/typing" title="3가지 모드" desc="따라 치기, 보고 치기, 뜻 보고 조립" />
          <Tile href="/typing/free" title="자유 입력" desc="내가 쓰고 싶은 문장을 한글 발음으로 쳐서 한자로" />
        </Column>
        <Column title="알아보기" desc="중국어와 간체자의 원리">
          <Tile href="/words" title="단어 목록" desc="HSK 급수별 단어와 사자성어" />
          <Tile href="/places" title="지명·나라" desc="중국의 성과 도시, 세계 나라 이름" />
          <Tile href="/guide" title="기초 가이드" desc="병음, 성조, 간체자의 원리부터 차근차근" />
          <Tile href="/guide/simplified" title="간체자 만드는 방법" desc="부수 간화부터 동음 대체까지 9가지" />
          <Tile href="/tricky" title="헷갈리는 간체자" desc="后·发·面처럼 정자로 짐작하기 어려운 글자" />
          <Tile href="/collections/china-only" title="낯선 상용자" desc="你·吗·找처럼 한국에선 안 쓰는 중국어 상용자" />
          <Tile href="/collections/sound" title="소리를 적는 한자" desc="吗·呢·吧, 咖啡, 氧처럼 소리를 나타내는 글자" />
        </Column>
      </section>
    </div>
  );
}

function Example({ s, t, ko, ko2, t1, t2, py, mean }: { s: string; t: string; ko: string; ko2: string; t1: number; t2: number; py: string; mean: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-paper px-3 py-1.5">
      <span className="hanzi text-5xl" lang="zh-CN">{s}</span>
      <div className="leading-tight">
        <p className="text-2xl font-bold">
          <span className={`tone-${t1}`}>{ko}</span>
          <span className={`tone-${t2} ${t2 === 0 ? "text-base font-normal" : ""}`}>{ko2}</span>
        </p>
        <p className="text-sm text-ink-2">{py}</p>
        <p>
          <span className="hanja" lang="ko">{t}</span> {mean}
        </p>
      </div>
    </div>
  );
}

function Column({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="px-1">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-sm text-ink-3">{desc}</p>
      </div>
      <div className="grid gap-1.5">{children}</div>
    </div>
  );
}

function Tile({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <Link href={href} className="rounded-xl border border-line bg-card px-4 py-2 hover:border-ink-3">
      <p className="text-lg font-bold leading-snug">{title} →</p>
      <p className="text-sm text-ink-2">{desc}</p>
    </Link>
  );
}
