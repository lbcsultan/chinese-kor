import { sentences } from "@/lib/data";
import { SentenceList, type SentenceItem } from "./SentenceList";

export const metadata = { title: "예문 입력" };

export default function TypingPage() {
  const items: SentenceItem[] = sentences.map((s) => ({
    id: s.id,
    title: s.title,
    theme: s.theme,
    zh: s.zh,
    ko: s.ko,
    rank: s.rank,
    words: s.tokens.filter((t) => t.py).length,
  }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">예문 입력</h1>
        <p className="text-ink-2">
          중국어 문장을 단어마다 <b>한글 발음 + 성조 숫자</b>로 쳐 보세요. 예: 你好 → <span className="font-semibold">니3하오3</span>{" "}
          (경성은 5). 병음(ni3hao3)으로 쳐도 됩니다.
        </p>
      </div>
      <SentenceList items={items} />
    </div>
  );
}
