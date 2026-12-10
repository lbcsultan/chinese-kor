import { FreeInput } from "./FreeInput";

export const metadata = { title: "자유 입력" };

export default function FreeInputPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">자유 입력</h1>
        <p className="text-ink-2">
          쓰고 싶은 중국어 문장을 <b>한글 발음</b>으로 쳐서 한자로 바꿔 보세요. 성조 숫자를 치면 후보가 줄어들어요. 병음(ni3hao3)으로 쳐도
          됩니다.
        </p>
      </div>
      <FreeInput />
    </div>
  );
}
