import { sentences } from "@/lib/data";
import { Reader } from "./Reader";

export const metadata = { title: "문장 해석" };

export default function ReaderPage() {
  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold">문장 해석</h1>
        <p className="text-ink-2">
          중국어 문장을 넣으면 <b>발음</b>과 <b>한국어 어순 풀이</b>, 단어 뜻을 보여 줘요.
        </p>
      </div>
      <Reader known={sentences.map((s) => [s.zh, s.ko])} />
    </div>
  );
}
