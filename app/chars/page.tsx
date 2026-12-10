import { CharBrowser } from "./CharBrowser";

export const metadata = { title: "글자" };

export default function CharsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">자주 쓰는 간체자</h1>
        <p className="text-sm text-ink-2">
          쓰이는 빈도순으로 3,000자. 상위 1,000자가 일반 글의 약 90%, 2,500자가 약 98%를 차지해요.
        </p>
      </div>
      <CharBrowser />
    </div>
  );
}
