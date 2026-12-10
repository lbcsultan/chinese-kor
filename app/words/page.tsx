import { WordBrowser } from "./WordBrowser";

export const metadata = { title: "단어" };

export default function WordsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">자주 쓰는 단어</h1>
        <p className="text-sm text-ink-2">
          HSK 3.0 1~6급 단어를 빈도순으로. 한국 한자어와 같은 단어는 한국식 한자음을 함께 보여 줘요. 한국어 뜻은 1~3급부터 채우는 중이에요.
        </p>
      </div>
      <WordBrowser />
    </div>
  );
}
