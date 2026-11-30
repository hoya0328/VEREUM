export const CONTENT_VERSION = '2026-10-30.2';
export const DAY = 86_400_000;
export const RULES = Object.freeze({ newPerDay: 3, questionsPerDay: 5, retryTokens: 3, retriesPerTarget: 2, newPoints: 20, newXp: 10, correctBonus: 5, reviewPoints: 10, reviewXp: 5, reviewBonus: 5, firstReviewDelay: 2 * DAY });

export const regions = [
  { id: 'harbor', name: '무역항의 섬', short: '무역항', domain: '생활경제', description: '장보기, 거래와 경제 뉴스에서 만나는 말', image: '/assets/harbor-world-v2.webp' },
  { id: 'civic', name: '시민의 섬', short: '시민의 섬', domain: '사회·미디어', description: '동네의 규칙부터 뉴스와 온라인에서 만나는 말', image: '/assets/civic-world-v2.webp' },
  { id: 'science', name: '별빛 연구섬', short: '별빛 연구섬', domain: '우주·항공', description: '별과 행성, 우주 탐사, 비행기의 말', image: '/assets/science-world-v2.webp' },
  { id: 'history', name: '한양 기록섬', short: '한양', domain: '한국사 · 조선', description: '기록과 배움, 도성과 제도로 만나는 조선의 말', image: '/assets/illustrated/history-chapter.webp' }
];

export const catalog = [
  { id: 'ocean-cape', slot: 'outfit', name: '바다빛 망토', price: 40, description: '바다를 닮은 푸른 망토. 두 탐험가 모두 입을 수 있어요.', image: '/assets/male-ocean.webp' },
  { id: 'star-badge', slot: 'accessory', name: '별빛 배지', price: 30, description: '작은 발견을 기념하는 반짝이는 탐험 배지.', image: '/assets/star-badge.svg' }
];

const source = (label, url) => ({ label, url, checkedAt: '2026-10-30' });
const law = n => source(`대한민국헌법 제${n}조`, `https://www.law.go.kr/LSW/lsSideInfoP.do?docCls=jo&joBrNo=00&joNo=${String(n).padStart(4, '0')}&lsiSeq=61603&urlMode=lsScJoRltInfoR`);
const question = (prompt, choices, correct) => ({ prompt, choices, correct });
export const concepts = [
  { id: 'exchange', regionId: 'harbor', title: '환율의 방향', summary: '같은 달러를 사는 데 원화가 더 필요하면 원화 가치는 달러에 비해 낮아져요.',
    explanation: '1달러를 사는 데 1,300원이 들다가 1,400원이 들면 원화가 더 많이 필요해요. 이때 원화의 가치는 달러에 비해 낮아졌다고 해요. 숫자는 설명을 위한 가상 예시이며 실제 환율 안내가 아니에요.',
    source: source('한국은행 · 환율', 'https://www.bok.or.kr/portal/bbs/B0000273/view.do?menuNo=700805&nttId=10056517'),
    questions: [question('1달러가 1,300원에서 1,400원이 됐어요. 원화의 가치는?', ['달러에 비해 낮아졌어요', '달러에 비해 높아졌어요'], 0), question('어제 1달러를 사는 데 1,200원, 오늘은 1,100원이 필요해요. 원화는 달러에 비해?', ['가치가 낮아졌어요', '가치가 높아졌어요'], 1), question('같은 달러 금액의 물건을 사는데 필요한 원화가 늘었어요. 어떤 상황일까요?', ['달러에 비해 원화 가치가 낮아진 상황', '달러에 비해 원화 가치가 높아진 상황'], 0)] },
  { id: 'purchasing-power', regionId: 'harbor', title: '돈의 구매력', summary: '전반적인 물가가 오르면 같은 돈으로 살 수 있는 양이 줄어요.',
    explanation: '구매력은 돈으로 상품과 서비스를 살 수 있는 정도예요. 소득과 가진 돈은 그대로인데 전반적인 물가가 오르면 같은 금액으로 살 수 있는 양은 줄어들어요.',
    source: source('한국은행 · 화폐의 실질가치', 'https://www.bok.or.kr/portal/bbs/P0001949/list.do?menuNo=200156&pageIndex=10'),
    questions: [question('소득은 그대로인데 전반적인 물가가 올랐어요. 같은 돈으로 살 수 있는 양은?', ['더 많아져요', '더 적어져요'], 1), question('장바구니의 물건들이 전반적으로 비싸졌지만 가진 돈은 같아요. 돈의 구매력은?', ['줄어들어요', '늘어나요'], 0), question('같은 돈으로 예전보다 적은 상품을 살 수 있게 됐어요. 어떤 뜻일까요?', ['돈의 구매력이 높아졌어요', '돈의 구매력이 낮아졌어요'], 1)] },
  { id: 'central-bank', regionId: 'harbor', title: '중앙은행의 역할', summary: '한국은행은 기준금리 등 통화정책을 수립하고 집행하는 중앙은행이에요.',
    explanation: '한국은행은 물가안정 등을 위해 통화정책을 수립하고 집행해요. 개인의 대출 한도나 모든 상품의 가격을 직접 정하는 기관은 아니에요.',
    source: source('한국은행 · 하는 일', 'https://www.bok.or.kr/portal/submain/submain/bokIntrcn.do?menuNo=200176&viewType=SUBMAIN'),
    questions: [question('한국은행이 하는 일에 해당하는 것은 무엇일까요?', ['개인의 대출 한도를 직접 정하기', '기준금리 등 통화정책을 결정하기'], 1), question('기준금리를 정하는 것과 가장 관련이 깊은 기관은?', ['한국은행', '동네 상점'], 0), question('중앙은행인 한국은행의 역할을 바르게 설명한 것은?', ['모든 가게의 판매 가격을 직접 정해요', '물가안정 등을 위한 통화정책을 맡아요'], 1)] },
  { id: 'legislature', regionId: 'civic', title: '입법권과 국회', summary: '헌법 제40조는 입법권이 국회에 속한다고 정해요.',
    explanation: '입법권은 법률을 만드는 권한을 뜻해요. 대한민국헌법 제40조는 입법권이 국회에 속한다고 정하고 있어요.', source: law(40),
    questions: [question('대한민국 헌법에서 입법권이 속한다고 정한 기관은?', ['법원', '국회'], 1), question('헌법상 국회에 속하는 권한은 무엇일까요?', ['입법권', '사법권'], 0), question('‘입법권은 국회에 속한다’는 설명은 맞을까요?', ['맞아요', '아니에요'], 0)] },
  { id: 'executive', regionId: 'civic', title: '행정권과 정부', summary: '행정권은 대통령을 수반으로 하는 정부에 속해요.',
    explanation: '대한민국헌법 제66조 제4항은 행정권이 대통령을 수반으로 하는 정부에 속한다고 정해요. 입법·행정·사법의 기본 역할을 구분해보세요.', source: law(66),
    questions: [question('헌법에서 행정권이 속한다고 정한 곳은?', ['대통령을 수반으로 하는 정부', '국회'], 0), question('대통령을 수반으로 하는 정부에 속하는 권한은?', ['사법권', '행정권'], 1), question('행정권과 가장 직접 연결되는 곳을 골라보세요.', ['법관으로 구성된 법원', '대통령을 수반으로 하는 정부'], 1)] },
  { id: 'judiciary', regionId: 'civic', title: '사법권과 법원', summary: '사법권은 법관으로 구성된 법원에 속해요.',
    explanation: '대한민국헌법 제101조 제1항은 사법권이 법관으로 구성된 법원에 속한다고 정해요. 국회·정부·법원의 기본 역할을 함께 기억해보세요.', source: law(101),
    questions: [question('헌법에서 사법권이 속한다고 정한 곳은?', ['법관으로 구성된 법원', '한국은행'], 0), question('법관으로 구성된 법원에 속하는 권한은?', ['입법권', '사법권'], 1), question('사법권과 가장 직접 연결되는 기관은?', ['국회', '법원'], 1)] },
  { id: 'climate', regionId: 'science', title: '날씨와 기후', summary: '날씨는 짧은 시간의 상태, 기후는 오랜 기간의 평균적인 모습과 경향이에요.',
    explanation: '날씨는 짧은 시간의 비·바람·기온 같은 상태예요. 기후는 여러 해에 걸쳐 나타나는 날씨의 평균적인 모습과 경향을 뜻해요. 관찰하는 시간의 길이가 중요한 차이예요.',
    source: source('NASA · 날씨와 기후', 'https://science.nasa.gov/climate-change/faq/whats-the-difference-between-weather-and-climate/'),
    questions: [question('오늘의 날씨와 기후를 가르는 가장 중요한 차이는?', ['관찰하는 시간의 길이', '관찰하는 나라의 크기'], 0), question('‘오늘 오후에 비가 온다’는 주로 무엇에 대한 설명일까요?', ['오랜 기간의 기후', '짧은 시간의 날씨'], 1), question('여러 해에 걸친 평균적인 기온·강수 경향을 말할 때 알맞은 단어는?', ['날씨', '기후'], 1)] },
  { id: 'light-year', regionId: 'science', title: '광년은 거리', summary: '광년은 빛이 1년 동안 이동하는 거리를 뜻해요.',
    explanation: '광년은 시간처럼 들리지만 거리의 단위예요. 빛이 1년 동안 이동하는 거리를 뜻하며, 매우 먼 우주 공간의 거리를 표현할 때 사용해요.',
    source: source('NASA · 광년', 'https://science.nasa.gov/exoplanets/what-is-a-light-year/'),
    questions: [question('별까지의 거리를 말할 때 쓰는 ‘1광년’은?', ['별이 한 살 더 먹는 시간', '빛이 1년 동안 이동하는 거리'], 1), question('‘광년’은 어떤 종류의 단위일까요?', ['거리', '질량'], 0), question('빛이 1년 동안 이동한 거리를 무엇이라고 할까요?', ['1광년', '1시간'], 0)] },
  { id: 'earthquake', regionId: 'science', title: '지진의 규모와 진도', summary: '규모는 지진 자체의 크기, 진도는 지역별 흔들림의 정도예요.',
    explanation: '규모는 지진 자체의 크기를 나타내요. 진도는 각 지역에서 나타나는 흔들림의 정도여서 진원과의 거리나 지반 등에 따라 달라질 수 있어요.',
    source: source('USGS · 규모와 진도', 'https://www.usgs.gov/programs/earthquake-hazards/earthquake-magnitude-energy-release-and-shaking-intensity?qt-science_center_objects=0'),
    questions: [question('같은 지진인데 지역마다 다르게 나타날 수 있는 것은?', ['그 지역에서의 흔들림인 진도', '지진 자체의 크기인 규모'], 0), question('지진 자체의 크기를 나타내는 용어는?', ['진도', '규모'], 1), question('지반이나 진원과의 거리 때문에 달라질 수 있는 흔들림의 정도는?', ['진도', '규모'], 0)] }
];
export const conceptById = new Map(concepts.map(c => [c.id, c]));
export const regionById = new Map(regions.map(r => [r.id, r]));
const serviceDayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
export function serviceDay(ms) { return serviceDayFormatter.format(new Date(ms)); }
