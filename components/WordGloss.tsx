/** 단어 목록의 설명 칸: 뜻 + 한국식 한자와 한자음. 발음(한글)과 같은 크기로 보여 준다. */
export function WordGloss({ ko, t, sk }: { ko: string; t: string; sk: string | null }) {
  const english = ko.startsWith("(영)");
  return (
    <div className="min-w-0 flex-1 text-lg leading-tight">
      <p className={`break-keep sm:truncate ${english ? "text-base text-ink-2" : ""}`}>{ko}</p>
      {sk && (
        <p className="break-keep text-ink-2 sm:truncate">
          <span className="hanja" lang="ko">
            {t}
          </span>{" "}
          {sk}
        </p>
      )}
    </div>
  );
}
