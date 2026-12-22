import { CharBrowser } from "./CharBrowser";

export const metadata = { title: "글자" };

export default function CharsPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">
        자주 쓰는 간체자 <span className="text-base font-normal text-ink-2">빈도순 3,000자</span>
      </h1>
      <CharBrowser />
    </div>
  );
}
