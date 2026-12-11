import { Reader } from "./Reader";

export const metadata = { title: "문장 풀이" };

export default function ReaderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">문장 풀이</h1>
        <p className="text-ink-2">
          아무 중국어 문장이나 넣으면 단어로 나눠서 <b>한글 발음</b>과 <b>단어 뜻</b>을 보여 줘요. 단어를 누르면 소리를 들을 수 있어요.
        </p>
      </div>
      <Reader />
    </div>
  );
}
