/** 메뉴 다섯 갈래. 위 메뉴·아래 탭·첫 화면이 모두 이 목록을 쓴다 */
export interface MenuItem {
  href: string;
  label: string;
  desc: string;
  /** href 로는 알 수 없는, 이 항목에 속하는 화면 주소 */
  also?: string[];
}

export interface MenuGroup {
  key: "learn" | "list" | "typing" | "reader" | "guide";
  label: string;
  /** 휴대폰 아래 탭에 쓰는 짧은 이름 */
  short: string;
  desc: string;
  href: string;
  items: MenuItem[];
}

export const MENU: MenuGroup[] = [
  {
    key: "learn",
    label: "학습",
    short: "학습",
    desc: "매일 조금씩 익히고, 풀고, 다시 봐요",
    href: "/study",
    items: [
      { href: "/study", label: "배우기", desc: "글자·단어를 카드로 익히고 바로 퀴즈" },
      { href: "/quiz", label: "퀴즈", desc: "원하는 묶음을 골라 문제만 풀기" },
      { href: "/review", label: "복습", desc: "잊을 때쯤 다시 나오는 간격 반복" },
      { href: "/tones", label: "성조 훈련", desc: "소리를 듣고 성조 맞히기" },
    ],
  },
  {
    key: "list",
    label: "목록",
    short: "목록",
    desc: "글자와 단어를 찾아봐요",
    href: "/chars",
    items: [
      { href: "/chars", label: "글자", desc: "자주 쓰는 간체자 3,000자" },
      { href: "/words", label: "급수별 단어", desc: "HSK 급수별 단어와 사자성어" },
      { href: "/topics", label: "분류별 단어", desc: "지명·인명·기관·상품·브랜드·가게·간판·표지판" },
      { href: "/topics#tech", label: "전문용어", desc: "컴퓨터·개발·웹·IoT·정보보안·인공지능", also: ["it", "dev", "web", "iot", "security", "ai"].map((id) => `/topics/${id}`) },
    ],
  },
  {
    key: "typing",
    label: "입력",
    short: "입력",
    desc: "한글 발음으로 중국어 문장을 쳐 봐요",
    href: "/typing",
    items: [
      { href: "/typing", label: "예문 입력", desc: "주제별 예문을 보고 치기, 뜻 보고 조립하기" },
      { href: "/typing/free", label: "자유 입력", desc: "쓰고 싶은 문장을 쳐서 한자로 바꾸기" },
    ],
  },
  {
    key: "reader",
    label: "해석",
    short: "해석",
    desc: "모르는 중국어 문장을 풀어 봐요",
    href: "/reader",
    items: [{ href: "/reader", label: "문장 해석", desc: "문장을 넣으면 발음과 한국어 어순 풀이 보기" }],
  },
  {
    key: "guide",
    label: "기초 가이드",
    short: "가이드",
    desc: "발음과 간체자의 원리",
    href: "/guide",
    items: [
      { href: "/guide", label: "차례", desc: "발음, 간체자, 한국 한자와의 차이를 순서대로" },
      { href: "/guide/tricky", label: "헷갈리는 간체자", desc: "后·发처럼 정자로 짐작하기 어려운 글자" },
      { href: "/guide/unfamiliar", label: "낯선 한자", desc: "你·找·跑처럼 한국에서 안 쓰는 상용자" },
      { href: "/guide/sound", label: "소리를 적는 한자", desc: "吗·呢·咖啡처럼 소리를 나타내는 글자" },
    ],
  },
];
