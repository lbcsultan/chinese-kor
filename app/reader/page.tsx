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
        <p className="mt-2 break-keep rounded-xl bg-accent-soft px-3 py-2 text-sm leading-relaxed">
          <b>공부용으로만 써 주세요.</b> 번역기가 아니라 앱에 등록된 단어 뜻을 한국어 순서로 늘어놓은 것이에요. 사람 이름이나 새말처럼 등록되지 않은
          단어가 있거나 문장이 길면 뜻이 틀릴 수 있어요. 중요한 내용은 파파고 같은 번역 서비스로 확인하세요.
        </p>
      </div>
      <Reader known={sentences.map((s) => [s.zh, s.ko])} />
    </div>
  );
}
