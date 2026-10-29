import { conceptById } from './content.mjs';

export const difficulties = [
  { id: 'bronze', label: '브론즈', description: '기초', rank: 1 },
  { id: 'silver', label: '실버', description: '중급', rank: 2 },
  { id: 'gold', label: '골드', description: '고급', rank: 3 }
];
export const rank = grade => difficulties.find(d => d.id === grade)?.rank ?? 0;
const ox = (prompt, answer, explanation) => ({ format: 'ox', prompt, choices: ['O', 'X'], correct: answer ? 0 : 1, explanation });
const pick = (prompt, choices, correct, explanation) => ({ format: 'single_choice', prompt, choices, correct, explanation });
const short = (prompt, acceptedAnswers, unit = '', explanation) => ({ format: 'short_answer', prompt, acceptedAnswers, unit, explanation });
const group = (conceptId, difficulty, questions) => ({ conceptId, difficulty, questions });

// Editorial difficulty is provisional; format does not determine the grade.
// Each group has one initial question and two independently worded retries.
export const groups = [
  group('exchange', 'bronze', [
    ox('1달러에 필요한 원화가 1,300원에서 1,400원으로 늘면, 원화 가치는 달러에 비해 낮아진 것이다.', true),
    pick('1달러가 1,200원에서 1,100원이 됐어요. 원화는 달러에 비해?', ['가치가 높아졌어요', '가치가 낮아졌어요', '가치가 반드시 같아요', '통화가 사라졌어요'], 0),
    short('다른 조건이 같을 때 같은 달러를 사는 데 원화가 더 필요해졌어요. 달러에 비해 가치가 낮아진 통화는?', ['원화', '한국 원화', '대한민국 원화', '원'])
  ]),
  group('exchange', 'gold', [
    ox('가상으로 1달러가 1,000원에서 1,250원이 됐어요. 이때 1원으로 살 수 있는 달러의 양은 정확히 25% 줄어든다.', false, '원/달러 표시값은 25% 올랐지만 역수인 달러/원은 1/1000에서 1/1250으로 바뀌어요. 비율은 0.8이므로 20% 줄어요. 실제 환율·투자 전망이 아닌 계산 예시예요.'),
    short('가상으로 1달러가 1,200원에서 1,500원이 됐어요. 같은 100달러를 사는 데 추가로 필요한 원화는 몇 원인가요? 숫자로 적어주세요.', ['30000', '30,000'], '원', '(1,500−1,200)×100=30,000원이에요. 설명을 위한 가상 환율이에요.'),
    pick('가상으로 1달러가 1,000원→1,250원→1,000원으로 바뀌었어요. 원/달러 표시값의 변화율은 순서대로?', ['+25%, −25%', '+20%, −20%', '+25%, −20%', '+20%, −25%'], 2, '첫 변화는 250/1000=25%, 다음은 −250/1250=−20%예요. 비율을 계산하는 기준 금액이 달라요.')
  ]),
  group('purchasing-power', 'bronze', [
    pick('소득과 가진 돈은 같은데 전반적인 물가가 올랐어요. 같은 돈으로 살 수 있는 양은?', ['늘어요', '줄어요', '반드시 같아요', '항상 두 배가 돼요'], 1),
    ox('전반적인 물가가 올라도 가진 돈의 금액만 같으면 그 돈으로 살 수 있는 양은 항상 같다.', false),
    short('돈으로 상품과 서비스를 살 수 있는 정도를 무엇이라고 하나요?', ['구매력', '돈의 구매력', '화폐의 구매력'])
  ]),
  group('purchasing-power', 'silver', [
    short('빵 한 개가 1,000원에서 1,250원이 됐어요. 10,000원으로 지금 살 수 있는 빵은 최대 몇 개인가요?', ['8', '여덟'], '개', '10,000÷1,250=8개예요. 수량은 정수이고 다른 비용은 없다는 가정이에요.'),
    ox('같은 상품의 가격이 10% 오른 뒤 그 오른 가격에서 10% 내리면 처음 가격으로 정확히 돌아온다.', false, '100원이라면 110원이 됐다가 99원이 돼요. 올라갈 때와 내려갈 때의 기준 가격이 달라요.'),
    pick('장바구니 가격과 가진 돈이 모두 똑같이 25% 늘었어요. 그 장바구니를 살 수 있는 개수는?', ['25% 늘어요', '25% 줄어요', '반드시 두 배예요', '같아요'], 3, '예를 들어 가격 100→125, 가진 돈 1,000→1,250이면 둘 다 10개분이에요. 다른 조건은 같다는 가정이에요.')
  ]),
  group('central-bank', 'silver', [
    pick('기준금리 등 통화정책을 수립하고 집행하는 기관은?', ['한국은행', '동네 상점', '개별 아파트 관리사무소', '개인 대출 신청자'], 0),
    short('대한민국의 중앙은행 이름은 무엇인가요?', ['한국은행', '한국 은행', 'Bank of Korea', 'BOK']),
    ox('한국은행이 모든 상점의 판매 가격과 모든 개인의 대출 한도를 직접 정하는 것은 아니다.', true)
  ]),
  group('central-bank', 'gold', [
    pick('세 가지 업무를 구분해보세요. ① 기준금리 등 통화정책 결정 ② 개인의 대출 한도를 일괄 직접 지정 ③ 모든 가게의 가격표 결정. 한국은행의 역할로 맞는 조합은?', ['①만', '①과 ②', '②와 ③', '①·②·③ 모두'], 0, '한국은행은 통화정책을 맡지만 모든 개인의 대출 한도와 모든 상품 가격을 직접 정하지는 않아요.'),
    ox('한 은행이 개인의 대출 한도를 낮췄다는 사실만으로, 한국은행이 그 개인의 한도를 직접 결정했다고 결론 내릴 수 있다.', false, '중앙은행의 통화정책과 개별 금융기관의 대출 심사 결정을 구분해야 해요. 그 사실 하나로 개인 한도를 한국은행이 직접 정했다고 추론할 수 없어요.'),
    pick('‘물가안정을 위해 통화정책을 운용한다’와 ‘상점의 가격표를 직접 정한다’의 관계를 가장 정확하게 설명한 것은?', ['두 일은 항상 동일해요', '첫 역할이 있다고 두 번째 권한도 있다고 볼 수는 없어요', '한국은행은 통화정책을 하지 않아요', '가격표는 모두 중앙은행이 승인해요'], 1)
  ]),
  group('legislature', 'bronze', [
    short('대한민국 헌법에서 입법권이 속한다고 정한 기관은?', ['국회', '대한민국 국회', '대한민국국회']),
    ox('대한민국 헌법 제40조는 입법권이 국회에 속한다고 정한다.', true),
    pick('국회에 속하는 권한은?', ['사법권', '입법권', '모든 개인 대출 심사권', '중앙은행 기준금리 결정권'], 1)
  ]),
  group('legislature', 'silver', [
    pick('국회가 법률을 만드는 권한과 가장 직접 연결되는 말은?', ['사법권', '행정권', '입법권', '통화정책'], 2),
    short('‘입법권은 국회에 속한다’에서 빈칸에 들어갈 말은? 국회가 법률을 만드는 권한인 ___권.', ['입법', '입법권']),
    ox('국회가 법률을 만드는 역할을 설명하면서 이를 ‘입법권’이라고 부르는 것은 적절하다.', true)
  ]),
  group('executive', 'bronze', [
    pick('헌법상 행정권은 어디에 속하나요?', ['대통령을 수반으로 하는 정부', '국회', '한국은행', '법관으로 구성된 법원'], 0),
    short('헌법에서 대통령을 수반으로 하는 어느 조직에 행정권이 속한다고 하나요?', ['정부', '대한민국 정부', '대한민국정부']),
    ox('행정권은 대통령을 수반으로 하는 정부에 속한다.', true)
  ]),
  group('executive', 'gold', [
    pick('헌법 제66조는 대통령의 지위와 행정권의 소속을 구별해요. 올바른 연결은?', ['대통령은 국가원수 / 행정권은 대통령을 수반으로 하는 정부', '대통령은 법원장 / 행정권은 국회', '대통령은 중앙은행장 / 행정권은 법원', '대통령은 국가원수 / 행정권은 모든 개인'], 0, '헌법 제66조 제1항은 대통령의 국가원수 지위, 제4항은 대통령을 수반으로 하는 정부의 행정권을 규정해요.'),
    ox('헌법 제66조에서 대통령이 국가원수라는 점과 행정권이 대통령을 수반으로 하는 정부에 속한다는 점은 함께 규정될 수 있다.', true, '대통령의 지위와 행정권의 소속을 설명하는 서로 다른 항의 내용이에요.'),
    pick('‘행정권은 대통령을 수반으로 하는 정부에 속한다’에서, 권한의 이름과 소속 조직을 순서대로 고르면?', ['입법권 / 정부', '행정권 / 국회', '행정권 / 대통령을 수반으로 하는 정부', '사법권 / 대통령'], 2)
  ]),
  group('judiciary', 'silver', [
    short('헌법에서 법관으로 구성되며 사법권이 속하는 기관은?', ['법원', '대한민국 법원', '대한민국법원']),
    pick('법원에 속하는 권한을 바르게 고르면?', ['통화정책', '사법권', '입법권', '개인 소비계획'], 1),
    ox('헌법상 사법권은 법관으로 구성된 법원에 속한다.', true)
  ]),
  group('judiciary', 'gold', [
    pick('헌법 제101조가 정한 ‘권한 / 소속 기관 / 그 기관의 구성’을 모두 바르게 연결한 것은?', ['사법권 / 법원 / 법관', '입법권 / 법원 / 법관', '사법권 / 국회 / 법관', '사법권 / 법원 / 모든 유권자'], 0, '사법권은 법관으로 구성된 법원에 속한다는 문장에서 세 요소를 구분해요.'),
    ox('헌법 제101조의 내용을 근거로 ‘사법권의 소속이 법원이며, 그 법원은 법관으로 구성된다’고 정리할 수 있다.', true),
    pick('‘사법권이 법원에 속한다’와 ‘법원은 법관으로 구성된다’라는 두 조건을 동시에 만족하는 설명은?', ['사법권의 소속은 국회예요', '사법권이 속한 기관은 법관으로 구성돼요', '법원은 중앙은행을 뜻해요', '사법권과 입법권은 같은 말이에요'], 1)
  ]),
  group('climate', 'bronze', [
    short('오늘 오후의 비·바람처럼 짧은 시간의 대기 상태를 무엇이라고 하나요?', ['날씨', '기상', '날씨 상태']),
    ox('날씨와 기후를 구별할 때 관찰하는 시간의 길이는 중요하다.', true),
    pick('오랜 기간의 평균적인 날씨 모습과 경향을 뜻하는 말은?', ['기후', '오늘의 강수', '순간 풍속', '지진 규모'], 0)
  ]),
  group('climate', 'silver', [
    pick('어떤 지역이 수십 년 동안 겨울에 대체로 건조했다는 기록은 주로 무엇을 설명하나요?', ['한순간의 바람', '오늘 오후 날씨만', '기후', '지진 진도'], 2),
    ox('하루 기온이 낮았다는 사실 하나만으로 그 지역의 오랜 기후 경향 전체를 판정하기는 어렵다.', true, '짧은 기간의 날씨와 장기간의 평균/경향은 구별해야 해요.'),
    short('수십 년에 걸친 평균 기온과 강수의 경향은 날씨와 기후 중 무엇을 설명하나요?', ['기후'])
  ]),
  group('light-year', 'bronze', [
    short('광년은 무엇을 측정하는 단위인가요? 한 단어로 적어주세요.', ['거리', '길이']),
    ox('광년은 별의 나이를 나타내는 단위다.', false),
    pick('광년과 같은 종류의 양을 나타내는 단위는?', ['킬로그램 — 질량', '시간 — 시간의 길이', '킬로미터 — 거리', '도 — 각도'], 2)
  ]),
  group('light-year', 'gold', [
    ox('A별은 4광년 떨어져 있고 3년 전에 밝아졌어요. B별은 7광년 떨어져 있고 5년 전에 밝아졌어요. 지구에서는 B별의 변화를 먼저 보게 된다.', false, '같은 기준의 시각으로 비교하고 상대 운동/거리 변화를 무시한 가상 예시예요. A는 앞으로 4−3=1년, B는 7−5=2년 뒤 보이므로 A가 먼저예요.'),
    short('A별은 6광년 떨어져 있고 4년 전에 밝아졌어요. B별은 9광년 떨어져 있고 8년 전에 밝아졌어요. 앞으로 지구에서 변화를 먼저 볼 별은 A/B 중 무엇인가요?', ['B', 'B별'], '', '같은 기준 시각·거리 변화가 없다는 가정이에요. A는 앞으로 2년, B는 1년 뒤 보이므로 B예요.'),
    pick('3광년 거리 A별과 8광년 거리 B별의 변화가 지구에서 동시에 관측됐어요. 변화가 별에서 실제로 일어난 때를 비교하면?', ['A별에서 5년 먼저', 'B별에서 5년 먼저', '동시에', 'A별에서 11년 먼저'], 1, '같은 시각 기준·거리 변화가 없다는 가정이에요. B의 빛은 5년 더 오래 이동했으므로 변화가 5년 먼저 일어났어요.')
  ]),
  group('earthquake', 'silver', [
    pick('같은 지진이 일어났는데 지역마다 다르게 나타날 수 있는 것은?', ['지진 자체의 규모', '지역별 흔들림인 진도', '지진이 발생한 시각 자체', '해당 지진의 정체'], 1),
    short('지역별로 느끼거나 나타나는 흔들림의 정도를 규모/진도 중 무엇이라고 하나요?', ['진도']),
    ox('하나의 지진에서도 지반이나 진원과의 거리 등에 따라 지역별 진도가 달라질 수 있다.', true)
  ]),
  group('earthquake', 'gold', [
    ox('같은 지진에서 A지역의 진도가 B지역보다 높다면, 다른 정보가 없어도 A지역이 반드시 진원에 더 가깝다고 단정할 수 있다.', false, '진도는 거리뿐 아니라 지반 등의 영향도 받아요. 흔들림이 더 컸다는 정보 하나만으로 거리를 단정할 수는 없어요.'),
    pick('같은 지진인데 두 지역의 흔들림이 달랐어요. 가장 적절한 해석은?', ['규모가 지역마다 달라졌다고 확정', '진도 차이에는 거리와 지반 등이 영향을 줄 수 있음', '진도가 다르면 반드시 다른 지진', '규모와 진도는 항상 동일'], 1),
    pick('지진 자체의 크기와 각 지역의 흔들림을 함께 기록하려고 해요. 올바른 조합은?', ['규모는 지진 자체 / 진도는 지역별 흔들림', '규모는 지역별 흔들림 / 진도는 지진 자체', '규모와 진도 모두 지역과 무관한 같은 값', '진도만 알면 모든 지역의 지반을 확정'], 0)
  ])
];

export const questions = groups.flatMap(g => g.questions.map((q, variant) => {
  const c = conceptById.get(g.conceptId);
  const source = c.id === 'light-year' && g.difficulty === 'gold' ? { label: 'NASA Hubble · 빛의 이동과 과거 관측', url: 'https://science.nasa.gov/mission/hubble/science/science-behind-the-discoveries/time-travel-observing-cosmic-history/', checkedAt: '2026-10-30' } : c.source;
  return { ...q, id: `${g.conceptId}:${g.difficulty}:${variant}`, conceptId: c.id, difficulty: g.difficulty, variant, ...(c.id === 'light-year' && g.difficulty === 'gold' ? { assumptions: '사건 시각은 같은 기준에서 비교하고, 별과 지구 사이 거리 변화·상대 운동을 무시하는 가상 예시예요.' } : {}), explanation: q.explanation ?? c.explanation, source };
}));
export const questionById = new Map(questions.map(q => [q.id, q]));
export const availableGrades = conceptId => difficulties.filter(d => questions.some(q => q.conceptId === conceptId && q.difficulty === d.id)).map(d => d.id);
export function legacyQuestion(conceptId, variant) {
  const c = conceptById.get(conceptId), q = c?.questions[variant];
  return q ? { ...q, id: `legacy:${conceptId}:${variant}`, conceptId, difficulty: 'bronze', format: 'single_choice', explanation: c.explanation, source: c.source } : null;
}
export function normalizeAnswer(value, unit = '') {
  let answer = String(value).normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ko-KR');
  if (unit && answer.endsWith(unit)) answer = answer.slice(0, -unit.length).trim();
  return answer;
}
export function isCorrect(q, answer) {
  return q.format === 'short_answer'
    ? q.acceptedAnswers.some(a => normalizeAnswer(a, q.unit) === normalizeAnswer(answer, q.unit))
    : answer === q.correct;
}
export const gradeLabel = grade => difficulties.find(d => d.id === grade)?.label ?? '기존 발견';
