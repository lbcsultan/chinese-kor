import { WordBrowser } from "./WordBrowser";

export const metadata = { title: "급수별 단어" };

export default function WordsPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">
        급수별 단어 <span className="text-base font-normal text-ink-2">HSK 1~6급, 빈도순</span>
      </h1>
      <WordBrowser />
    </div>
  );
}
