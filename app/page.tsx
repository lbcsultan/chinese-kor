import Link from "next/link";
import { MENU } from "@/lib/menu";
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

      {MENU.map((g) => (
        <section key={g.key} className="space-y-1.5">
          <h2 className="px-1 text-xl font-bold">
            {g.label} <span className="break-keep text-base font-normal text-ink-2">{g.desc}</span>
          </h2>
          <div className={`grid gap-1.5 ${g.items.length === 1 ? "" : "grid-cols-2"} ${g.items.length === 3 ? "md:grid-cols-3" : g.items.length === 4 ? "md:grid-cols-4" : ""}`}>
            {g.items.map((it, i) => (
              <Link key={it.href} href={it.href} className={`rounded-xl border border-line bg-card px-3 py-2 hover:border-ink-3 ${g.items.length === 3 && i === 2 ? "max-md:col-span-2" : ""}`}>
                <p className="break-keep text-lg font-bold leading-snug">{it.label}</p>
                <p className="break-keep text-sm leading-snug text-ink-2">{it.desc}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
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
