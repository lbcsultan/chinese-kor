export const metadata = { title: "출처와 라이선스" };

const SOURCES = [
  { name: "HSK 3.0 단어·글자 목록", by: "ivankra/hsk30 (중국 교육부 「국제중문교육 중문수평등급표준」 정리본)", license: "MIT", url: "https://github.com/ivankra/hsk30" },
  { name: "글자·단어 빈도", by: "wordfreq (Robyn Speer)", license: "데이터 CC BY-SA 4.0", url: "https://github.com/rspeer/wordfreq" },
  { name: "한국 한자음, 정자·이체자, 획수", by: "Unicode Unihan Database", license: "Unicode License v3", url: "https://www.unicode.org/charts/unihan.html" },
  { name: "한국 한자 훈음, 한자어 독음", by: "libhangul 한자 사전 (Choe Hwanjin)", license: "BSD 3-Clause", url: "https://github.com/libhangul/libhangul" },
  { name: "영어 뜻 (한국어 뜻이 없는 단어)", by: "CC-CEDICT (MDBG)", license: "CC BY-SA 4.0", url: "https://www.mdbg.net/chinese/dictionary?page=cc-cedict" },
  { name: "발음 녹음 (음절·단어)", by: "audio-cmn (Hugo Lopez 외) · 음절 녹음 Chen Wang · 단어 녹음 Yue Tan (SWAC)", license: "CC BY-SA", url: "https://github.com/hugolpz/audio-cmn" },
  { name: "획순 애니메이션", by: "Hanzi Writer (코드) · Make Me a Hanzi (획 데이터)", license: "MIT · Arphic Public License", url: "https://hanziwriter.org" },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">출처와 라이선스</h1>
      <ul className="space-y-3">
        {SOURCES.map((s) => (
          <li key={s.name} className="rounded-xl border border-line bg-card p-4">
            <p className="font-bold">{s.name}</p>
            <p className="text-sm text-ink-2">
              <a href={s.url} className="underline" target="_blank" rel="noreferrer">{s.by}</a> · {s.license}
            </p>
          </li>
        ))}
      </ul>
      <div className="space-y-2 text-sm text-ink-2">
        <p>한국어 뜻(단어)과 일부 글자의 훈, 간화 설명은 이 앱에서 직접 작성한 초안이며 검수 중이에요. 틀린 곳이 있을 수 있어요.</p>
        <p>한글 발음 표기는 국립국어원 외래어 표기법(중국어)을 바탕으로 이 앱의 규칙으로 자동 생성해요.</p>
        <p>CC BY-SA 데이터를 가공한 부분은 같은 조건(CC BY-SA 4.0)으로 공유됩니다.</p>
      </div>
    </div>
  );
}
