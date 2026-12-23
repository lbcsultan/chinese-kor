import { GUIDE, getGuide } from "./pages";

/** 가이드 차례: 읽는 글과 글자 모음을 주제별로 한 줄로 잇는다 */
export interface TocItem {
  href: string;
  title: string;
  summary: string;
  /** 글자 모음이면 대표 글자 */
  sample?: string;
}

export interface TocSection {
  id: string;
  title: string;
  desc: string;
  items: TocItem[];
}

const page = (slug: string): TocItem => {
  const g = getGuide(slug)!;
  return { href: `/guide/${slug}`, title: g.title, summary: g.summary };
};

export const TOC: TocSection[] = [
  {
    id: "sound",
    title: "발음",
    desc: "병음과 성조 읽기",
    items: ["start", "pinyin", "hangul", "tones", "sandhi"].map(page),
  },
  {
    id: "simplified",
    title: "간체자",
    desc: "만든 방법과 쓰는 법",
    items: [
      page("simplified"),
      { href: "/guide/tricky", title: "헷갈리는 간체자", summary: "여러 정자를 합친 글자, 소리 부분을 바꾼 글자", sample: "后发" },
      page("strokes"),
    ],
  },
  {
    id: "korean",
    title: "한국 한자와 다른 점",
    desc: "아는 한자를 살리고, 모르는 한자를 채우기",
    items: [
      page("korean-reading"),
      page("words"),
      { href: "/guide/unfamiliar", title: "낯선 한자", summary: "중국어에서 많이 쓰지만 한국에선 거의 안 쓰는 글자", sample: "你找" },
      { href: "/guide/sound", title: "소리를 적는 한자", summary: "말투, 의성어, 외래어, 원소를 적는 글자", sample: "吗咖" },
    ],
  },
];

export const TOC_FLAT = TOC.flatMap((s) => s.items);

// 글을 새로 쓰고 차례에 넣지 않으면 바로 알 수 있게
for (const g of GUIDE) if (!TOC_FLAT.some((i) => i.href === `/guide/${g.slug}`)) throw new Error(`가이드 차례에 없음: ${g.slug}`);
