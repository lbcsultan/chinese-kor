/**
 * 단어 뜻을 한국어 어순으로 늘어놓기 (번역기 없이).
 * 단어 풀이(lib/reader.ts)의 뜻을 받아서 주어 → 때 → 곳 → 목적어 → 동사 순으로 옮기고
 * 조사와 어미를 붙인다. 정확한 번역이 아니라 뜻을 짐작하게 돕는 것이며, 어떤 단어도 빠뜨리지 않는다.
 * 이 파일은 순수 함수만 둔다.
 */

import { adnominal, and, batchim, conditional, eo, futureStem, josa, past, plain, polite, ro, stemOf, whether, type Pred } from "./ko-conj.ts";

export interface OrderToken {
  s: string;
  /** 단어 뜻 ("쓰다, 사용하다; …"). 문장 부호는 없음 */
  ko?: string;
  punct?: boolean;
}

/** 단어 뜻 찾기: 뜻이 없는 토큰(不能, 一个)을 나눌 때 쓴다 */
export type Lookup = (s: string) => { ko?: string; adj?: boolean; /** 단어 목록에 뜻이 있음 (글자 훈음만 아는 것은 아님) */ known?: boolean } | undefined;

type Cat =
  | "N" | "PRON" | "T" | "DEM" | "NUM" | "M" // 이름말
  | "V" | "A" | "SHI" | "YOU" // 풀이말
  | "ADV" | "NEG" | "MOD" | "PREP" | "CONJ" | "DE" | "DE2" | "ASP" | "Q" | "CMP" | "SOFT" | "INTJ"
  | "MODF"; // 이미 만들어진 꾸밈말

interface Tok {
  s: string;
  cat: Cat;
  ko: string;
  /** 형용사로도 쓰이는 뜻 / 이름말로도 쓰이는 뜻 */
  adj?: boolean;
  alt?: string;
}

// ---------- 자주 쓰는 말: 품사와 문장 속에서 쓸 뜻 ----------

const LEX: Record<string, [Cat, string]> = {};
const def = (cat: Cat, list: string) => {
  for (const x of list.trim().split(/\s*[,\n]\s*/)) {
    const [s, ko = ""] = x.split(":");
    // 여러 구실을 하는 말은 먼저 적은 품사가 기본이고, 나머지는 disambiguate 가 자리를 보고 바꾼다
    LEX[s] ??= [cat, ko.replace(/_/g, " ")];
  }
};
def("V", "弄坏:망가지다");
def("A", "好喝:맛있다,好听:듣기_좋다,好玩:재미있다,好看:보기_좋다");
def("V", "约好:약속하다");
def("T", "之内:안에");
def("M", "部:편");
def("ADV", "大声:큰_소리로");
def("T", "什么时候:언제");
def("ADV", "提前:미리,一边:");
def("V", "来晚:늦게_오다,学会:배우다,有人:사람이_있다,加薪:월급을_올리다,晚到:늦게_도착하다,帮忙:돕다");
def("DEM", "最高:가장_높은");
def("T", "饭后:밥_먹은_후에,饭前:밥_먹기_전에");
def("YOU", "还有:있다");
def("N", "下一站:다음_역,网速:인터넷_속도,午休:점심_휴식,往返:왕복,川菜:쓰촨_요리,粤菜:광둥_요리,咖啡厅:카페,中秋节:추석,很多年:여러_해,很多种:여러_가지");
def("ADV", "第一次:처음,无论:아무리,很少:거의_안");
def("N", "麻婆豆腐:마파두부,宫保鸡丁:궁바오지딩,爸妈:부모님");
def("V", "视频聊天:영상_통화하다,换成:바꾸다,变成:변하다");
def("T", "下周二:다음_주_화요일,下周三:다음_주_수요일,下周四:다음_주_목요일,下周五:다음_주_금요일");
def("INTJ", "快点儿:빨리요,快点:빨리요,晚上好:안녕하세요,恭喜:축하해요,好久不见:오랜만이에요,怎么办:어떻게_하죠");
def("CONJ", "的话:");
def("CONJ", "听说:듣자니");
def("ADV", "正好:마침,只是:단지,从小:어릴_때부터,早点:일찍,早点儿:일찍,不太:그다지,往往:흔히,总:늘");
def("V", "指:가리키다,坏:고장_나다,走过去:걸어가다,买单:계산하다,聊天:이야기하다,画画儿:그림을_그리다,听懂:알아듣다,刷卡:카드로_결제하다,打游戏:게임을_하다,吃饱:배불리_먹다,找不到:찾을_수_없다,打不开:열_수_없다,打电话:전화하다,有事:일이_있다,停:멈추다,弹:연주하다,踢:차다,搬家:이사하다,叫什么名字:이름이_무엇이다");
def("A", "多大:몇_살이다,好用:쓰기_편하다,精神:활기차다,厉害:심하다,够:충분하다,不够:부족하다,不少:적지_않다,很多:아주_많다");
def("SHI", "真是:이다");
def("N", "站:역,安排:일정,回忆:추억,年轻人:젊은이,无线网:무선_인터넷,应用程序:앱,表姐:사촌_언니,房卡:카드키,上班时间:출근_시간,游泳馆:수영장,牙医:치과의사,牛肉面:소고기_국수,师傅:기사님,好处:좋은_점,画儿:그림,低收入:저소득,一切:모든_것,好人:좋은_사람");
def("T", "这个星期:이번_주,每个星期:매주,下个星期:다음_주,上个星期:지난주,这个周末:이번_주말,每个周末:주말마다,这个月:이번_달,多长时间:얼마나_오래");
def("SOFT", "一声:좀,半个小时:30분,半小时:30분,半天:한참,一点儿也:조금도,一点也:조금도");
def("DEM", "一些:몇몇,有些:어떤,别的:다른");
def("MOD", "好像:ㄹ_것_같다,正在:고_있다");
def("PRON", "我:나,你:너,您:당신,他:그,她:그녀,它:그것,我们:우리,咱们:우리,你们:너희,他们:그들,她们:그녀들,大家:모두,自己:자기,谁:누구,什么:무엇,哪儿:어디,哪里:어디,这儿:여기,这里:여기,那儿:거기,那里:거기,别人:다른_사람,多少:얼마");
def("DEM", "这些:이,那些:그,这:이,那:그,每:매,哪:어느,全:온,某:어떤,各:각,这种:이런,那种:그런,其他:다른,另:다른");
def("T", `今天:오늘,明天:내일,昨天:어제,后天:모레,前天:그저께,现在:지금,刚才:방금,早上:아침,上午:오전,中午:낮,下午:오후,晚上:저녁,晚:저녁,周末:주말,今年:올해,明年:내년,去年:작년,以后:이후,以前:이전,最近:요즘,后来:나중,平时:평소,
  每天:매일,每年:매년,每周:매주,每个月:매달,下周:다음_주,上周:지난주,这周:이번_주,下周一:다음_주_월요일,星期一:월요일,星期二:화요일,星期三:수요일,星期四:목요일,星期五:금요일,星期六:토요일,星期天:일요일,星期日:일요일,周一:월요일,周二:화요일,周三:수요일,周四:목요일,周五:금요일,周六:토요일,周日:일요일,
  春天:봄,夏天:여름,秋天:가을,冬天:겨울,时候:때,的时候:때,有时候:가끔,今晚:오늘_저녁,年底:연말,当时:그때,春节:춘절,一会儿:잠시,天天:매일,将来:앞으로,这几天:요_며칠,下个月:다음_달,上个月:지난달,早晨:아침,夜里:밤에,半夜:한밤`);
def("INTJ", "生日快乐:생일_축하해요,新年快乐:새해_복_많이_받으세요");
def("ADV", `很:아주,非常:매우,太:너무,真:정말,最:가장,更:더,比较:비교적,特别:특히,十分:매우,挺:꽤,都:모두,全都:모두,也:또,还:아직,再:다시,又:또,就:바로,才:겨우,已经:이미,刚:막,刚刚:방금,正:마침,一起:함께,一直:계속,常:자주,常常:자주,经常:자주,总是:늘,马上:곧,先:먼저,只:단지,一定:꼭,可能:아마,也许:아마,大概:대략,差不多:거의,几乎:거의,突然:갑자기,终于:마침내,其实:사실,当然:당연히,有点:조금,有点儿:조금,怎么:어떻게,为什么:왜,越来越:점점_더,从来:지금까지,必须:반드시,到底:도대체,互相:서로,多么:얼마나,多:많이,少:적게,快:곧,就要:곧,快要:곧,真的:정말,别:말고,一般:보통,随便:마음대로,好好:잘,慢慢:천천히,亲自:직접,只好:어쩔_수_없이,难道:설마,究竟:도대체,尽量:되도록,重新:다시,故意:일부러,甚至:심지어,恐怕:아마,最好:되도록,无论:~든`);
def("NEG", "不:지_않다,没:지_않다,没有:없다,别:지_마세요,不要:지_마세요,不用:ㄹ_필요_없다,未:지_않다,勿:지_마세요");
def("MOD", "能:ㄹ_수_있다,能够:ㄹ_수_있다,会:ㄹ_것이다,可以:어도_되다,想:고_싶다,想要:고_싶다,要:야_하다,应该:야_하다,该:야_하다,需要:야_하다,必须:야_하다,愿意:고_싶다,敢:ㄹ_용기가_있다,打算:ㄹ_계획이다,准备:려고_하다,开始:기_시작하다,继续:는_것을_계속하다,喜欢:는_것을_좋아하다,爱:는_것을_좋아하다,来不及:ㄹ_겨를이_없다,记得:는_것을_기억하다,决定:기로_결정하다,忘了:는_것을_잊다,容易:기_쉽다,难:기_어렵다,适合:기에_알맞다,习惯:는_데_익숙하다,正在:고_있다");
def("PREP", "在:에서,从:에서,对:에_대해,给:에게,向:을_향해,往:쪽으로,跟:와,和:와,与:와,同:와,比:보다,把:을,将:을,被:에게,为:을_위해,为了:을_위해,离:에서,到:까지,关于:에_대해,除了:말고,按照:에_따라,根据:에_따라,随着:에_따라,通过:을_통해,由:이,当:때,沿着:을_따라");
def("CONJ", "和:와,跟:와,与:와,或:또는,或者:또는,还是:아니면,但是:하지만,但:하지만,可是:하지만,不过:그런데,所以:그래서,因为:왜냐하면,然后:그런_다음,如果:만약,要是:만약,而且:게다가,虽然:비록,因此:그래서,于是:그래서,那么:그러면,而:그리고,只要:~하기만_하면,只有:~해야만,比如:예를_들어,例如:예를_들어,不但:~뿐만_아니라,不仅:~뿐만_아니라,并且:그리고,以及:및,即使:설령,尽管:비록,既然:이왕,否则:안_그러면,另外:그_밖에,首先:우선,最后:마지막으로,同时:동시에");
def("DE", "的:,之:");
def("DE2", "得:");
def("ASP", "了:,过:,着:");
def("Q", "吗:,吧:,呢:,啊:,呀:,啦:,嘛:,哦:,哇:");
def("SOFT", "一下:좀,一下儿:좀,一点:조금,一点儿:조금,点儿:조금,一会:잠시");
def("INTJ", "谢谢:고마워요,对不起:미안해요,不好意思:미안해요,你好:안녕하세요,您好:안녕하세요,再见:안녕히_가세요,没关系:괜찮아요,不客气:천만에요,请问:말씀_좀_묻겠습니다,早上好:좋은_아침이에요,晚上好:안녕하세요,晚安:안녕히_주무세요,喂:여보세요,对了:아_참,好的:좋아요,生日快乐:생일_축하해요,加油:힘내요,欢迎光临:어서_오세요,慢走:안녕히_가세요,干杯:건배");
def("SHI", "是:이다,就是:이다,不是:아니다,叫:이다");
def("YOU", "有:있다,没有:없다,有没有:있다");
def("M", "篇:편,首:곡,个:개,位:분,名:명,口:명,只:마리,条:개,件:개,张:장,本:권,杯:잔,瓶:병,碗:그릇,双:켤레,次:번,遍:번,块:개,斤:근,辆:대,台:대,家:곳,间:칸,座:채,份:부,片:조각,句:마디,种:가지,支:자루,把:개,盒:상자,袋:봉지,包:봉지,节:교시,门:과목,岁:살,点:시,分:분,分钟:분,秒:초,小时:시간,个小时:시간,天:일,年:년,月:월,个月:개월,号:일,日:일,周:주,星期:주,元:위안,块钱:위안,毛:마오,层:층,楼:층,路:번,年级:학년,公里:킬로미터,米:미터,公斤:킬로그램,度:도,页:쪽,封:통,顿:끼,场:번,趟:번,些:몇몇,克:그램,倍:배,折:할_값으로");
def("V", "睡懒觉:늦잠을_자다,刮风:바람이_불다,刮大风:바람이_세게_불다,开走:차를_빼다,退房:체크아웃하다,防晒:햇볕을_차단하다,下雨:비가_오다,下雪:눈이_오다,没电:배터리가_없다,想起:생각나다,打开:열다,关上:닫다");
def("N", "桌游:보드게임,一半:절반,生日:생일");
def("T", "这几天:요_며칠,有时:가끔");
def("PRON", "一个人:혼자");
def("CMP", "完:다,好:다,到:,见:,给:,住:,掉:,会:,懂:,清楚:분명히,干净:깨끗이");
def("N", `里:안,上:위,下:아래,后:뒤,前:앞,外:밖,旁边:옆,对面:맞은편,附近:근처,里面:안,外面:밖,上面:위,下面:아래,中间:가운데,边:쪽,左边:왼쪽,右边:오른쪽,时间:시간,钱:돈,工作:일,生活:생활,点菜:주문,
  菜:요리,家:집,人:사람,考试:시험,会议:회의,爱好:취미,问题:문제,事:일,东西:것,地方:곳,水:물,字:글자,雨:비,花:꽃,作业:숙제,帮助:도움,画:그림,病:병,包:가방,路:길,声音:소리,个人:개인,中文:중국어,汉语:중국어,全家:온_가족,电:배터리,钟:시,小王:샤오왕,小李:샤오리,小明:샤오밍,月饼:월병,发音:발음,小学:초등학교,桌游:보드게임,假:휴가`);
def("V", `去:가다,来:오다,看:보다,吃:먹다,喝:마시다,买:사다,卖:팔다,做:하다,用:쓰다,坐:타다,走:가다,打:치다,放:놓다,换:바꾸다,找:찾다,带:가져가다,拿:들다,给:주다,等:기다리다,说:말하다,写:쓰다,住:살다,开:열다,穿:입다,玩:놀다,上:오르다,下:내리다,到:도착하다,在:있다,点:주문하다,学:배우다,问:묻다,听:듣다,帮:돕다,请:초대하다,让:하게_하다,叫:부르다,送:보내다,回:돌아가다,进:들어가다,出:나가다,过:지나다,起:일어나다,交:내다,加:더하다,想:생각하다,要:원하다,忘:잊다,忘记:잊다,知道:알다,觉得:생각하다,认为:생각하다,希望:바라다,祝:바라다,喜欢:좋아하다,爱:사랑하다,开始:시작하다,准备:준비하다,打算:계획하다,需要:필요하다,记得:기억하다,变:변하다,花:쓰다,养:기르다,戴:쓰다,修:고치다,借:빌리다,还:돌려주다,拍:찍다,照:찍다,起床:일어나다,睡觉:자다,上班:출근하다,下班:퇴근하다,上课:수업하다,下课:수업이_끝나다,开会:회의하다,没意思:재미없다,有意思:재미있다,像:닮다,差:모자라다,办:처리하다,发给:보내_주다,发:보내다,停车:주차하다,关门:문을_닫다,告诉:알려_주다,教:가르치다,是不是:맞다,担心:걱정하다,回复:답장하다,联系:연락하다,感冒:감기에_걸리다,付:내다,画:그리다,讲:말하다,谈:이야기하다,离开:떠나다,回家:집에_돌아가다,回来:돌아오다,回去:돌아가다,出来:나오다,出去:나가다,进来:들어오다,上网:인터넷을_하다,应:답하다`);
def("A", "好:좋다,好吃:맛있다,贵:비싸다,多:많다,少:적다,大:크다,小:작다,快:빠르다,慢:느리다,新:새롭다,远:멀다,近:가깝다,早:이르다,晚:늦다,长:길다,对:맞다,忙:바쁘다,累:피곤하다,冷:춥다,热:덥다,辣:맵다,便宜:싸다,高兴:기쁘다,特别:특별하다,怎么样:어떻다,疼:아프다,头疼:머리가_아프다,方便:편리하다,够:충분하다,一样:같다,容易:쉽다,难:어렵다,坏:나쁘다,真:진짜이다,重要:중요하다,有趣:재미있다,紧张:긴장되다,开心:즐겁다,快乐:즐겁다,暖和:따뜻하다,过敏:알레르기가_있다,大风:바람이_세다,舒服:편안하다,漂亮:예쁘다,干净:깨끗하다,不错:괜찮다,合适:알맞다");

/** 같은 글자가 자리에 따라 다른 구실을 하는 말 */
const MOTION = new Set(["去", "来", "回", "到", "进", "住", "在", "上", "出去", "回到", "搬", "走"]);
const CLAUSE_VERBS = new Set(["觉得", "认为", "说", "希望", "祝", "相信", "以为", "感觉", "发现", "想", "知道", "问", "告诉", "记得", "忘", "看到", "不知道", "表示"]);
/** 会 뒤에 오면 '할 줄 알다'가 되는 말 */
const SKILL = new Set(["说", "做", "写", "唱", "唱歌", "跳舞", "游泳", "开车", "弹", "做饭", "做菜", "用", "骑", "画", "画画", "下棋", "打", "踢", "滑雪"]);
const LANGUAGE = new Set(["汉语", "中文", "英语", "韩语", "日语", "英文", "普通话", "法语"]);
const GIVE = new Set(["给", "告诉", "教", "送", "借", "还", "发给", "送给", "借给", "还给", "回复", "通知", "问"]);
const WHETHER = new Set(["知道", "问", "告诉"]);
/** 시각·날짜에 붙는 '에' */
const atTime = (ko: string) => (/(때|이후|이전|시|반|분|일|전|주말|아침|저녁|오전|오후|낮|봄|여름|가을|겨울|작년|주|달)$/.test(ko) && !/(매일|내일|매주|평일)$/.test(ko) ? `${ko}에` : ko);
const PIVOT: Record<string, string> = { 让: "게 하다", 叫: "게 하다", 请: "어 달라고 하다", 帮: "어 주다", 建议: "기를 권하다", 教: "는 법을 가르치다", 陪: "는 데 함께하다", 使: "게 하다" };
const NUMS: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const NATIVE = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];
const NATIVE_M = new Set(["개", "분", "명", "마리", "장", "권", "잔", "병", "그릇", "켤레", "번", "대", "곳", "칸", "채", "조각", "마디", "가지", "자루", "상자", "봉지", "살", "시간", "끼", "통"]);
const MY: Record<string, string> = { 나: "내", 너: "네" };

const first = (ko: string) =>
  ko
    .replace(/^\(영\)\s*/, "")
    .split(/[;,]/)[0]
    .replace(/\([^)]*\)/g, "")
    .replace(/~(\S*)/g, "$1")
    .trim();
const senses = (ko: string) => ko.replace(/\([^)]*\)/g, "").split(/[;,]/).map((x) => x.replace(/~/g, "").trim()).filter(Boolean);

function classify(s: string, ko: string | undefined, adj: boolean): Tok | null {
  const lex = LEX[s];
  if (lex) return { s, cat: lex[0], ko: lex[1] };
  if (/^[0-9.]+$/.test(s)) return { s, cat: "NUM", ko: s };
  if ([...s].every((c) => c in NUMS || "十百千万几半".includes(c))) return { s, cat: "NUM", ko: s };
  if (!ko || ko.startsWith("(영)")) return null;
  const all = senses(ko.replace(/~(을|를|에|에서|에게|으로|로|와|과|이|가)\s+/g, ""));
  const verb = all.find((x) => /[가-힣]다$/.test(x));
  const noun = all.find((x) => !/다$/.test(x));
  if (verb && (!noun || all[0] === verb)) return { s, cat: adj ? "A" : "V", ko: verb, adj, alt: noun };
  if (noun && /(으로|스럽게|하게|히)$/.test(noun)) return { s, cat: "ADV", ko: noun };
  return { s, cat: "N", ko: noun ?? first(ko), alt: verb, adj };
}

const MERGE = new Set("低收入 好喝 好听 好玩 好看 约好 弄坏 什么时候 来晚 饭后 饭前 下一站 晚到 川菜 粤菜 很多年 很多种 这儿 那儿 哪儿 点儿 一点儿 有点儿 第一次 麻婆豆腐 宫保鸡丁 下周一 下周二 下周三 下周四 下周五 很少 视频聊天 快点儿 晚上好 走过去 画画儿 打游戏 找不到 打不开 叫什么名字 无线网 房卡 上班时间 这个星期 每个星期 下个星期 上个星期 这个周末 每个周末 这个月 多长时间 半个小时 一点儿也 一点也 不太 很多 打电话 应用程序 牛肉面 早上好 睡懒觉 刮风 刮大风 开走 防晒 下雨 下雪 没电 桌游 一半 这几天 生日快乐 新年快乐 打开 关上 有没有 为什么 没关系 不客气 不好意思 对不起 有点儿".split(" "));

/** 가능 보어의 부정 (做不了) */
const CANT = "\u0000";

/** 토큰 준비: 뜻이 없는 여러 글자는 뜻을 아는 조각으로 나눈다 */
function prepare(input: OrderToken[], look: Lookup, onUnknown?: (s: string) => void): Tok[] {
  const strange = (s: string) => /\p{Script=Han}/u.test(s) && !LEX[s] && classify(s, undefined, false)?.cat !== "NUM" && !look(s)?.known;
  const out: Tok[] = [];
  // 나뉘어 있어도 한 낱말로 아는 말은 붙인다: 睡 懒 觉
  const tokens: OrderToken[] = [];
  for (const [k, t] of input.entries()) {
    // 붙어 나온 말 나누기
    const cut = /^(不太|从来)(.+)$/.exec(t.s) ?? (t.s === "再说" && input[k + 1] && !input[k + 1].punct ? ["", "再", "说"] : null);
    if (cut) input = [...input.slice(0, k), ...[cut[1], cut[2]].map((s) => ({ s, ko: look(s)?.ko })), ...input.slice(k + 1)];
  }
  for (let i = 0; i < input.length; ) {
    // 儿 만 남으면 뜻이 없다
    if (i > 0 && input[i].s === "儿") {
      i++;
      continue;
    }
    const n = [4, 3, 2].find((k) => i + k <= input.length && MERGE.has(input.slice(i, i + k).map((t) => t.s).join(""))) ?? 1;
    tokens.push({ s: input.slice(i, i + n).map((t) => t.s).join(""), ko: n === 1 ? input[i].ko : undefined });
    i += n;
  }
  // 앞의 같은 동사와 겹치는 꼴 정리: 能 不能 → 能, 看 手机 看 得 → 手机 看 得, 两 个人 → 两 个 人
  for (let i = 0; i < tokens.length; i++) {
    const [a, b, c, d] = tokens.slice(i, i + 4).map((t) => t.s);
    if (b === `不${a}`) tokens.splice(i + 1, 1);
    else if (b === "不" && c === a) tokens.splice(i + 1, 2);
    else if (a !== "恭喜" && a === b && !LEX[a + b]) tokens[i + 1] = { s: "一下" };
    else if (a === "恭喜" && a === b) tokens.splice(i + 1, 1);
    else if (d === "得" && a === c) tokens.splice(i, 1);
    else if (c === "得" && a.length > 1 && a[0] === b) tokens.splice(i + 1, 1);
    if (b === "个人" && classify(a, undefined, false)?.cat === "NUM") tokens.splice(i + 1, 1, { s: "个" }, { s: "人" });
    // 一个 人 做: 혼자
    if (a === "一个" && b === "人" && c && (i === 0 || LEX[tokens[i - 1].s]?.[0] === "PRON" || LEX[tokens[i - 1].s]?.[0] === "T")) tokens.splice(i, 2, { s: "一个人" });
    // 做 不了, 吃 不 完, 吃不下
    const one = /^(.)不(了|下|到|完|开|起|动|见|懂|着)$/.exec(tokens[i]?.s ?? "");
    if (one && !LEX[tokens[i].s] && !tokens[i].ko?.endsWith("다")) tokens.splice(i, 1, { s: one[1], ko: look(one[1])?.ko }, { s: CANT });
    else if (i > 0 && /다$/.test(LEX[tokens[i - 1].s]?.[1] ?? first(tokens[i - 1].ko ?? ""))) {
      if (/^不(了|下|到|完|开|起|动|见|懂|着)$/.test(a)) tokens[i] = { s: CANT };
      else if (a === "不" && /^(了|下|到|完|开|起|动|见|懂|着)$/.test(b ?? "") && (!c || c === "了")) tokens.splice(i, 2, { s: CANT });
    }
  }
  for (const t of tokens) {
    if (t.s === CANT) {
      out.push({ s: CANT, cat: "CMP", ko: "" });
      continue;
    }
    if (t.s === "不太") {
      out.push({ s: t.s, cat: "ADV", ko: "그다지" }, { s: "不", cat: "NEG", ko: "지 않다" });
      continue;
    }
    if (/^第./.test(t.s) && t.s.endsWith("个")) t.s = t.s.slice(0, -1);
    const ord = /^第([一二三四五六七八九十])$/.exec(t.s);
    if (ord) {
      out.push({ s: t.s, cat: "DEM", ko: ["", "첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째", "여덟째", "아홉째", "열째"]["一二三四五六七八九十".indexOf(ord[1]) + 1] });
      continue;
    }
    const known = classify(t.s, t.ko, !!look(t.s)?.adj);
    if (known) {
      if (strange(t.s)) onUnknown?.(t.s);
      out.push(known);
      continue;
    }
    const hz = [...t.s];
    const from = out.length;
    // 看看, 试试: 한 번만
    if (hz.length === 2 && hz[0] === hz[1] && LEX[hz[0]]?.[0] === "V") {
      out.push({ s: hz[0], cat: "V", ko: LEX[hz[0]][1] }, { s: "一下", cat: "SOFT", ko: "좀" });
      continue;
    }
    for (let i = 0; i < hz.length; ) {
      let n = Math.min(hz.length - i, hz.length - 1 || 1);
      let hit: Tok | null = null;
      for (; n > 0 && !hit; n--) {
        const part = hz.slice(i, i + n).join("");
        const w = look(part);
        hit = classify(part, w?.ko, !!w?.adj);
        if (hit) break;
      }
      if (!hit) {
        const g = look(hz[i])?.ko;
        hit = { s: hz[i], cat: "N", ko: g ? first(g) : hz[i] };
        n = 1;
      }
      out.push(hit);
      i += n;
    }
    if (out.slice(from).some((x) => strange(x.s))) onUnknown?.(t.s);
  }
  // 两 个 小时: 个 는 뺀다. 差 五 分 八 点 → 8시 5분 전
  for (let i = 0; i + 1 < out.length; i++) {
    if (out[i].s === "个" && ["小时", "月", "星期"].includes(out[i + 1].s)) out.splice(i, 2, { s: "个月", cat: "M", ko: { 小时: "시간", 月: "개월", 星期: "주" }[out[i + 1].s]! });
    if (/[十百千]$/.test(out[i].s) && is(out[i], "NUM") && is(out[i + 1], "NUM") && out[i + 1].s in NUMS) out.splice(i, 2, { s: out[i].s + out[i + 1].s, cat: "NUM", ko: "" });
    if (out[i].s === "最" && is(out[i + 1], "A") && is(out[i + 2], "N")) out.splice(i, 2, { s: "最", cat: "DEM", ko: `가장 ${adnominal({ ko: out[i + 1].ko, adj: true })}` });
    if (!out[i + 1]) break;
    const [a, b, c, d, e] = out.slice(i, i + 5);
    if (a.s === "差" && c && is(b, "NUM") && c.s === "分" && is(d, "NUM") && e?.s === "点") out.splice(i, 5, { s: "差", cat: "T", ko: `${counted(d.s, "시")} ${counted(b.s, "분", true)} 전` });
  }
  return out;
}

/** 的 없이 이름말을 꾸미는 한 글자 형용사 */
const SIZE = new Set(["新", "大", "小", "好", "老", "低", "高"]);
const NOMINAL = new Set<Cat>(["N", "PRON", "T", "DEM", "NUM", "M", "MODF"]);
const PREDICATE = new Set<Cat>(["V", "A", "SHI", "YOU"]);
const is = (t: Tok | undefined, ...cats: Cat[]) => !!t && cats.includes(t.cat);

/** 자리를 보고 여러 구실을 하는 말의 품사를 정한다 */
function disambiguate(ts: Tok[]): Tok[] {
  // 앞뒤 낱말의 품사가 정해져야 풀리는 것이 있어 두 번 본다
  return pass(pass(ts));
}

function pass(ts: Tok[]): Tok[] {
  const set = (t: Tok, cat: Cat, ko?: string) => {
    t.cat = cat;
    t.ko = ko ?? LEX[t.s]?.[1] ?? t.ko;
  };
  const lexV: Record<string, string> = { 在: "있다", 给: "주다", 到: "도착하다", 过: "지나다", 想: "생각하다", 要: "원하다", 喜欢: "좋아하다", 开始: "시작하다", 准备: "준비하다", 打算: "계획하다", 爱: "사랑하다", 需要: "필요하다", 记得: "기억하다", 忘了: "잊다", 习惯: "익숙하다", 会: "할 줄 알다", 比: "비교하다", 跟: "따라가다", 决定: "결정하다", 继续: "계속하다", 对: "맞다", 适合: "알맞다", 能: "할 수 있다", 可以: "되다", 愿意: "원하다", 来不及: "시간이 모자라다", 难: "어렵다", 容易: "쉽다", 敢: "용기가 있다", 应该: "마땅하다" };
  ts.forEach((t, i) => {
    const p = ts[i - 1];
    const x = ts[i + 1];
    const last = ts.at(-1)!;
    if (LEX[t.s]?.[0] === "MOD" && t.cat === "V") set(t, "MOD");
    // 뒤쪽에 풀이말이 있는지 (같은 절 안)
    const later = ts.slice(i + 1).some((k) => is(k, "V", "A", "YOU"));
    const nextPred = (x?.s === "好" && ["会", "能", "可以"].includes(t.s)) || (t.cat === "MOD" && ["考试", "工作"].includes(x?.s ?? "")) || is(x, "V", "A", "ADV", "NEG", "MOD", "PREP", "YOU", "SHI") || (!!x?.alt && x.cat === "N" && /다$/.test(x.alt));
    const modal = nextPred || (is(x, "T") && later);
    if (t.s === "把" && is(p, "NUM")) set(t, "M", "개");
    if (t.s === "会" && t.cat === "MOD") t.ko = SKILL.has(x?.s ?? "") && !/[呢的]/.test(last.s) ? "ㄹ 줄 알다" : "ㄹ 것이다";
    if (t.s === "正在" && is(x, "N") && later) set(t, "PREP", "에서");
    else if (t.s === "最好" && is(x, "DE")) set(t, "A", "가장 좋다");
    else if (t.s === "有" && x?.s === "多" && is(ts[i + 2], "A")) set(t, "ADV", "");
    else if (t.s === "将" && nextPred) set(t, "ADV", "앞으로");
    else if (t.s === "以" && nextPred) set(t, "CONJ", "그렇게 해서");
    else if (["张", "杯", "件", "本", "条", "首", "部", "场", "碗", "瓶"].includes(t.s) && is(p, "V", "ASP") && is(x, "N")) set(t, "M");
    else if (t.s === "在") {
      if (is(p, "V") && p!.s !== "是") set(t, "PREP", "에");
      else if (is(x, "V")) set(t, "MOD", "고 있다");
      else if (later || p?.s === "以后" || ["工作", "生活"].includes(last.s)) set(t, "PREP", "에서");
      else set(t, "V", "있다");
    } else if (t.s === "给") {
      if (is(p, "V") && p!.s !== "请") set(t, "PREP", "에게");
      else set(t, later ? "PREP" : "V", later ? "에게" : "주다");
    } else if (t.s === "到") {
      if (is(p, "V")) set(t, is(x, "N", "PRON", "T", "NUM", "DEM") && !["找", "看", "听", "收", "买", "见"].includes(p!.s) ? "PREP" : "CMP", "까지");
      else set(t, later && is(x, "N", "PRON", "T", "NUM", "DEM") ? "PREP" : "V", later && is(x, "N", "PRON", "T", "NUM", "DEM") ? "까지" : "도착하다");
      // 每天 到 公司 上班
      if (t.cat === "PREP" && !is(p, "V") && !ts.slice(0, i).some((k) => k.s === "从" || k.s === "一直")) set(t, "V", "가다");
      if (t.cat === "CMP") t.ko = "";
    } else if (t.s === "过") set(t, is(p, "V", "A") ? "ASP" : "V", is(p, "V", "A") ? "" : "지나다");
    else if (t.s === "对" && !(is(x, "N", "PRON", "T", "DEM", "MODF", "NUM") && later)) set(t, "A", "맞다");
    else if (t.s === "用" && later && is(x, "N", "PRON", "DEM", "MODF")) set(t, "PREP", "로");
    else if (t.s === "还" && ts.slice(0, i).some((k) => k.s === "比")) set(t, "ADV", "더");
    else if (t.s === "比" && !later) set(t, "V", "비교하다");
    else if (["跟", "和", "与"].includes(t.s)) {
      if (is(p, "V") && is(x, "V")) {
        set(t, "CONJ", "와");
        return;
      }
      const joins = !(is(p, "PRON") && later) && is(p, "N", "PRON") && is(x, "N", "PRON", "NUM", "DEM") && (i > 1 || !later);
      set(t, joins ? "CONJ" : "PREP", "와");
    } else if (t.s === "得") {
      if (!is(p, "V", "A") && !(p?.alt && is(x, "ADV", "A", "NEG"))) set(t, "MOD", "야 하다");
    } else if (t.s === "要" && p?.s === "好像") set(t, "ADV", "");
    else if (t.s === "要" && /^下[雨雪]$/.test(x?.s ?? "")) set(t, "ADV", "곧");
    else if (t.s === "要" && is(x, "V", "A", "MOD") && last.s === "了") set(t, "ADV", "곧");
    else if (t.s === "要" && (x?.s === "多长时间" || (is(x, "NUM") && /分钟|小时|天/.test(ts[i + 2]?.s ?? "")))) set(t, "V", "걸리다");
    else if (t.s === "要" && is(p, "NEG")) set(t, "MOD", "야 하다");
    else if (t.s === "没有" || t.s === "没") {
      if (nextPred && !is(x, "SHI")) set(t, "NEG", "지 않다");
      else set(t, "YOU", "없다");
    } else if (t.s === "别") set(t, "NEG", "지 마세요");
    else if (t.s === "坏") set(t, is(p, "V") ? "CMP" : "V", is(p, "V") ? "잘못" : "고장 나다");
    else if (t.s === "带" && is(x, "PRON") && later) set(t, "V", "데리다");
    else if (t.s === "来" && is(x, "NUM", "M")) set(t, "V", "주문하다");
    else if (t.s === "一会儿" && is(p, "V")) set(t, "SOFT", "잠시");
    else if (t.s === "开" && ts.some((k) => k.s === "花")) set(t, "V", "피다");
    else if (t.s === "住" && !is(p, "V")) set(t, "V", "살다");
    else if (t.s === "很多") set(t, is(x, "N", "M") ? "DEM" : is(p, "A", "ASP") ? "SOFT" : "A", is(x, "N", "M") ? "많은" : is(p, "A", "ASP") ? "훨씬" : "아주 많다");
    else if (t.s === "不少" && is(p, "A", "ASP")) set(t, "SOFT", "꽤");
    else if (t.s === "都" && (is(p, "T") || p?.s === "大家" || ts.slice(0, i).some((k) => k.s === "每"))) set(t, "ADV", "");
    else if (t.s === "包" && ts[i + 1]?.s === "起来") set(t, "V", "싸다");
    else if (t.s === "辣" && p?.s === "吃" && !is(x, "DE")) set(t, "N", "매운 것");
    else if (t.s === "玩" && is(x, "N")) set(t, "V", "하다");
    else if (t.s === "打算" && p?.s === "什么") set(t, "N", "계획");
    else if (t.s === "做" && ts.some((k) => /^(菜|饭|鱼|汤|饺子|蛋糕|中国菜|韩国菜)$/.test(k.s))) set(t, "V", "만들다");
    else if (t.s === "怎么" && is(x, "ADV", "NEG")) set(t, "ADV", "왜");
    else if (t.s === "很少") set(t, is(x, "V", "PREP", "ADV") ? "ADV" : "A", is(x, "V", "PREP", "ADV") ? "거의 안" : "아주 적다");
    else if (t.s === "油" && is(p, "ADV")) set(t, "A", "기름지다");
    else if (t.s === "看" && ts[i - 2]?.s === "给" && is(p, "PRON")) set(t, "V", "보여 주다");
    else if (t.s === "打" && ts[i + 2]?.s === "折") set(t, "V", "할인하다");
    else if (t.s === "就是" && !x) set(t, "V", "바로 거기이다");
    else if (t.s === "多" || t.s === "少") {
      if (is(p, "M")) set(t, "SOFT", "넘게");
      else if (is(x, "V")) set(t, "ADV", t.s === "多" ? "많이" : "적게");
      else if (is(x, "A") && t.s === "多") set(t, "ADV", "얼마나");
      else set(t, "A", t.s === "多" ? "많다" : "적다");
    } else if (t.s === "快") {
      if (is(x, "V", "NEG", "YOU") || x?.s === "没") set(t, "ADV", "곧");
      else set(t, "A", "빠르다");
    } else if (t.s === "真") set(t, is(x, "DE") || !x ? "A" : "ADV", is(x, "DE") || !x ? "진짜이다" : "정말");
    else if (t.s === "特别") set(t, nextPred ? "ADV" : "A", nextPred ? "특히" : "특별하다");
    else if (t.s === "晚" && (is(p, "ADV", "NEG", "DE2") || !later) && !is(p, "T")) set(t, "A", "늦다");
    else if (t.s === "好") {
      if (is(p, "V") && !is(p, "SHI")) set(t, "CMP", "다");
      else if (is(x, "A")) set(t, "ADV", "아주");
      else set(t, "A", "좋다");
    } else if (t.s === "干净" || t.s === "清楚") {
      if (!is(p, "V")) set(t, "A", t.s === "干净" ? "깨끗하다" : "분명하다");
    } else if (["完", "见", "掉", "懂", "住", "会"].includes(t.s) && t.s !== "会" && t.s !== "住") {
      if (!is(p, "V")) set(t, "V", { 完: "끝나다", 见: "만나다", 掉: "떨어지다", 懂: "이해하다" }[t.s]);
    } else if (["个", "点", "分", "天", "年", "月", "号", "日", "周", "星期", "家", "口", "张", "包", "路", "楼", "门", "名", "条", "块", "把", "只", "本", "度", "次", "份", "场", "页", "台", "层", "片", "节", "位", "些", "间"].includes(t.s)) {
      if (!is(p, "NUM", "DEM") && !(t.s === "个" && is(p, "V", "SHI", "YOU", "ASP")) && t.s !== "些") {
        const n: Record<string, [Cat, string]> = { 点: is(p, "V", "A") ? ["SOFT", "좀"] : ["V", "주문하다"], 天: ["N", "날"], 家: ["N", "집"], 包: ["N", "가방"], 路: ["N", "길"], 楼: ["N", "건물"], 门: ["N", "문"], 口: ["N", "입"], 把: ["PREP", "을"], 只: ["ADV", "단지"], 月: ["N", "달"], 名: ["N", "이름"], 星期: ["N", "요일"], 分: ["V", "나누다"], 号: ["N", "번호"], 年: ["N", "해"], 日: ["N", "날"], 本: ["DEM", "이"] };
        if (n[t.s]) set(t, ...n[t.s]);
        else set(t, "N");
      }
    } else if (t.s === "上" || t.s === "下") {
      if (!is(p, "N") && !is(p, "DE")) set(t, is(x, "NUM", "M") && x!.s === "个" ? "DEM" : "V", is(x, "NUM", "M") && x!.s === "个" ? (t.s === "上" ? "지난" : "다음") : t.s === "上" ? (is(x, "N") ? "다니다" : "올라오다") : "내리다");
    } else if (["花", "画", "工作", "生活", "帮助", "考试", "会议"].includes(t.s)) {
      const v: Record<string, string> = { 花: "쓰다", 画: "그리다", 工作: "일하다", 生活: "생활하다", 帮助: "돕다", 考试: "시험을 보다" };
      const other = ts.some((k, j) => j !== i && is(k, "V", "A", "YOU", "SHI"));
      const at = is(p, "N") && (!x || is(x, "CONJ", "ASP")) && ts.slice(0, i).some((k) => k.s === "在");
      if (at && v[t.s]) set(t, "V", v[t.s]);
      else if (v[t.s] && !is(p, "DE", "NUM", "M", "DEM", "V", "YOU", "SHI") && !is(x, "DE") && (is(p, "MOD", "NEG", "PREP", "ADV") || !other || is(x, "ASP"))) set(t, "V", v[t.s]);
    } else if (t.cat === "MOD" && !modal && t.s in lexV) {
      set(t, "V", lexV[t.s]);
      if (["容易", "难", "适合"].includes(t.s)) t.cat = "A";
    } else if (t.s === "会" && is(p, "V", "NUM", "DEM", "M")) set(t, "N", "회의");
    else if (t.s === "打" && x && /电话|视频/.test(x.s + (ts[i + 2]?.s ?? ""))) set(t, "V", "걸다");
    else if (t.s === "打" && (!x || is(x, "Q"))) set(t, "V", "전화하다");
    else if (t.s === "开" && x && /车/.test(x.s)) set(t, "V", "운전하다");
    else if (t.s === "坐" && x && /(沙发|椅子|这|那)/.test(x.s)) set(t, "V", "앉다");
    else if (t.s === "请" && (is(p, "MOD") || is(x, "NUM"))) set(t, "V", x && is(x, "NUM") ? "신청하다" : "초대하다");
    // 뜻이 이름말·풀이말 두 가지인 낱말
    else if (t.cat === "N" && t.alt && /다$/.test(t.alt) && !LEX[t.s]) {
      const other = ts.some((k, j) => j !== i && is(k, "V", "A", "YOU", "SHI"));
      if (is(p, "MOD", "NEG", "ADV") || is(x, "ASP") || (!other && i > 0 && !is(p, "DE", "M", "DEM"))) {
        t.cat = t.adj ? "A" : "V";
        t.ko = t.alt;
      }
    } else if (t.cat === "V" && !LEX[t.s] && !x && is(p, "DE", "YOU")) {
      t.cat = "N";
      t.ko = t.alt ?? t.ko.replace(/([을를] \S+|하)다$/, "");
    } else if (t.cat === "V" && t.alt && !LEX[t.s] && (is(p, "DE", "M", "DEM") || (is(p, "V") && !x))) {
      t.cat = "N";
      t.ko = t.alt;
    }
  });
  return ts;
}

// ---------- 이름말 덩어리 ----------

const numeral = (s: string): string | number => {
  if (/^[0-9.]+$/.test(s)) return Number(s);
  if (s === "几") return "몇";
  if (s === "半") return "반";
  if (/[几半]/.test(s)) return s.replace(/几/g, "몇").replace(/十/g, "십").replace(/百/g, "백").replace(/半/g, "반");
  let total = 0;
  let cur = 0;
  let sec = 0;
  for (const c of s) {
    if (c in NUMS) cur = cur * (cur ? 10 : 1) + NUMS[c];
    else if (c === "万") {
      total = (total + sec + cur) * 10000;
      sec = cur = 0;
    } else {
      sec += (cur || 1) * { 十: 10, 百: 100, 千: 1000 }[c as "十" | "百" | "千"]!;
      cur = 0;
    }
  }
  return total + sec + cur;
};

const counted = (num: string, m: string, minute = false, day = false): string => {
  const v = numeral(num);
  if (minute) return `${v}분`;
  if (m === "일" && (v === 1 || v === 2) && day) return v === 1 ? "하루" : "이틀";
  if (m === "일" && v === "몇" && !day) return "며칠";
  if (m === "시" || NATIVE_M.has(m)) {
    if (typeof v === "number" && v >= 1 && v <= 10 && m !== "시") return `${NATIVE[v]} ${m}`;
    return typeof v === "number" ? `${v}${m}` : `${v} ${m}`;
  }
  return typeof v === "number" ? `${v}${m}` : `${v} ${m}`;
};

interface NP {
  ko: string;
  end: number;
  kind: "N" | "T" | "PRON" | "QTY";
}

/** i 에서 시작하는 이름말 덩어리 하나 */
function nounPhrase(ts: Tok[], i: number): NP | null {
  const mods: string[] = [];
  let qty = "";
  let measure = "";
  let j = i;
  const head: string[] = [];
  let kind: NP["kind"] = "N";
  for (; j < ts.length; j++) {
    const t = ts[j];
    if (t.cat === "MODF") {
      // 中国 [最重要的] 传统节日 → 중국의 가장 중요한 …
      if (head.length && kind === "N" && !qty && is(ts[j + 1], "N")) mods.push(`${head.splice(0).join(" ")}의`);
      if (head.length) break;
      mods.push(t.ko);
    } else if (t.cat === "DEM") {
      if (head.length || qty) break;
      if (t.s === "每" && ts[j + 1]?.s === "个") {
        mods.push("모든");
        j++;
        continue;
      }
      // 这 是 …: 홀로 쓰인 이것·그것
      if (!is(ts[j + 1], "N", "M", "NUM", "T", "MODF", "PRON", "A")) {
        head.push(t.s === "这" || t.s === "那" ? `${t.ko}것` : /^[这那]些$/.test(t.s) ? `${t.ko}것들` : `${t.ko} 것`);
        j++;
        break;
      }
      mods.push(t.ko);
    } else if (t.cat === "NUM") {
      if (head.length || qty) break;
      const m = ts[j + 1];
      if (is(m, "M")) {
        // 八 点 半 / 八 点 五 分
        measure = m.s;
        qty = counted(t.s, m.ko, m.s.startsWith("分"), m.s === "天");
        j++;
        // 去 了 一次 中国: 번은 뒤의 이름말과 묶이지 않는다
        if (m.ko === "번" && m.s !== "路") {
          j++;
          break;
        }
        while (m.s === "点" && is(ts[j + 1], "NUM") && (ts[j + 1].s === "半" || ts[j + 2]?.s === "分")) {
          qty += ts[j + 1].s === "半" ? " 반" : ` ${counted(ts[j + 1].s, "분", true)}`;
          j += ts[j + 1].s === "半" ? 1 : 2;
        }
        if (ts[j + 1]?.s === "半") {
          qty += " 반";
          j++;
        }
      } else if (t.s === "一" && is(m, "N")) mods.push("한");
      else {
        const v = numeral(t.s);
        qty = String(v);
      }
    } else if (t.cat === "M") {
      if (head.length || qty) break;
      // 这 件 衣服, 买 个 包: 세는 말은 한국어에서 뺀다
      if (!mods.length && !is(ts[j + 1], "N", "MODF")) {
        head.push(t.ko);
        j++;
        break;
      }
      if (mods.length && !is(ts[j + 1], "N", "MODF", "A", "T", "PRON")) {
        head.push(["개", "분", "명"].includes(t.ko) ? "것" : t.ko);
        j++;
        break;
      }
    } else if (t.cat === "PRON") {
      if (head.length || qty) break;
      const next = ts[j + 1];
      // 我 妹妹, 你 家 → 내 여동생
      if (is(next, "N") && !(LANGUAGE.has(next.s) && ts.some((k) => is(k, "DE2"))) && !["什么", "谁", "这儿", "这里", "哪儿", "多少"].includes(t.s) && !mods.length) {
        mods.push(MY[t.ko] ?? t.ko);
        continue;
      }
      // 我 [最好的] 朋友
      if (is(next, "MODF") && !mods.length && t.s !== "什么" && ts[j + 2]?.s !== "时候") {
        mods.push(MY[t.ko] ?? `${t.ko}의`);
        continue;
      }
      if (t.s === "什么" && is(next, "N", "T", "MODF")) {
        mods.push("무슨");
        continue;
      }
      if (t.s === "多少" && next?.s === "钱") {
        head.push("얼마");
        j += 2;
        break;
      }
      if (t.s === "多少" && is(next, "N")) {
        mods.push("얼마의");
        continue;
      }
      head.push(t.ko);
      kind = "PRON";
      j++;
      break;
    } else if (t.cat === "T") {
      if (head.length && kind !== "T") break;
      kind = "T";
      head.push(t.ko);
    } else if (t.cat === "N") {
      if (head.length && kind === "T") break;
      head.push(t.ko);
    } else if (t.cat === "A" && !head.length && (mods.length || qty) && is(ts[j + 1], "N") && [...t.s].length === 1) mods.push(adnominal({ ko: t.ko, adj: true }));
    else if (t.cat === "A" && !head.length && !mods.length && !qty && is(ts[j + 1], "N") && SIZE.has(t.s)) mods.push(adnominal({ ko: t.ko, adj: true }));
    else break;
  }
  if (j === i) return null;
  // 날짜·시각은 때, 셈만 있으면 양
  if (measure === "点" || ["号", "月", "日"].includes(measure)) {
    if (!head.length) kind = "T";
    return { ko: [...mods, qty, ...head].filter(Boolean).join(" "), end: j, kind: head.length ? "N" : kind };
  }
  if (!head.length) {
    if (qty) return { ko: [...mods, qty].join(" "), end: j, kind: "QTY" };
    return { ko: mods.length ? `${mods.join(" ")} 것`.replace(/^(이|그) 것$/, "$1것") : "", end: j, kind: "N" };
  }
  // 三 个 菜 → 요리 세 개
  const body = [...mods, ...head].join(" ").replace(/^(이|그) 것$/, "$1것");
  if (body === "사람" && / (개|명)$/.test(qty) && !/^\d/.test(qty)) return { ko: qty.replace(/ (개|명)$/, " 사람"), end: j, kind };
  if (qty.endsWith(" 개") && /(사람|친구|아이|학생|선생님)$/.test(body)) return { ko: `${body} ${qty.slice(0, -1)}명`, end: j, kind };
  if (qty === "한 개") return { ko: `${body} 하나`, end: j, kind };
  if (kind === "T") return { ko: [...mods, qty, ...head].filter(Boolean).join(" "), end: j, kind };
  return { ko: qty ? `${body} ${qty}` : body, end: j, kind };
}

/** 이어진 이름말을 和·或者 로 묶는다: 川菜 和 粤菜 */
function nounGroup(ts: Tok[], i: number): NP | null {
  let np = nounPhrase(ts, i);
  // 十月 九 号
  while (np && np.kind === "T" && /(월|요일|저녁|아침|오전|오후)$/.test(np.ko)) {
    const day = nounPhrase(ts, np.end);
    if (day?.kind !== "T" || !/(일|시|반|분|며칠)$/.test(day.ko)) break;
    np = { ko: `${np.ko} ${day.ko}`, end: day.end, kind: "T" };
  }
  while (np && is(ts[np.end], "CONJ") && ["와", "또는", "및", "아니면"].includes(ts[np.end].ko)) {
    const more = nounPhrase(ts, np.end + 1);
    if (!more) break;
    const c = ts[np.end].ko;
    np = { ko: `${c === "와" ? josa(np.ko, "과", "와") : `${np.ko} ${c}`} ${more.ko}`, end: more.end, kind: np.kind };
  }
  return np;
}

// ---------- 풀이말 ----------

const PERSON = /(나|너|당신|그|그녀|우리|너희|들|모두|누구|사람|친구|선생님|엄마|아빠|어머니|아버지|가족|손님|학생|아이|형|누나|언니|동생|님|씨|샤오.|기사|의사|고객|동료|상사|사장|부모|부모님|남편|아내|아들|딸)$/;
const withPrep = (ko: string, p: string) => {
  if (p === "에게" && !PERSON.test(ko)) return `${ko}에`;
  if (p === "와") return josa(ko, "과", "와");
  if (p === "로") return ro(ko);
  if (p.startsWith("에") && ko.endsWith("에서")) return ko;
  if (p === "에 대해" && PERSON.test(ko)) return `${ko}에게`;
  if (p === "을") return josa(ko, "을", "를");
  if (p === "이") return josa(ko, "이", "가");
  if (p.startsWith("을 ")) return josa(ko, "을", "를") + p.slice(1);
  if (["말고", "때", "쪽으로"].includes(p)) return `${ko} ${p}`;
  return ko + p;
};

/** 바깥 말 붙이기: 가다 + "고 싶다" → 가고 싶다 */
function wrap(p: Pred, op: string): Pred {
  if (op.startsWith("ㄹ ")) return { from: p.ko, ko: futureStem(p.ko) + op.slice(1), adj: / (있|없|같)다$/.test(op) };
  if (op.startsWith("야 ")) return { ko: `${eo(p.ko)}야 하다` };
  if (op.startsWith("어도 ")) return { ko: `${eo(p.ko)}도 되다` };
  if (op.startsWith("어 ")) return { ko: `${eo(p.ko)}${op.slice(1)}` };
  if (op.startsWith("는 ")) return { ko: adnominal({ ...p, past: false }) + op.slice(1) };
  if (/^[려러]/.test(op)) return { ko: (batchim(stemOf(p.ko)) > 0 && batchim(stemOf(p.ko)) !== 8 ? `${stemOf(p.ko)}으` : stemOf(p.ko)) + op };
  return { ko: stemOf(p.ko) + op, adj: /(싶|쉽|어렵|같|알맞)다$/.test(op) };
}

function negate(p: Pred): Pred {
  if (p.ko.endsWith("ㄹ 줄 알다") || p.ko.endsWith(" 줄 알다")) return { ...p, ko: p.ko.replace(/알다$/, "모르다") };
  if (/ 것이다$/.test(p.ko) && p.from) return { ko: `${stemOf(p.from)}지 않을 것이다` };
  if (p.ko.endsWith("있다")) return { ...p, ko: p.ko.replace(/있다$/, "없다") };
  if (p.ko === "이다") return { ...p, ko: "아니다" };
  if (p.ko === "알다") return { ...p, ko: "모르다" };
  if (p.ko.endsWith("야 하다")) return { ko: p.ko.replace(/야 하다$/, "도 되다"), past: p.past };
  if (p.ko.endsWith("도 되다")) return { ko: p.ko.replace(/도 되다$/, "면 안 되다"), past: p.past };
  return { ko: `${stemOf(p.ko)}지 않다`, adj: p.adj, past: p.past };
}

export type Form = "because" | "if" | "though" | "for" | "future" | "done" | "before" | "end" | "adn" | "plain" | "whether" | "lemma";

const finish = (p: Pred, form: Form): string => {
  if (form === "adn") return adnominal(p);
  const stem = stemOf(p.past ? past(p.ko) : p.ko);
  if (form === "because") return `${stem}기 때문에`;
  if (form === "though") return `${stem}지만`;
  if (form === "for") return `${stemOf(p.ko)}기 위해`;
  if (form === "if") return conditional(p);
  if (form === "done") return adnominal({ ...p, past: true });
  if (form === "before") return `${stemOf(p.ko)}기`;
  if (form === "future") return futureStem(p.ko);
  if (form === "plain") return plain(p);
  if (form === "whether") return whether(p);
  if (form === "lemma") return p.ko;
  return polite(p);
};

/** 곧 일어날 일과 바뀌는 중인 일은 了 가 있어도 과거가 아니다 */
const SOON = (before: string[]) => before.includes("곧") || before.includes("점점 더");

interface Built {
  /** 풀이말 앞에 놓일 말 */
  before: string[];
  pred: Pred | null;
  end: number;
  /** 그대로 끝나는 말 (해 주세요, 하지 마세요) */
  fixed?: string;
}

/** 没有 + 견주는 말 + 형용사 */
function comparedTo(ts: Tok[], j: number): NP | null {
  const np = nounGroup(ts, j + 1);
  return np && is(ts[np.end], "A") ? np : null;
}

/** 풀이말 하나: [부사·부정·조동사·전치사구]* 동사 [보어] [목적어] */
function predicate(ts: Tok[], i: number, subject: string): Built {
  const before: string[] = [];
  const ops: { cat: "NEG" | "MOD"; ko: string; s: string }[] = [];
  let please = false;
  let j = i;
  for (; j < ts.length; j++) {
    const t = ts[j];
    if (t.s === "请" && t.ko === "초대하다" && j + 1 < ts.length && !is(ts[j + 1], "N", "PRON")) please = true;
    else if (t.cat === "ADV") before.push(t.ko);
    else if (t.cat === "NEG") ops.push({ cat: "NEG", ko: t.ko, s: t.s });
    else if (t.cat === "MOD") ops.push({ cat: "MOD", ko: t.s === "要" && /^(나|우리)$/.test(subject) && !is(ts[j - 1], "NEG") ? "려고 하다" : t.ko, s: t.s });
    else if (t.cat === "SOFT" || t.cat === "Q" || t.cat === "ASP") {
      if (t.ko) before.push(t.ko);
    } else if (t.s === "没有" && t.cat === "YOU" && comparedTo(ts, j)) {
      // 没有 我 高 → 나만큼 높지 않다
      const np = comparedTo(ts, j)!;
      before.push(`${np.ko}만큼`);
      ops.push({ cat: "NEG", ko: "지 않다", s: "不" });
      j = np.end - 1;
    } else if (t.s === "比" && is(ts[j + 1], "V")) {
      // 比 坐 飞机 便宜 → 비행기를 타는 것보다 싸다
      const other = predicate(ts, j + 1, "");
      if (!other.pred) break;
      before.push(...other.before, `${adnominal(other.pred)} 것보다`);
      j = other.end - 1;
    } else if (t.cat === "PREP") {
      const np = nounGroup(ts, j + 1);
      if (!np) before.push(t.ko);
      else {
        before.push(withPrep(np.ko, t.ko));
        j = np.end - 1;
      }
    } else if (NOMINAL.has(t.cat) && j > i) {
      // 부사 뒤에 온 이름말 (也 今天 去)
      const np = nounGroup(ts, j);
      if (!np || !ts.slice(np.end).some((k) => PREDICATE.has(k.cat))) break;
      before.push(np.kind === "T" ? atTime(np.ko) : np.ko);
      j = np.end - 1;
    } else break;
  }

  const v = ts[j];
  if (!v || !PREDICATE.has(v.cat)) {
    // 풀이말이 없는 덩어리 (太贵 뒤에 아무것도 없거나 이름말뿐)
    const last = ops.pop();
    if (last) before.push(last.cat === "NEG" ? "아니요" : stemOf(last.ko));
    const np = nounGroup(ts, j);
    if (np) before.push(np.ko);
    return { before, pred: null, end: np ? np.end : j };
  }

  let pred: Pred = { ko: v.ko, adj: v.cat === "A" };
  j++;
  let pivot = "";
  // 동사 바로 뒤: 보어, 了·过, 得
  for (; j < ts.length; j++) {
    const t = ts[j];
    if (t.s === CANT) pred = wrap(pred, "ㄹ 수 없다");
    else if (t.cat === "A" && v.cat === "V" && (v.s === "说" || !CLAUSE_VERBS.has(v.s)) && (!ts[j + 1] || is(ts[j + 1], "SOFT")) && !is(ts[j - 1], "ASP")) before.push(({ 느리다: "천천히", 이르다: "일찍", 빠르다: "빨리" } as Record<string, string>)[t.ko] ?? `${stemOf(t.ko)}게`);
    else if (t.cat === "ASP") {
      if (t.s === "过" && ts.at(-1)?.s === "了" && !ops.some((o) => o.cat === "NEG")) pred = { ...pred, past: true };
      else if (t.s === "过") pred = { ko: `${adnominal({ ...pred, past: true })} 적이 있다`, adj: true };
      else if (t.s === "着") pred = pred.adj ? pred : { ko: `${stemOf(pred.ko)}고 있다`, adj: true };
      else pred.past = v.cat !== "A" && v.cat !== "SHI" && !/ 수 없다$|모자라다$| 적이 있다$/.test(pred.ko) && !SOON(before);
    } else if (t.cat === "CMP") {
      if (t.ko) before.push(t.ko);
    } else if (t.cat === "SOFT") before.push(t.ko);
    else if (t.cat === "V" && !is(ts[j - 1], "N") && /^(来|去|出来|出去|起来|下来|下去|上来|回来|回去|走|起|过来|过去|成|开)$/.test(t.s) && v.s !== "去" && v.s !== "来" && v.s !== "想" && !is(ts[j + 1], "N", "PRON") && j + 1 >= ts.length - 1) {
      // 방향 보어: 뜻은 동사에 들어 있으므로 '가다/오다'만
      if (/来|去|走/.test(t.s)) pred = { ...pred, ko: `${eo(pred.ko)} ${/来/.test(t.s) ? "오다" : "가다"}` };
    } else if (t.cat === "DE2") {
      // 做 得 很 好吃 → 하는 것이 아주 맛있다
      const rest = predicate(ts, j + 1, "");
      if (!rest.pred) break;
      return { before: [...before, `${adnominal(pred)} 것이`, ...rest.before], pred: applyOps(rest.pred, ops), end: rest.end };
    } else if (t.cat === "PREP" && (t.ko === "에" || t.ko === "에게" || t.ko === "까지")) {
      const np = nounGroup(ts, j + 1);
      if (!np) break;
      before.push(np.ko + t.ko);
      j = np.end - 1;
    } else break;
  }

  // 别 忘了 带 伞 → 우산을 가져가는 것을 잊지 마세요, 学 做 菜 → 요리하는 것을 배우다
  if (/^(忘|忘记|忘了|学|学会)$/.test(v.s) && is(ts[j], "V")) {
    const rest = predicate(ts, j, "");
    if (rest.pred) {
      const inner = wrap({ ...rest.pred, past: false }, `는 것을 ${v.ko}`);
      const ban = ops.some((o) => o.ko === "지 마세요");
      return { before: [...before, ...rest.before], pred: applyOps(inner, ops), end: rest.end, fixed: ban ? `${stemOf(inner.ko)}지 마세요` : undefined };
    }
  }

  // 去 游泳 → 수영하러 가다
  if ((v.s === "去" || v.s === "来") && is(ts[j], "V")) {
    const rest = predicate(ts, j, "");
    if (rest.pred) return { before: [...before, ...rest.before], pred: applyOps({ ...wrap(rest.pred, "러 가다".replace("가", v.s === "去" ? "가" : "오")), past: rest.pred.past }, ops), end: rest.end };
  }

  if (v.s === "真是") before.push("정말");
  if (v.cat === "SHI") {
    // 是 + 이름말 → ~이다
    const np = nounGroup(ts, j);
    if (np && !ts.slice(np.end).some((t) => PREDICATE.has(t.cat))) {
      const neg = ops.some((o) => o.cat === "NEG") || v.s === "不是";
      const rest = ops.filter((o) => o.cat !== "NEG");
      if (neg) return { before: [...before, josa(np.ko, "이", "가")], pred: applyOps({ ko: "아니다", adj: true }, rest), end: np.end };
      return { before: [...before, np.ko], pred: applyOps({ ko: "이다", adj: true }, rest), end: np.end };
    }
    if (j < ts.length) {
      const rest = clause(ts.slice(j), "adn");
      if (rest) return { before: [...before, `${rest} 것`], pred: applyOps({ ko: "이다", adj: true }, ops), end: ts.length };
    }
    return { before, pred: applyOps({ ko: v.s === "不是" ? "아니다" : v.s === "就是" ? "바로이다" : "맞다", adj: true }, ops), end: j };
  }

  // 절을 목적어로 받는 동사: 觉得 …, 知道 …
  if (CLAUSE_VERBS.has(v.s) && ts.slice(j).some((t) => PREDICATE.has(t.cat) || t.cat === "MOD") && !pred.past) {
    let at = j;
    const who: string[] = [];
    if (["告诉", "问"].includes(v.s) && is(ts[j], "PRON", "N")) {
      const np = nounGroup(ts, j)!;
      who.push(`${np.ko}에게`);
      at = np.end;
    }
    const asked = WHETHER.has(v.s);
    const inner = clause(ts.slice(at), asked ? "whether" : "plain");
    if (inner) return { before: [...who, ...before.slice(0), asked ? inner : v.s === "祝" || v.s === "希望" ? `${inner.replace(/다$/, "")}기를`.replace(/ㄴ기를$/, "기를") : `${inner}고`], pred: applyOps(pred, ops), end: ts.length };
  }

  // 목적어와 셈
  const qty: string[] = [];
  const objs: string[] = [];
  let end = j;
  for (let k = 0; k < 3 && end < ts.length; k++) {
    if (is(ts[end], "ASP", "Q")) {
      if (ts[end].s === "了" && !ops.some((o) => o.s === "不" || o.s === "别") && v.cat !== "A" && !SOON(before) && !/ 적이 있다$/.test(pred.ko)) pred.past = true;
      end++;
      continue;
    }
    if (is(ts[end], "SOFT")) {
      before.push(ts[end].ko);
      end++;
      continue;
    }
    // 告诉 我 地址: 나에게 주소를
    if (GIVE.has(v.s) && is(ts[end], "PRON") && ts[end].s !== "什么" && PERSON.test(ts[end].ko)) {
      before.push(`${ts[end].ko}에게`);
      end++;
      continue;
    }
    const np = nounGroup(ts, end);
    if (!np) break;
    // 뒤에 풀이말이 이어지는 때·대명사는 다음 절의 주어
    if (np.kind === "QTY" && /(학년|층|호)$/.test(np.ko) && objs.length) objs.push(`${objs.pop()} ${np.ko}`);
    else if (np.kind === "QTY" || (np.kind === "T" && v.cat !== "YOU" && objs.length)) qty.push(np.ko);
    else objs.push(np.ko);
    end = np.end;
    if (np.kind === "T" && ts[end] && PREDICATE.has(ts[end].cat)) break;
  }

  // 让/帮/请 + 사람 + 동사
  if (PIVOT[v.s] && objs.length && end < ts.length && (is(ts[end], "V", "A", "MOD", "NEG", "ADV", "PREP"))) {
    const rest = predicate(ts, end, "");
    if (rest.pred) {
      pivot = PIVOT[v.s];
      before.push(...qty);
      const wrapped = wrap(rest.pred, pivot);
      return { before: [...before, v.s === "帮" ? `${josa(objs[0], "을", "를")} 도와` : v.s === "陪" ? josa(objs[0], "이", "가") : `${objs[0]}에게`, ...objs.slice(1), ...rest.before], pred: applyOps({ ...wrapped, past: pred.past || rest.pred.past }, ops), end: rest.end };
    }
  }

  const obj: string[] = [];
  const goal = v.ko === "주문하다" ? false : MOTION.has(v.s);
  if (v.cat === "YOU") obj.push(...objs.map((o) => josa(o, "이", "가")));
  else if (v.cat === "A") obj.push(...objs);
  else if (goal && !objs.length && qty.length && v.s === "在") qty.push(`${qty.pop()}에`);
  else if (goal) obj.push(...objs.map((o) => (/(여기|거기|어디)$/.test(o) ? o : `${o}에`)));
  else if (v.s.endsWith("成")) obj.push(...objs.map(ro));
  else if (v.ko === "걸리다") obj.push(...objs);
  else if (v.s.endsWith("给") && objs.length === 1 && PERSON.test(objs[0])) obj.push(`${objs[0]}에게`);
  else if (objs.length === 2 && PERSON.test(objs[0])) obj.push(`${objs[0]}에게`, josa(objs[1], "을", "를"));
  else if (qty.length && !objs.length) obj.push();
  else obj.push(...objs.map((o) => josa(o, "을", "를")));
  // 때를 나타내는 양(三 年, 两 个 小时)은 앞에, 개수만 있으면 목적어 자리에
  const all = [...before.filter((b) => b !== "거의 안"), ...obj, ...qty, ...(before.includes("거의 안") ? ["거의 안"] : [])];

  // 适合 出去 散步 → 나가서 산책하기에 알맞다: 바깥 말은 마지막 동사에 붙는다
  if (ops.some((o) => o.cat === "MOD") && is(ts[end], "V") && !ops.some((o) => o.ko === "지 마세요")) {
    const rest = predicate(ts, end, "");
    if (rest.pred) return { before: [...all, link(pred), ...rest.before], pred: applyOps(rest.pred, ops), end: rest.end };
  }

  const built = applyOps(pred, ops);
  const bans = ops.some((o) => o.ko === "지 마세요");
  if (bans) return { before: all, pred: built, end, fixed: `${stemOf(pred.ko)}지 마세요` };
  if (please) return { before: all, pred: built, end, fixed: ops.length ? undefined : `${eo(pred.ko)} 주세요` };
  return { before: all, pred: built, end };
}

/** 다음 동사로 잇기: 가서 / 타고 */
const link = (p: Pred) => (/(가다|오다|앉다|만나다)$/.test(p.ko) && !p.adj ? `${eo(p.ko)}서` : and(p));

function applyOps(p: Pred, ops: { cat: "NEG" | "MOD"; ko: string; s: string }[]): Pred {
  let out = p;
  for (const o of [...ops].reverse()) {
    if (o.cat === "NEG") {
      if (o.ko === "ㄹ 필요 없다") out = wrap(out, o.ko);
      else {
        out = negate(out);
        if (o.s === "没" || o.s === "没有") out = { ...out, past: !/ (적이|수) 없다$/.test(out.ko) };
      }
    } else {
      const past = out.past;
      out = wrap(out, o.ko);
      if (past && !/것이다|계획이다/.test(o.ko)) out.past = true;
    }
  }
  return out;
}

// ---------- 꾸밈말 (的) ----------

/** 的 앞의 말을 꾸밈말 하나로 접는다: 我 带 的 钱 → [내가 가져간] 돈 */
function foldDe(input: Tok[]): Tok[] {
  let ts = input;
  for (;;) {
    const d = ts.findIndex((t) => t.cat === "DE");
    if (d < 0) return ts;
    const p = ts[d - 1];
    const when = ts[d + 1]?.s === "时候";
    let s = d;
    let ko = "";
    if (!p) ko = "";
    else if (when && ts.slice(0, d).some((t) => is(t, "V", "A")) && !ts.slice(0, d).some((t) => is(t, "DE") || CLAUSE_VERBS.has(t.s))) {
      // 我们 到 机场 的 时候: 맨 앞의 주어만 남기고 모두 때를 꾸민다
      s = 0;
      while (is(ts[s], "CONJ", "INTJ", "Q") || (is(ts[s], "PRON", "T") && s < d - 1 && d + 2 < ts.length)) s++;
      ko = clause(ts.slice(s, d), "future");
    }
    else if (NOMINAL.has(p.cat)) {
      s = d - 1;
      while (s > 0 && NOMINAL.has(ts[s - 1].cat) && ts[s].cat !== "PRON" && ts[s].cat !== "MODF" && !(ts[s].cat === "N" && ts[s - 1].cat === "PRON" && ts[s - 1].s !== "什么" && s - 1 > 0) && ts[s - 1].cat !== "T") s--;
      while (is(ts[s - 1], "CONJ") && ts[s - 1].ko === "와" && is(ts[s - 2], "N", "PRON")) s -= 2;
      // 卖 衣服 的 人: 절 첫머리의 동사 + 목적어는 함께 꾸민다
      const lead = ts[s - 1];
      if (is(lead, "V") && is(ts[d + 1], "N") && (s - 1 === 0 || is(ts[s - 2], "SHI", "YOU", "M", "DEM"))) {
        s--;
        ko = clause(ts.slice(s, d), "adn");
      } else {
        const np = nounGroup(ts, s);
        const w = np?.ko ?? p.ko;
        ko = when ? w : MY[w] ?? (w === "우리" || w === "너희" ? w : undefined) ?? (np?.kind === "T" || w === "모두" || /[때]$/.test(w) ? w + (/때$/.test(w) ? "의" : "의") : `${w}의`);
      }
    } else if (p.cat === "SOFT" && is(ts[d - 2], "A")) {
      s = d - 2;
      while (s > 0 && is(ts[s - 1], "ADV", "NEG")) s--;
      ko = clause(ts.slice(s, d), "adn");
    } else if (p.cat === "ADV" && d === ts.length - 1) {
      s = d - 1;
      ko = `${p.ko} 한`;
    } else if (p.cat === "A") {
      s = d - 1;
      while (s > 0 && is(ts[s - 1], "ADV", "NEG", "A")) s--;
      ko = clause(ts.slice(s, d), "adn");
    } else {
      s = d - 1;
      while (s > 0 && is(ts[s - 1], "ASP", "CMP", "V", "SOFT", ...(p.cat === "SOFT" ? (["A"] as Cat[]) : [])) && !CLAUSE_VERBS.has(ts[s - 1].s)) s--;
      while (s > 0 && is(ts[s - 1], "ADV", "MOD", "NEG", "PREP", "N", "PRON", "T", "M", "NUM", "DEM", "MODF") && !(is(ts[s - 1], "ADV") && ts[s - 1].ko === "바로")) s--;
      ko = clause(ts.slice(s, d), when ? "future" : "adn");
    }
    // 的 뒤에 이름말이 없으면 '~것'
    const x = ts[d + 1];
    const headless = !x || !NOMINAL.has(x.cat) || x.cat === "PRON";
    const folded: Tok[] = ko ? [{ s: ts.slice(s, d + 1).map((t) => t.s).join(""), cat: headless ? "N" : "MODF", ko: headless ? `${ko} 것` : ko }] : [];
    ts = [...ts.slice(0, s), ...folded, ...ts.slice(d + 1)];
  }
}

// ---------- 절 ----------

const LINKS: Record<string, Form> = { 因为: "because", 如果: "if", 要是: "if", 虽然: "though", 尽管: "though", 为了: "for" };

function clause(input: Tok[], wanted: Form = "end"): string {
  let ts = input;
  let form = wanted;
  // 因为 … → ~기 때문에, 如果 … (的话) → ~면, 虽然 … → ~지만, 为了 … → ~기 위해
  if (form === "end") {
    const link = LINKS[ts[0]?.s] ?? (ts.at(-1)?.s === "的话" ? "if" : undefined);
    if (link && ts.some((t) => PREDICATE.has(t.cat))) {
      form = link;
      ts = ts.filter((t, i) => !(i === 0 && LINKS[t.s]) && t.s !== "的话");
    }
  }
  const out: string[] = [];
  let i = 0;
  // 머리에 오는 이음말·인사말
  if (form === "end" && (ts[0]?.s === "谢谢" || (is(ts[0], "ADV") && ts[1]?.s === "谢谢")) && ts.length > 1) {
    let what = ts.slice(ts[0].s === "谢谢" ? 1 : 2).filter((t) => t.cat !== "Q" && !(t.cat === "ASP" && t === ts.at(-1)));
    if (is(what[0], "PRON") && what.slice(1).some((t) => PREDICATE.has(t.cat))) what = what.slice(1);
    const lead: string[] = [];
    while (is(what[0], "T") && what.some((t) => PREDICATE.has(t.cat))) lead.push(what.shift()!.ko);
    const b = what.every((t) => NOMINAL.has(t.cat)) ? null : predicate(what, 0, "");
    if (b?.pred) return [...lead, ...b.before, eo(b.pred.ko), "줘서 고마워요"].join(" ");
    const np = nounGroup(what, 0);
    return np && np.kind !== "PRON" ? `${np.ko} 고마워요` : "고마워요";
  }
  if (ts[0]?.s === "祝" && ts.some((t) => t.cat === "INTJ")) return ts.filter((t) => t.cat === "INTJ").map((t) => t.ko).join(" ");
  while (is(ts[i], "CONJ", "INTJ")) out.push(ts[i++].ko);
  // 下雨 天 → 비가 오는 날
  if (ts.length === 2 && is(ts[0], "V") && ts[1].s === "天") return `${adnominal({ ko: ts[0].ko })} 날`;

  // 주어 자리: 풀이말이 나오기 전의 이름말들
  const nouns: NP[] = [];
  const advs: string[] = [];
  let also = false;
  while (i < ts.length) {
    if (NOMINAL.has(ts[i].cat) || (SIZE.has(ts[i].s) && is(ts[i], "A") && is(ts[i + 1], "N"))) {
      const np = nounGroup(ts, i);
      if (!np || np.end === i) break;
      nouns.push(np);
      i = np.end;
    } else if (ts[i].cat === "Q" || ts[i].cat === "ASP") i++;
    else break;
  }
  if (ts[i]?.s === "也" || (ts[i]?.s === "都" && nouns.length)) {
    if (ts[i].s === "也") {
      also = true;
      i++;
    }
  }

  const rest = i < ts.length;
  const subjects = nouns.filter((n) => n.kind !== "T" && n.kind !== "QTY");
  const main = subjects.at(-1);
  const subjectKo = subjects[0]?.ko ?? "";
  nouns.forEach((n) => {
    if (!rest) out.push(n.ko);
    else if (n.kind === "T" && !main && ts[i]?.cat === "SHI" && n === nouns.at(-1)) out.push(josa(n.ko, "은", "는"));
    else if (n.kind === "T" && !main && /의 /.test(n.ko) && !ts.slice(i).some((t) => is(t, "V", "YOU"))) out.push(josa(n.ko, "은", "는"));
    else if (n.kind === "T") out.push(atTime(n.ko));
    else if (n.kind === "QTY") out.push(n.ko);
    else if (also && n === main) out.push(`${n.ko}도`);
    else if (n.ko !== "혼자" && ((form !== "end" && form !== "plain") || (n === main && subjects.length > 1))) out.push(n.ko === "나" ? "내가" : n.ko === "너" ? "네가" : n.ko === "누구" ? "누가" : josa(n.ko, "이", "가"));
    else if (n.ko === "혼자") out.push(n.ko);
    else out.push(n.ko === "누구" ? "누가" : josa(n.ko, "은", "는"));
  });
  if (also && !main) out.push("또한");
  out.push(...advs);

  // 이름말뿐인 절: 今天 星期三 → 오늘은 수요일이에요
  if (!rest) {
    // 今天 星期三
    if (form === "end" && ts.length === 2 && ts.every((t) => t.cat === "T") && ts[0].s !== ts[1].s && /요일$/.test(ts[1].ko)) return `${josa(ts[0].ko, "은", "는")} ${copula(ts[1].ko)}`;
    if (form === "end" && nouns.length >= 2 && !/(에|때)$/.test(nouns.at(-1)!.ko)) {
      const head = nouns.slice(0, -1).map((n) => n.ko);
      const last = nouns.at(-1)!.ko;
      return [...out.slice(0, out.length - nouns.length), josa(head.join(" "), "은", "는"), copula(last)].join(" ");
    }
    if (form === "end" && nouns.length === 1 && /(시|분|분 전)$/.test(nouns[0].ko) && nouns[0].kind === "T") return copula(nouns[0].ko);
    return out.join(" ");
  }

  // 이어지는 풀이말들: 去 餐厅 点 菜 → 식당에 가서 요리를 주문하다
  let guard = 0;
  while (i < ts.length && guard++ < 12) {
    if (is(ts[i], "Q", "ASP")) {
      i++;
      continue;
    }
    if (is(ts[i], "CONJ")) {
      if (ts[i].ko !== "와") out.push(ts[i].ko);
      i++;
      continue;
    }
    if (is(ts[i], "INTJ")) {
      out.push(ts[i++].ko);
      continue;
    }
    const b = predicate(ts, i, subjectKo);
    if (b.end <= i) {
      if (ts[i].ko) out.push(ts[i].ko);
      i++;
      continue;
    }
    let end = b.end;
    // 문장 끝의 了: 지난 일이나 바뀐 상태
    while (is(ts[end], "ASP", "Q")) {
      if (ts[end].s === "了" && b.pred && !SOON(b.before) && !/ (수|적이|줄) \S+다$|(지 않|싶)다$|것이다$/.test(b.pred.ko) && !b.pred.adj && !/(하다|되다|있다|없다|것이다)$/.test(b.pred.ko.replace(/^\S*하다$/, "")) ) b.pred.past = true;
      end++;
    }
    out.push(...b.before);
    if (!b.pred && form === "end" && end >= ts.length && b.before.length > 1) out.push(copula(out.pop()!));
    if (b.pred) {
      const more = ts.slice(end).some((t) => t.cat !== "Q" && t.cat !== "ASP");
      const v = b.pred;
      if (b.fixed && form === "end") out.push(b.fixed + (more ? "," : ""));
      else if (more) {
        // 去·来·坐 다음에 다른 동사가 오면 '~해서', 그 밖에는 '~고'
        let k = end;
        while (is(ts[k], "ADV", "NEG")) k++;
        // 坐 火车 比 坐 飞机 便宜, 学习 汉语 很 有趣: 앞의 일이 주어
        const topic = !v.adj && !v.past && is(ts[i], "V") && (is(ts[k], "A") || ts[k]?.s === "比" || is(ts[k], "SHI"));
        if (topic) out.push(`${adnominal(v)} 것은`);
        else out.push(is(ts[end], "CONJ") && ts[end].ko === "아니면" ? polite(v) : link(v));
      } else if (v.ko === "이다" && out.length) {
        const n = out.pop()!;
        out.push(form === "end" ? copula(n) : form === "adn" ? `${n}인` : form === "whether" ? `${n}인지` : `${n}${batchim(n) > 0 ? "이다" : "다"}`);
      } else out.push(finish(v, form));
    }
    i = end;
  }
  return out.filter(Boolean).join(" ");
}

/** 풀이말 + 以后·以前 을 때를 나타내는 말로 접는다: 到 酒店 以后 → 호텔에 도착한 후에 */
function foldTime(ts: Tok[]): Tok[] {
  const k = ts.findIndex((t) => ["以后", "以前", "之后", "之前", "后", "前"].includes(t.s));
  if (k < 1) return ts;
  let s = k;
  while (s > 0 && !is(ts[s - 1], "CONJ", "INTJ") && !(is(ts[s - 1], "PRON", "T") && !ts.slice(0, s - 1).some((t) => PREDICATE.has(t.cat)))) s--;
  const inner = ts.slice(s, k);
  if (!inner.some((t) => is(t, "V", "A"))) return ts;
  const after = /后/.test(ts[k].s);
  const b = clause(inner.filter((t) => t.cat !== "ASP"), after ? "done" : "before");
  return [...ts.slice(0, s), { s: "以后", cat: "T", ko: after ? `${b} 후에` : `${b} 전에` }, ...ts.slice(k + 1)];
}

/** 틀이 정해진 말을 다듬는다 */
function frames(ts: Tok[]): Tok[] {
  let out = ts;
  // 一切 都 会 好 的: 끝의 的 는 말투
  if (out.at(-1)?.s === "的" && out.some((t) => t.s === "会" && t.cat === "MOD")) out = out.slice(0, -1);
  // 我 是 从 韩国 来 的 → 한국에서 왔다
  const at = out.findIndex((t) => t.s === "是");
  if (at >= 0 && out.at(-1)?.s === "的" && is(out[at + 1], "PREP", "T") && is(out.at(-2), "V")) out = [...out.slice(0, at), ...out.slice(at + 1, -1), { s: "了", cat: "ASP", ko: "" }];
  return out;
}

const copula = (n: string) => n + (batchim(n) > 0 ? "이에요" : "예요");

/** 뜻을 몰라서 풀이가 틀리기 쉬운 단어 (이름, 새말, 전문어 등) */
export function unknownWords(tokens: OrderToken[], look: Lookup): string[] {
  const text = tokens.map((t) => t.s).join("");
  const out: string[] = [];
  prepare(tokens.filter((t) => !t.punct), look, (s) => {
    // 잇달아 나온 모르는 글자는 한 단어로 본다: 螺 蛳 粉 → 螺蛳粉
    if (out.length && text.includes(out[out.length - 1] + s)) out[out.length - 1] += s;
    else out.push(s);
  });
  return [...new Set(out)];
}

/** 문장 전체를 한국어 어순으로. 한자가 하나도 없으면 빈 글자 */
export function koreanOrder(tokens: OrderToken[], look: Lookup): string {
  const parts: string[] = [];
  let run: OrderToken[] = [];
  const flush = () => {
    if (!run.length) return;
    const text = clause(foldDe(foldTime(frames(disambiguate(prepare(run, look))))));
    // 피곤하지만, (하지만) …: 앞에서 이미 이은 말은 되풀이하지 않는다
    const before = parts.at(-1) ?? "";
    const twice = /지만,?$/.test(before) ? /^하지만 / : /때문에,?$/.test(before) ? /^그래서 / : null;
    if (text) parts.push(twice ? text.replace(twice, "") : text);
    run = [];
  };
  for (const t of tokens) {
    if (!t.punct) {
      run.push(t);
      continue;
    }
    flush();
    const mark = t.s.replace(/[。．]/g, ".").replace(/[，、；]/g, ",").replace(/？/g, "?").replace(/！/g, "!").replace(/：/g, ":");
    if (/^[.,?!:]+$/.test(mark) && parts.length) parts[parts.length - 1] += mark;
    else parts.push(mark);
  }
  flush();
  return parts
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/(\d+)일 선/g, "$1호선")
    .replace(/줘 (주세요|줘서)/g, "$1")
    .trim();
}
