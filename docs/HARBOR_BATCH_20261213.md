# 생활경제 문제 300개 (검토용)

2026-12-14 작성 · **새 문제 270개는 아직 출제에 켜지 않음**

| 등급 | 출제 중 | 새 원고 | 합계 |
|---|---|---|---|
| 브론즈 | 10 | 90 | 100 |
| 실버 | 10 | 90 | 100 |
| 골드 | 10 | 90 | 100 |

원고: `content/drafts/harbor-batch-20261213.json`, `harbor-batch2-silver.json`, `harbor-batch2-gold.json` · 규칙 검사: `tests/harbor-draft.test.mjs`
출제 중 30개는 `content/reviewed/discovery.json`에 있으며 이 문서에는 다시 싣지 않습니다.

## 검토 범위와 한계

- 문제와 정답의 일치, 오답이 정답처럼 읽히는지는 작성자(AI)가 직접 다시 읽었습니다. 독립 검토가 아닙니다.
- 등급은 AI 편집 기준입니다. 실제 풀이 기록으로 맞춘 난도가 아닙니다.
- 용어 35개를 새로 골랐습니다(실버 7, 골드 28). 뜻이 밋밋하거나 문장형이던 은행 용어를 대신합니다. 새 용어의 근거는 대부분 위키백과입니다.
- 나머지 용어의 근거 링크는 `content/reviewed/bank.json`에서 가져왔습니다. 2026-12-15에 깨진 링크(법령 조문 주소, CFPB 용어집, 분쟁조정)를 교체하고 법령 조문 제목을 브라우저에서 대조했습니다. 자동 접속만 막는 사이트는 그대로 두었고, 같은 날 2차 검수에서 근거 본문을 대조해 17곳의 근거를 바꾸거나 더했고, 정답이 틀리거나 둘인 문항은 없었습니다(해당 단락만 읽음, 오답 보기의 경제 사실을 문항마다 새로 검색하지는 않음).

## 2차 검수 (교수 역할 AI, 2026-12-14)

300문항을 모두 읽고 심각 5, 권장 23, 사소 6건을 지적했고, 새 원고에 해당하는 것을 반영했습니다. 실제 사람 전문가의 감수는 아닙니다. 2026-12-15에 등급 지적도 반영했습니다. 42문항의 등급을 맞바꾸고 오답 보기를 다시 짰습니다(등급별 100개 유지, 출제 중 30개는 그대로). 은행 용어 39개는 `bank.json`과 등급이 달라졌으며 목록은 `harbor-batch-20261213.json`의 `regraded`에 있습니다. 바꾼 뒤의 등급과 보기는 교수 역할의 재검수를 받지 않았습니다.

같은 날 출제 중인 디폴트 효과·외부효과의 보기와 발문, 문제은행의 수요·공급 해설도 고쳤습니다. 반영하지 않은 것은 용어 표현 하나입니다(부당약관보다 불공정약관이 흔함).

## 카드 그림 (2026-12-15)

- 원고 270문항의 앞면 그림: `design/card-art-batch-20261213/cards/` (600×840 webp, 파일명은 `bank.json` 카드 id, 새 용어 35개는 `new-NNN`). 출제 중 30문항은 기존 `public/assets/edition/cards/`.
- 부품 `objects.js`, 카드별 조합 `specs.txt`(이름|물체|보조 물체|색, 같은 조합 없음). 그림은 부품 조합이며 카드마다 새로 조형한 것은 아닙니다.
- 뒷면은 앱 규칙대로 분야·등급 공통 3종이라 새로 그리지 않았습니다.
- 다시 그리기: `.claude/launch.json`의 `card-batch`를 켜고 `render.html?missing`(빠진 것만) 또는 `?only=이름,이름`.
- 2026-12-15 앱에 반영: `scripts/compile-harbor.mjs`가 `content/reviewed/harbor-batch.json`을 만들고 출제 목록에 더합니다(총 378). 그림은 `public/assets/edition/cards/<id>.webp`로 복사했고 목록은 `public/edition/art-ids.js`. 은행에 있던 235장은 id·일련번호를 유지한 채 보관에서 출제로 옮겼고, 그중 등급을 조정한 카드는 새 등급으로 보입니다. 새 낱말 35장은 새 id를 받았습니다.
- 2026-12-15 검수 후 9장(블랙스완, 정신적 회계, 인플레이션 기대, 회색 코뿔소, 다크패턴, 구두계약, 설명의무, 화폐착각, 미끼상품)을 다시 그렸습니다. 다크패턴은 처음 30장 중 하나라 `card-concepts-20261208/export_art.py`를 다시 돌리면 예전 그림으로 돌아갑니다.
- 2026-12-15 사회·미디어·우주·항공·한국사의 78장도 같은 방식으로 그려, 출제 378장 모두 전용 그림이 있습니다(지정은 `specs.txt` 아래쪽).
- `gallery.html`은 `node design/card-art-batch-20261213/build-gallery.mjs`로 만들며 서버 없이 열립니다.

## 먼저 풀어볼 30개

3번, 7번, 13번, 22번, 33번, 35번, 39번, 47번, 52번, 70번, 73번, 74번, 95번, 96번, 101번, 106번, 139번, 156번, 163번, 165번, 169번, 170번, 173번, 220번, 225번, 228번, 258번, 259번, 260번, 268번

보기의 **굵은 글씨**가 정답입니다. 화면에서는 순서가 섞입니다.

## 브론즈

### 1. 브론즈

지난달에 쓴 카페, 교통, 식비를 날짜별로 적어 모았어요. 돈이 어디로 갔는지 한눈에 보여 주는 이 기록을 뭐라고 할까요?

청구서 / 예산 / **가계부** / 급여명세서

힌트: 앞으로 쓸 계획이 아니라 이미 쓴 내역이에요. · [근거](https://www.consumerfinance.gov/archive/blog/track-your-spending-with-this-easy-tool/)

### 2. 브론즈

가계를 살펴보니 월세와 통신 기본요금은 덜 쓰려고 해도 매달 거의 같은 금액이 나가요. 이런 지출을 뭐라고 할까요?

**고정비** / 변동비 / 저축 / 비상자금

힌트: 이번 달에 덜 움직여도 금액이 그대로인지 봐요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 3. 브론즈

이번 달은 외식을 자주 해서 식비가 지난달보다 훨씬 늘었어요. 이렇게 내 선택과 사용량에 따라 오르내리는 지출은?

이자 / 예산 / **변동비** / 고정비

힌트: 월세처럼 매번 같은 금액은 아니에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 4. 브론즈

갑자기 냉장고가 고장 났지만, 이런 때 쓰려고 따로 모아 둔 돈이 있어 빚 없이 고쳤어요. 이 돈을 뭐라고 할까요?

퇴직급여 / 보증금 / **비상자금** / 계약금

힌트: 여행처럼 미리 정한 일에 쓰는 돈이 아니에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 5. 브론즈

월초에 식비 40만 원, 교통비 10만 원처럼 쓸 금액을 미리 나눠 정했어요. 이렇게 세운 계획의 이름은?

가계부 / 청구서 / 영수증 / **예산**

힌트: 돈을 쓰기 전에 만드는 것이에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 6. 브론즈

월급을 받자마자 일부를 쓰지 않고 내년 여행을 위해 남겨 두었어요. 이 행동을 뭐라고 할까요?

대출 / **저축** / 소비 / 송금

힌트: 지금 쓰는 대신 뒤로 미뤘어요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 7. 브론즈

회사에서 받은 급여에 맡긴 돈에서 붙은 이자까지, 한 달 동안 새로 들어온 경제적 몫이에요. 이것을 넓게 부르는 말은?

**소득** / 자산 / 부채 / 저축

힌트: 갚아야 하는 빌린 돈은 여기에 들어가지 않아요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 8. 브론즈

배가 고파 점심을 사 먹고, 머리를 다듬으려 미용실에 값을 치렀어요. 필요를 채우려 재화와 서비스를 쓰는 이런 활동은?

저축 / 도매 / 무역 / **소비**

힌트: 남겨 두는 것의 반대편에 있어요. · [근거](https://eiec.kdi.re.kr/material/clickView.do?cidx=2140&click_yymm=201512)

### 9. 브론즈

내 재산을 정리하며 통장 잔액과 소유한 집, 가지고 있는 주식을 한 칸에 적었어요. 이렇게 값어치 있는 보유 자원을 뭐라고 할까요?

**자산** / 비용 / 매출 / 부채

힌트: 앞으로 갚을 것이 아니라 가지고 있는 것이에요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 10. 브론즈

집을 사며 빌린 돈과 아직 갚지 않은 카드 대금을 재산 목록의 반대쪽에 적었어요. 이 쪽의 이름은?

자산 / **부채** / 저축 / 보험금

힌트: 언젠가 내 돈에서 나가야 할 몫이에요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 11. 브론즈

쓰지 않는 돈을 은행에 맡겨 두고 통장에서 관리해요. 금융기관에 돈을 맡기는 이 거래를 통틀어 뭐라고 할까요?

송금 / **예금** / 대출 / 환전

힌트: 돈을 빌리는 쪽과는 방향이 반대예요. · [근거](https://edie.fdic.gov/glossary.html)

### 12. 브론즈

목돈은 없지만 매달 20만 원씩 1년 동안 넣어 모으기로 은행과 약속했어요. 이런 상품은?

정기예금 / **적금** / 저축 / 대출

힌트: 처음에 한꺼번에 맡기지 않고 나눠 넣어요. · [근거](https://image.kebhana.com/cont/download/documents/manual/0100319000101_20260316_m.pdf)

### 13. 브론즈

이미 모은 500만 원을 1년 동안 그대로 맡기기로 하고 은행에 넣었어요. 이 상품의 이름은?

주식 / **정기예금** / 대출 / 적금

힌트: 한 번에 맡기고 정한 기간을 기다려요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 14. 브론즈

은행에 1년 맡긴 돈을 찾으니 처음 넣은 것보다 조금 더 들어 있어요. 돈을 맡긴 대가로 더해진 이 금액은?

보험료 / **이자** / 배당 / 원금

힌트: 빌릴 때는 내가 내고 맡길 때는 받아요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 15. 브론즈

친구에게 100만 원을 빌리고 나중에 105만 원을 갚기로 했어요. 여기서 처음 빌린 100만 원을 뭐라고 할까요?

**원금** / 위약금 / 이자 / 계약금

힌트: 덧붙는 금액을 계산할 때 바탕이 돼요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 16. 브론즈

1년짜리 예금을 넣은 지 꼭 1년이 되어 돈을 찾을 수 있다는 알림이 왔어요. 약정한 기간이 끝나는 이 시점은?

중도해지 / 결제일 / 연체 / **만기**

힌트: 계약 때 정해 둔 마지막 날이에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 17. 브론즈

전세 자금이 모자라 은행에서 돈을 받고, 정해진 방식으로 갚겠다고 약속했어요. 이 거래는?

송금 / 예금 / 환전 / **대출**

힌트: 받은 돈은 내 것이 아니라 돌려줄 돈이에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 18. 브론즈

빌린 돈 가운데 이번 달 몫을 약속대로 은행에 돌려주었어요. 이렇게 빌린 돈을 갚는 일은?

대출 / **상환** / 환불 / 저축

힌트: 돈이 빌려준 쪽으로 되돌아가요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 19. 브론즈

통신요금 납부일이 지났는데 아직 내지 못해 안내 문자가 왔어요. 약속한 지급일을 넘긴 이 상태는?

결제일 / 만기 / **연체** / 상환

힌트: 안 낸 것이 아니라 제때를 넘긴 것이 핵심이에요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 20. 브론즈

카드로 결제하자 연결된 통장 잔액이 곧바로 줄었어요. 잔액이 모자라면 결제가 안 되는 이 카드는?

자동이체 / **체크카드** / 신용카드 / 현금영수증

힌트: 나중에 모아서 내는 방식이 아니에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 21. 브론즈

이번 달에 여러 번 결제했는데 통장에서는 바로 빠지지 않고, 다음 달 정한 날에 한꺼번에 청구됐어요. 이 카드는?

체크카드 / 현금영수증 / **신용카드** / 자동이체

힌트: 먼저 쓰고 뒤에 대금을 내요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 22. 브론즈

가게에서 현금으로 계산하며 휴대전화 번호를 알려 주었더니 거래 사실이 전산에 남았어요. 이것은?

**현금영수증** / 청구서 / 급여명세서 / 신용카드

힌트: 카드가 아닌 현금 거래를 기록해요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95/%EC%A0%9C162%EC%A1%B0%EC%9D%983)

### 23. 브론즈

60만 원짜리 가전을 사며 여섯 달에 걸쳐 10만 원씩 내기로 했어요. 이런 결제 방식은?

구독 / 일시불 / **할부** / 선불

힌트: 한 번에 내지 않고 값을 쪼개요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 24. 브론즈

계산대에서 몇 개월로 나눌지 묻자, 나누지 않고 전액을 한 번에 내겠다고 했어요. 이 방식은?

정기배송 / **일시불** / 할부 / 후불

힌트: 개월 수를 고르지 않았어요. · [근거](https://docs.tosspayments.com/resources/glossary/card-installment)

### 25. 브론즈

매달 25일이면 따로 누르지 않아도 월세가 내 계좌에서 집주인 계좌로 빠져나가요. 이 방식은?

중도해지 / 현금영수증 / **자동이체** / 환전

힌트: 한 번 조건을 정해 두면 반복해서 보내요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 26. 브론즈

전기를 쓴 뒤 이번 달 사용량과 내야 할 금액, 납부 기한이 적힌 문서가 왔어요. 이 문서는?

약관 / 영수증 / 급여명세서 / **청구서**

힌트: 아직 내기 전에 받아요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 27. 브론즈

물건값을 치른 뒤 무엇을 얼마에 샀는지 적힌 종이를 받았어요. 교환하러 갈 때 거래를 보여 주는 이 증빙은?

**영수증** / 가계부 / 약관 / 청구서

힌트: 돈을 이미 주고받은 뒤의 기록이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C474%EC%A1%B0)

### 28. 브론즈

신용카드로 쓴 금액이 매달 14일에 통장에서 빠지도록 정해 두었어요. 이 14일을 뭐라고 할까요?

연체 / **결제일** / 만기 / 보증기간

힌트: 산 날이 아니라 돈이 나가는 날이에요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 29. 브론즈

마트에서 라면 다섯 봉지를 한 포장에 담아 하나의 상품처럼 팔고 있어요. 이런 판매 방식은?

정기배송 / **묶음판매** / 도매 / 중고거래

힌트: 낱개를 여러 개 합쳐 내놓았어요. · [근거](https://openstax.org/books/introduction-business/pages/11-9-pricing-strategies-and-future-trends)

### 30. 브론즈

책값은 그대로인데 집까지 보내 주는 값이 3천 원 따로 붙었어요. 이 항목은?

보증금 / **배송비** / 계약금 / 위약금

힌트: 물건이 이동하는 데 드는 값이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EC%83%81%EA%B1%B0%EB%9E%98%EB%93%B1%EC%97%90%EC%84%9C%EC%9D%98%EC%86%8C%EB%B9%84%EC%9E%90%EB%B3%B4%ED%98%B8%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C13%EC%A1%B0)

### 31. 브론즈

산 지 8개월 된 청소기가 고장 났는데, 1년 안이라 정해진 조건에 따라 무상 수리를 받았어요. 이 1년을 뭐라고 할까요?

청약철회 / 만기 / **보증기간** / 결제일

힌트: 제조사가 책임지겠다고 약속한 시간이에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 32. 브론즈

다 읽은 만화책 전집을 동네 사람에게 다시 팔았어요. 한 번 소유했던 물건이 새 주인을 만나는 이런 거래는?

도매 / **중고거래** / 소매 / 묶음판매

힌트: 새 상품을 사고파는 것이 아니에요. · [근거](https://www.kca.go.kr/webzine/board/view?div=kca_2208&linkId=445&menuId=MENU00307)

### 33. 브론즈

매달 정해진 이용료를 내는 동안 영상 서비스를 볼 수 있어요. 이렇게 주기마다 대가를 내고 이용하는 방식은?

**구독** / 일시불 / 할부 / 후불

힌트: 물건 하나를 사서 영원히 갖는 것과 달라요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 34. 브론즈

생수가 떨어지기 전에 2주마다 한 상자씩 알아서 도착하도록 신청했어요. 이 서비스는?

묶음판매 / 배송비 / 중고거래 / **정기배송**

힌트: 약속한 주기마다 물건이 와요. · [근거](https://consumer.ftc.gov/articles/getting-and-out-free-trials-auto-renewals-and-negative-option-subscriptions)

### 35. 브론즈

교통카드에 먼저 2만 원을 채워 두고 버스를 탈 때마다 차감해요. 이용하기 전에 값을 치르는 이 방식은?

**선불** / 현금영수증 / 할부 / 후불

힌트: 돈이 서비스보다 앞서 나가요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 36. 브론즈

이번 달에 전화를 쓰고 난 다음 달에 요금을 냈어요. 먼저 이용한 뒤 값을 치르는 이 방식은?

계약금 / 일시불 / 선불 / **후불**

힌트: 서비스가 돈보다 앞서요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 37. 브론즈

회원 가입을 하려니 사업자가 모든 이용자에게 똑같이 적용하려고 미리 만든 긴 계약 문구가 나왔어요. 이것은?

**약관** / 급여명세서 / 영수증 / 청구서

힌트: 손님마다 새로 협상해 쓰는 글이 아니에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%95%BD%EA%B4%80%EC%9D%98%EA%B7%9C%EC%A0%9C%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C2%EC%A1%B0)

### 38. 브론즈

약속한 사용 기간을 채우지 않고 그만두려 하니, 계약서에 정해 둔 금액을 더 내야 했어요. 이 돈은?

**위약금** / 보증금 / 배송비 / 이자

힌트: 약속을 지키지 않을 때를 대비해 미리 정했어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C398%EC%A1%B0)

### 39. 브론즈

집을 빌리기로 하면서 전체 금액의 일부를 먼저 건네고 계약을 맺었어요. 이때 먼저 낸 돈은?

배송비 / 위약금 / **계약금** / 보험료

힌트: 계약을 맺는 순간에 오가요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C565%EC%A1%B0)

### 40. 브론즈

월세방에 들어가며 큰 돈을 맡겼고, 밀린 돈이나 파손이 없으면 나갈 때 돌려받기로 했어요. 이 돈은?

임대료 / 위약금 / **보증금** / 수수료

힌트: 값으로 치르는 것이 아니라 맡겨 두는 것이에요. · [근거](https://www.gov.wales/secure-occupation-contracts-guidance-html)

### 41. 브론즈

창고를 한 달 빌려 쓰는 대가로 30만 원을 냈어요. 빌려 쓴 값인 이 돈은?

보험료 / **임대료** / 계약금 / 보증금

힌트: 나중에 돌려받는 돈이 아니에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C618%EC%A1%B0)

### 42. 브론즈

2년 약정 적금을 1년 만에 끝내고 돈을 찾았어요. 정한 기간 전에 계약을 마치는 이 일은?

청약철회 / 만기 / 환불 / **중도해지**

힌트: 기간을 다 채우지 않았어요. · [근거](https://image.kebhana.com/cont/download/documents/manual/0100319000101_20260316_m.pdf)

### 43. 브론즈

산 신발에 문제가 있어 돌려주고 낸 돈을 다시 받았어요. 이것을 뭐라고 할까요?

리콜 / **환불** / 상환 / 위약금

힌트: 다른 물건으로 바꾼 것이 아니라 돈이 돌아왔어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EC%83%81%EA%B1%B0%EB%9E%98%EB%93%B1%EC%97%90%EC%84%9C%EC%9D%98%EC%86%8C%EB%B9%84%EC%9E%90%EB%B3%B4%ED%98%B8%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C18%EC%A1%B0)

### 44. 브론즈

월급날 받은 문서에 기본급과 수당, 빠진 세금과 보험료가 항목별로 적혀 있어요. 이 문서는?

영수증 / 청구서 / **급여명세서** / 가계부

힌트: 임금이 어떻게 계산됐는지 보여 줘요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B7%BC%EB%A1%9C%EA%B8%B0%EC%A4%80%EB%B2%95/%EC%A0%9C48%EC%A1%B0)

### 45. 브론즈

채용 공고의 월 300만 원은 세금과 보험료를 빼기 전 금액이래요. 이 금액을 뭐라고 할까요?

보험료 / **세전급여** / 실수령액 / 퇴직급여

힌트: 통장에 실제로 들어오는 숫자보다 커요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 46. 브론즈

계약한 월급에서 이것저것 빠지고 통장에 270만 원이 들어왔어요. 실제로 손에 쥔 이 금액은?

보증금 / 세전급여 / **실수령액** / 근로소득

힌트: 빠질 것이 모두 빠진 뒤의 숫자예요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 47. 브론즈

회사에 고용돼 일하고 급여를 받았어요. 세금에서 이런 종류의 수입을 뭐라고 부를까요?

퇴직급여 / 이자 / 배당 / **근로소득**

힌트: 자기 가게를 꾸려 번 돈과는 구분돼요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95/%EC%A0%9C20%EC%A1%B0)

### 48. 브론즈

1년 동안 월급에서 미리 낸 세금과 실제로 낼 세금을 따져, 더 냈으면 돌려받고 덜 냈으면 더 내요. 이 절차는?

청구서 / **연말정산** / 급여명세서 / 환불

힌트: 회사원이 해가 바뀔 무렵 챙겨요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95/%EC%A0%9C137%EC%A1%B0)

### 49. 브론즈

아프거나 일자리를 잃는 위험에 대비해, 법에 따라 여러 사람이 함께 돈을 나눠 내는 공적 제도를 통틀어 뭐라고 할까요?

예금자보호 / **사회보험** / 보험금 / 비상자금

힌트: 내가 원해서 고르는 민간 상품과 달라요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 50. 브론즈

오래 다닌 회사를 그만두자 법에서 정한 요건에 따라 목돈이 지급됐어요. 이 급여는?

**퇴직급여** / 배당 / 실수령액 / 보험금

힌트: 일을 마치며 받는 몫이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B7%BC%EB%A1%9C%EC%9E%90%ED%87%B4%EC%A7%81%EA%B8%89%EC%97%AC%EB%B3%B4%EC%9E%A5%EB%B2%95/%EC%A0%9C2%EC%A1%B0)

### 51. 브론즈

뉴스에서 식료품, 교통, 주거 등 여러 값을 한데 묶어 본 수준이 작년보다 높다고 해요. 이 '수준'을 부르는 말은?

**물가** / 매출 / 수요 / 공급

힌트: 물건 하나의 값이 아니라 전체를 봐요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 52. 브론즈

더워지자 시원한 음료를 사고 싶고 값을 치를 수도 있는 사람들이 있어요. 이렇게 돈을 내고 재화나 서비스를 사려는 욕구를 뭐라고 할까요?

재고 / 품귀 / 공급 / **수요**

힌트: 파는 쪽이 아니라 사는 쪽의 이야기예요. · [근거](https://openstax.org/books/principles-economics-3e/pages/3-1-demand-supply-and-equilibrium-in-markets-for-goods-and-services)

### 53. 브론즈

농가와 공장이 값을 받고 상품을 시장에 내다 팔려고 해요. 이렇게 팔려는 쪽의 욕구를 뭐라고 할까요?

소비 / 매출 / **공급** / 수요

힌트: 사는 쪽이 아니라 내놓는 쪽이에요. · [근거](https://openstax.org/books/principles-economics-3e/pages/3-1-demand-supply-and-equilibrium-in-markets-for-goods-and-services)

### 54. 브론즈

인기 간식을 찾는 사람은 몰리는데 가게마다 진열대가 비어 구하기 어려워요. 이 상태는?

흑자 / 적자 / **품귀** / 재고

힌트: 원하는 만큼 물건이 따라오지 못해요. · [근거](https://openstax.org/books/principles-economics-3e/pages/3-1-demand-supply-and-equilibrium-in-markets-for-goods-and-services)

### 55. 브론즈

지난달 들여온 우산이 아직 팔리지 않고 창고에 쌓여 있어요. 이렇게 보유 중인 상품을 뭐라고 할까요?

공급망 / 매출 / **재고** / 품귀

힌트: 이미 팔린 것은 빼고 남은 것이에요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 56. 브론즈

시장 새벽 거래에서 동네 가게 주인들에게 채소를 상자째 팔아요. 되팔 사업자를 상대로 하는 이 거래는?

중고거래 / 소매 / 수출 / **도매**

힌트: 먹으려는 손님에게 파는 것이 아니에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 57. 브론즈

동네 마트에서 집에서 먹으려는 손님에게 두부 한 모를 팔았어요. 최종 소비자에게 파는 이 거래는?

무역 / **소매** / 도매 / 수입

힌트: 산 사람이 다시 팔지 않아요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 58. 브론즈

국내 공장에서 만든 화장품을 해외 구매자에게 팔아 보냈어요. 우리나라 입장에서 이 활동은?

**수출** / 도매 / 수입 / 환전

힌트: 물건이 나라 밖으로 나가요. · [근거](https://guides.loc.gov/international-economics-and-trade/international-trade)

### 59. 브론즈

외국 농장의 바나나를 사서 국내로 들여왔어요. 이렇게 해외 상품을 들여오는 활동은?

수출 / 소매 / 송금 / **수입**

힌트: 국경 안쪽으로 들어오는 방향이에요. · [근거](https://guides.loc.gov/international-economics-and-trade/international-trade)

### 60. 브론즈

한 나라는 반도체를, 다른 나라는 원유를 서로 사고팔아요. 나라 사이의 이런 거래를 통틀어 뭐라고 할까요?

환전 / **무역** / 중고거래 / 도매

힌트: 나가는 것과 들어오는 것을 모두 담는 말이에요. · [근거](https://guides.loc.gov/international-economics-and-trade/international-trade)

### 61. 브론즈

여행에서 남은 달러와 엔화를 서랍에 넣어 두었어요. 우리나라 돈이 아닌 이런 통화를 뭐라고 할까요?

보증금 / 송금 / **외화** / 원금

힌트: 원화가 아닌 돈이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 62. 브론즈

공항 창구에서 원화를 내고 유로를 받았어요. 이 거래는?

송금 / **환전** / 수입 / 상환

힌트: 보내는 것이 아니라 종류를 바꿔요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 63. 브론즈

멀리 사는 가족의 계좌로 생활비를 보냈어요. 돈을 다른 사람에게 보내는 이 일은?

자동갱신 / 환전 / 저축 / **송금**

힌트: 통화를 바꾸는 것이 핵심이 아니에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EA%B8%88%EC%9C%B5%EA%B1%B0%EB%9E%98%EB%B2%95/%EC%A0%9C2%EC%A1%B0)

### 64. 브론즈

돈을 보내기 직전 화면에 받는 사람의 이름이 맞는지 확인하라고 나와요. 돈이나 물건을 받는 이 사람을 부르는 말은?

**수취인** / 환전 / 보증인 / 주주

힌트: 보내는 사람의 반대편이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EA%B8%88%EC%9C%B5%EA%B1%B0%EB%9E%98%EB%B2%95/%EC%A0%9C2%EC%A1%B0)

### 65. 브론즈

김치 포장 뒷면에 배추와 고춧가루가 어느 나라에서 났는지 적혀 있어요. 이 표시가 알려 주는 것은?

수취인 / **원산지** / 보증기간 / 공급망

힌트: 파는 가게의 위치가 아니라 태어난 곳이에요. · [근거](https://customs.go.kr/kcs/cm/cntnts/cntntsView.do?cntntsId=844&mi=2862)

### 66. 브론즈

한 부품 공장이 멈추자 조립, 배송, 매장 판매가 줄줄이 늦어졌어요. 원재료에서 손님까지 이어진 이 연결은?

수출 / 재고 / 무역 / **공급망**

힌트: 한 회사 안이 아니라 여러 단계가 이어져요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 67. 브론즈

빵집이 오늘 빵을 팔아 받은 돈이 모두 50만 원이에요. 재료비를 빼기 전의 이 금액은?

흑자 / 이익 / 자산 / **매출**

힌트: 무엇을 빼기 전, 판 값의 합이에요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 68. 브론즈

빵을 만들려고 밀가루와 전기, 직원의 시간을 썼어요. 장사를 하며 소비한 이런 몫을 뭐라고 할까요?

저축 / **비용** / 매출 / 소득

힌트: 번 돈이 아니라 쓰인 쪽이에요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 69. 브론즈

판 돈에서 재료비와 임대료를 빼고도 20만 원이 남았어요. 이렇게 남은 성과는?

비용 / 원금 / **이익** / 매출

힌트: 판 값의 합과는 달라요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 70. 브론즈

동아리의 올해 회비보다 쓴 돈이 더 많았어요. 들어온 것보다 나간 것이 큰 이 상태는?

**적자** / 품귀 / 흑자 / 연체

힌트: 장부의 마지막 숫자가 모자라요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 71. 브론즈

올해 모임은 걷은 돈이 쓴 돈보다 많아 잔액이 남았어요. 이 상태는?

품귀 / 재고 / **흑자** / 적자

힌트: 모자라지 않고 남았어요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 72. 브론즈

회사가 자본을 잘게 나눠 발행한 증권을 샀더니 그 회사의 지분을 갖게 됐어요. 이 증권은?

적금 / 보험료 / 예금 / **주식**

힌트: 돈을 빌려준 증서가 아니라 지분이에요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/stocks)

### 73. 브론즈

어떤 회사의 지분을 사서 가진 사람에게 정기 총회 안내가 왔어요. 이 사람을 뭐라고 부를까요?

주식 / **주주** / 보증인 / 수취인

힌트: 회사에 돈을 빌려준 사람과는 달라요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/stocks)

### 74. 브론즈

검찰이라며 전화한 사람이 내 계좌가 위험하니 지금 돈을 옮기라고 재촉해요. 이런 사기 수법은?

명의도용 / 청약철회 / **보이스피싱** / 자동갱신

힌트: 전화 속 목소리로 기관을 흉내 내요. · [근거](https://www.fsc.go.kr/no010101/87565)

### 75. 브론즈

그동안 제때 갚아 온 기록 등을 바탕으로 내가 빌린 돈을 갚을 가능성이 숫자로 매겨졌어요. 이 숫자는?

매출 / 실수령액 / **신용점수** / 보험료

힌트: 시험 성적처럼 보이지만 갚는 힘을 가늠해요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 76. 브론즈

친구가 돈을 빌릴 때 '못 갚으면 내가 책임지겠다'고 서명한 사람이 있어요. 이 사람을 뭐라고 할까요?

보험금 / 주주 / **보증인** / 수취인

힌트: 재산을 맡긴 것이 아니라 사람이 약속했어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C428%EC%A1%B0)

### 77. 브론즈

사고에 대비해 보험에 들고 매달 3만 원씩 내고 있어요. 이 돈의 이름은?

보증금 / **보험료** / 보험금 / 위약금

힌트: 내가 보험사에 내는 쪽이에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 78. 브론즈

입원해 약정한 조건에 해당되자 보험사가 100만 원을 지급했어요. 이 돈의 이름은?

퇴직급여 / 보험료 / 환불 / **보험금**

힌트: 내가 보험사에서 받는 쪽이에요. · [근거](https://edu.knia.or.kr/edu/knowledge2_search.do?article_id=20170630194858110149)

### 79. 브론즈

장 보러 갔다가 계획에 없던 인형을 보고 귀여워서 바로 계산했어요. 이런 구매를 뭐라고 할까요?

정기배송 / **충동구매** / 일시불 / 할부

힌트: 집을 나설 때 살 생각이 없었어요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 80. 브론즈

오래 쓰던 프린터의 새 제품을 사려니, 회사가 그 모델을 더는 만들지 않는대요. 이렇게 생산이나 판매를 끝내는 것은?

**단종** / 리콜 / 재고 / 품귀

힌트: 잠시 품절된 것과 달리 다시 나오지 않아요. · [근거](https://en.wiktionary.org/wiki/%EB%8B%A8%EC%A2%85)

### 81. 브론즈

무료배송 쿠폰을 쓰려는데 '3만 원 이상 살 때만'이라고 적혀 있어요. 이렇게 혜택에 붙은 문턱은?

위약금 / **최소구매조건** / 묶음판매 / 배송비

힌트: 얼마 이상이어야 문이 열려요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EC%83%81%EA%B1%B0%EB%9E%98%EB%93%B1%EC%97%90%EC%84%9C%EC%9D%98%EC%86%8C%EB%B9%84%EC%9E%90%EB%B3%B4%ED%98%B8%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C13%EC%A1%B0)

### 82. 브론즈

한 회사 주식에 몰아넣지 않고 여러 업종과 채권에 나눠 담았어요. 이 방법은?

저축 / 송금 / **분산투자** / 소비

힌트: 달걀을 한 바구니에 담지 않아요. · [근거](https://www.investor.gov/introduction-investing/getting-started/asset-allocation)

### 83. 브론즈

이사한 뒤 주민센터에 새 주소로 옮겨 살게 됐다고 알렸어요. 이 절차는?

자동이체 / 연말정산 / **전입신고** / 청약철회

힌트: 주소가 바뀌었음을 관청에 알려요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A3%BC%ED%83%9D%EC%9E%84%EB%8C%80%EC%B0%A8%EB%B3%B4%ED%98%B8%EB%B2%95/%EC%A0%9C3%EC%A1%B0)

### 84. 브론즈

아파트에서 매달 승강기, 청소, 경비 같은 공동 운영에 드는 돈이 고지돼요. 이것은?

임대료 / **관리비** / 보증금 / 보험료

힌트: 집을 빌린 값과는 다른 항목이에요. · [근거](https://www.corrections.go.kr/bbs/moj/189/606479/artclView.do)

### 85. 브론즈

'대출해 드릴 테니 보증료 50만 원을 먼저 보내라'는 문자가 왔어요. 이것은 어떤 사기 징후일까요?

**대출 선입금 요구** / 출금 수수료 사기 / 통장 양도 위험 / 안전계좌 사칭

힌트: 빌려주겠다면서 내 돈을 먼저 달라고 해요. · [근거](https://www.fca.org.uk/consumers/loan-fee-fraud)

### 86. 브론즈

검찰이라는 사람이 '수사를 도우려면 이 원격제어 프로그램을 깔라'고 해요. 이런 수법은?

투자 리딩방 조작 / 안전계좌 사칭 / 대출 선입금 요구 / **기관사칭 앱 설치**

힌트: 내 휴대전화의 조종권을 노려요. · [근거](https://www.fsc.go.kr/no010101/87565)

### 87. 브론즈

'당신 계좌가 도용됐으니 우리가 지켜 줄 계좌로 돈을 옮기라'는 전화를 받았어요. 이 사기 표현은?

출금 수수료 사기 / 기관사칭 앱 설치 / 대출 선입금 요구 / **안전계좌 사칭**

힌트: 지켜 준다는 곳이 바로 범인의 통장이에요. · [근거](https://www.fsc.go.kr/no010101/87565)

### 88. 브론즈

'통장과 카드를 잠깐 빌려주면 하루 30만 원'이라는 아르바이트 제안을 받았어요. 여기서 조심해야 할 것은?

**통장 양도 위험** / 안전계좌 사칭 / 출금 수수료 사기 / 기관사칭 앱 설치

힌트: 돈을 받고 빌려주면 그 자체로 처벌될 수 있어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EA%B8%88%EC%9C%B5%EA%B1%B0%EB%9E%98%EB%B2%95/%EC%A0%9C6%EC%A1%B0)

### 89. 브론즈

단체 대화방에서 '전문가'가 수익 인증 화면을 보여 주며 지금 입금하라고 부추겨요. 이 수법은?

안전계좌 사칭 / 기관사칭 앱 설치 / **투자 리딩방 조작** / 대출 선입금 요구

힌트: 방을 '이끌어' 준다는 말로 속여요. · [근거](https://www.investor.gov/protect-your-investments/fraud/how-avoid-fraud/red-flags-investment-fraud-checklist)

### 90. 브론즈

투자 앱에 수익 3천만 원이 보이는데, 찾으려면 세금 명목으로 500만 원을 더 보내래요. 이 수법은?

대출 선입금 요구 / 통장 양도 위험 / **출금 수수료 사기** / 투자 리딩방 조작

힌트: 돈을 빼려는 순간 또 돈을 요구해요. · [근거](https://www.investor.gov/protect-your-investments/fraud/types-fraud/advance-fee-fraud)

## 실버

### 91. 실버

보통예금 통장의 돈은 기간 약속 없이 필요할 때 언제든 찾을 수 있어요. 이런 종류를 부르는 말은?

저축성보험 / 펀드 / 채권 / **요구불예금**

힌트: 내가 달라고 하면 바로 내주는 돈이에요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 92. 실버

환불을 두고 업체와 말이 통하지 않자, 제삼의 기관이 양쪽 이야기를 듣고 해결안을 내 주었어요. 이 절차는?

승인취소 / 계약갱신요구권 / 지급정지 / **분쟁조정**

힌트: 당사자 둘만의 협상도, 법원의 판결도 아니에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%86%8C%EB%B9%84%EC%9E%90%EA%B8%B0%EB%B3%B8%EB%B2%95/%EC%A0%9C65%EC%A1%B0)

### 93. 실버

급여 계산에서 총액에서 세금과 보험료 항목을 덜어 냈어요. 이렇게 계산할 금액에서 일정 항목을 빼는 것은?

자기부담금 / **공제** / 면책 / 원천징수

힌트: 더하는 수당과는 반대 방향이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B7%BC%EB%A1%9C%EA%B8%B0%EC%A4%80%EB%B2%95/%EC%A0%9C48%EC%A1%B0)

### 94. 실버

작은 빵집을 직접 운영해 번 돈이 생겼어요. 고용돼 받은 급여와 구분되는 이 수입은?

해약환급금 / **사업소득** / 평균소득 / 가처분소득

힌트: 스스로 사업을 꾸려 얻었어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95/%EC%A0%9C19%EC%A1%B0)

### 95. 실버

강연료를 받았는데 주최 측이 세금을 먼저 떼어 내고 나머지만 보내 줬어요. 이 방식은?

공제 / 승인취소 / 가승인 / **원천징수**

힌트: 돈을 주는 쪽이 세금을 미리 떼요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%86%8C%EB%93%9D%EC%84%B8%EB%B2%95/%EC%A0%9C127%EC%A1%B0)

### 96. 실버

경제 전반에서 가격이 한동안 계속 내려가, 사람들이 더 싸지길 기다리며 지갑을 닫아요. 이 흐름은?

동적가격제 / **디플레이션** / 복리 / 슈링크플레이션

힌트: 한 품목의 할인 행사와는 범위가 달라요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 97. 실버

국가데이터처(옛 통계청)가 가정에서 자주 사는 상품과 서비스의 값 변화를 기준 시점과 비교해 숫자로 발표했어요. 이 숫자는?

국내총생산 / **소비자물가지수** / 경제성장률 / 국민총소득

힌트: 살림하는 집의 장바구니를 기준으로 삼아요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 98. 실버

정부가 돈을 빌리며 정한 날에 원금과 이자를 주겠다고 약속한 증권을 발행했어요. 이 증권은?

자사주 / 펀드 / **채권** / 상장지수펀드

힌트: 회사의 주인이 되는 증권이 아니에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 99. 실버

여러 사람이 낸 돈을 한데 모아 전문 운용사가 정한 목적에 따라 여러 곳에 투자해요. 이런 상품은?

자사주 / **펀드** / 채권 / 저축성보험

힌트: 내가 종목을 하나씩 직접 고르지 않아요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-funds-etfs/mutual-funds)

### 100. 실버

속아서 돈을 보낸 것을 알고 곧바로 신고해, 상대 계좌에서 돈이 빠져나가지 못하게 막았어요. 이 조치는?

**지급정지** / 만기연장 / 승인취소 / 상장폐지

힌트: 돈의 출구를 잠그는 일이에요. · [근거](https://www.fsc.go.kr/no010101/87565)

### 101. 실버

대출을 받으며 갚지 못할 때를 대비해 내 아파트를 맡겨 두는 설정을 했어요. 이렇게 제공한 재산은?

자본 / 해약환급금 / **담보** / 하자

힌트: 사람이 아니라 재산으로 뒷받침해요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 102. 실버

보험 약관에 '이런 경우에는 보상 책임을 지지 않는다'고 적혀 있어요. 이렇게 책임이나 의무를 지지 않는 것은?

담보 / **면책** / 지급정지 / 고지의무

힌트: 보상해 주는 조건의 반대 이야기예요. · [근거](https://edu.knia.or.kr/edu/knowledge2_search.do?article_id=20170630194858110121)

### 103. 실버

처음에 30만 원이라는 숫자를 본 뒤라 15만 원짜리가 유난히 싸게 느껴져요. 처음 본 숫자에 판단이 끌리는 이 경향은?

손실회피 / 정신적 회계 / 현재편향 / **앵커링**

힌트: 배를 한곳에 묶어 두는 도구에서 온 이름이에요. · [근거](https://www.stlouisfed.org/publications/page-one-economics/2021/04/01/the-anchoring-effect)

### 104. 실버

만 원을 얻는 기쁨보다 만 원을 잃는 속상함이 훨씬 커서, 조금 유리한 내기도 거절했어요. 이 경향은?

정신적 회계 / 앵커링 / **손실회피** / 현재편향

힌트: 같은 크기여도 잃는 쪽이 더 무겁게 느껴져요. · [근거](https://openstax.org/books/principles-microeconomics-3e/pages/6-3-behavioral-economics-an-alternative-framework-for-consumer-choice)

### 105. 실버

내년의 여윳돈이 중요하다는 걸 알면서도, 오늘의 배달 음식이 더 끌려 저축을 또 미뤘어요. 이 경향은?

잠금효과 / 손실회피 / 앵커링 / **현재편향**

힌트: 지금 눈앞의 즐거움이 유난히 커 보여요. · [근거](https://economiapertutti.bancaditalia.it/aree-tematiche/trappole-comportamentali/preferenza-per-il-presente/index.html?com.dotmarketing.htmlpage.language=3)

### 106. 실버

월급은 아껴 쓰면서, 뜻밖에 생긴 상금은 '공돈'이라며 쉽게 써 버려요. 돈에 따로 꼬리표를 붙이는 이 경향은?

손실회피 / 앵커링 / **정신적 회계** / 현재편향

힌트: 같은 만 원인데 마음속 지갑이 달라요. · [근거](https://openstax.org/books/principles-microeconomics-3e/pages/6-3-behavioral-economics-an-alternative-framework-for-consumer-choice)

### 107. 실버

같은 영화의 같은 자리를 학생에게는 더 싸게, 평일 저녁 손님에게는 다르게 팔아요. 이런 판매 방식은?

미끼상품 / **가격차별** / 끼워팔기 / 잠금효과

힌트: 상품은 같고 손님이나 조건에 따라 값이 달라요. · [근거](https://www.law.cornell.edu/wex/Price_discrimination)

### 108. 실버

모아 둔 포인트와 회원 등급이 아까워, 더 좋은 곳이 생겨도 늘 가던 가게에만 계속 머물러요. 이렇게 묶여 버리는 현상은?

현재편향 / 끼워팔기 / 미끼상품 / **잠금효과**

힌트: 나가는 문이 무거워진 상태예요. · [근거](https://www.oecd.org/content/dam/oecd/en/publications/reports/2019/05/an-introduction-to-online-platforms-and-their-role-in-the-digital-transformation_970fc377/53e5f593-en.pdf)

### 109. 실버

인기 게임기를 사려면 원하지 않는 게임 타이틀까지 함께 사야만 한대요. 이런 판매 방식은?

미끼상품 / 가격차별 / **끼워팔기** / 동적가격제

힌트: 원하는 것 하나만은 살 수 없게 해요. · [근거](https://www.ftc.gov/advice-guidance/competition-guidance/guide-antitrust-laws/single-firm-conduct/tying-sale-two-products)

### 110. 실버

마트가 계란 한 판을 아주 싸게 내걸어 손님을 불러 모은 뒤, 다른 물건도 함께 사게 해요. 이 계란은?

**미끼상품** / 슈링크플레이션 / 가격차별 / 끼워팔기

힌트: 그것으로 남기기보다 발걸음을 끌려는 상품이에요. · [근거](https://www.ftc.gov/reports/volume-discounts-loss-leaders-competition-more-profitable-customers)

### 111. 실버

맛은 잘 모르지만 '다들 줄 서서 산다'는 말에 나도 그 도넛 가게 줄에 섰어요. 남들이 고르니 따라 고르는 이 현상은?

앵커링 / 현재편향 / **밴드왜건 효과** / 손실회피

힌트: 행렬 맨 앞의 악단 마차에서 온 이름이에요. · [근거](https://ko.wikipedia.org/wiki/편승_효과)

새 용어: 많은 사람이 고른다는 이유로 나도 따라 고르게 되는 현상. 행렬이나 '인기 1위' 표시가 품질을 대신하는 신호처럼 느껴지기 때문이에요.

### 112. 실버

어느 잡지는 나라마다 파는 똑같은 햄버거 값을 달러로 바꿔 비교해 환율이 적당한지 가늠해요. 이 지표는?

국민총소득 / **빅맥지수** / 국내총생산 / 기준금리

힌트: 어디서나 비슷하게 만드는 음식이 잣대예요. · [근거](https://ko.wikipedia.org/wiki/빅맥_지수)

새 용어: 나라마다 같은 햄버거 값을 견줘 통화 가치를 가늠하는 지표. 어디서나 비슷하게 만드는 상품이라 값을 비교하기 쉬워요. 영국 잡지 이코노미스트가 1986년부터 발표했어요.

### 113. 실버

과자 봉지에는 2,000원이라 찍혀 있는데 가게에서는 1,500원에 팔아요. 봉지에 적힌 값은 무엇일까요?

가격차별 / 동적가격제 / 앵커링 / **권장소비자가격**

힌트: 만든 쪽이 '이 정도에 팔면 좋겠다'고 제시한 값이에요. · [근거](https://www.stlouisfed.org/publications/page-one-economics/2021/04/01/the-anchoring-effect)

### 114. 실버

카드값 100만 원 중 10%만 내자 나머지가 다음 달로 넘어가고 거기에 높은 이자가 붙었어요. 이 서비스는?

**리볼빙** / 현금서비스 / 카드론 / 무이자할부

힌트: '일부만 결제'가 빚을 굴려요. · [근거](https://www.kca.go.kr/smartconsumer/sub.do?menukey=7800&mode=view&no=1004546346&page=1)

### 115. 실버

카드 회사에서 300만 원을 빌려 1년에 걸쳐 나눠 갚기로 했어요. 신용카드 회사의 이 장기 대출은?

현금서비스 / 리볼빙 / **카드론** / 대환대출

힌트: 짧게 쓰고 다음 결제일에 갚는 것과 달라요. · [근거](https://www.kca.go.kr/smartconsumer/sub.do?menukey=7800&mode=view&no=1004546346&page=1)

### 116. 실버

급하게 ATM에서 신용카드를 넣고 30만 원을 뽑았고, 다음 결제일에 이자와 함께 갚아요. 이것은?

**현금서비스** / 리볼빙 / 무이자할부 / 카드론

힌트: 카드로 잠깐 빌리는 현금이에요. · [근거](https://www.kca.go.kr/smartconsumer/sub.do?menukey=7800&mode=view&no=1004546346&page=1)

### 117. 실버

60만 원을 여섯 달로 나눠 내는데, 정해진 조건 덕분에 할부 이자가 0원이에요. 이 결제 방식은?

리볼빙 / **무이자할부** / 가승인 / 만기일시상환

힌트: 나눠 내지만 덧붙는 돈이 없어요. · [근거](https://docs.tosspayments.com/resources/glossary/card-installment)

### 118. 실버

카드로 결제한 옷을 바로 환불하자 가게에서 카드 거래 자체를 되돌렸다는 문자가 왔어요. 이 처리는?

예대마진 / 가승인 / 중도상환수수료 / **승인취소**

힌트: 승인 났던 거래를 없던 일로 해요. · [근거](https://docs.tosspayments.com/guides/v2/cancel-payment)

### 119. 실버

주유기가 먼저 15만 원을 결제 승인했다가, 실제 넣은 7만 원만 최종 청구됐어요. 처음의 임시 승인은?

무이자할부 / 승인취소 / 리볼빙 / **가승인**

힌트: 금액이 정해지기 전에 일단 잡아 둬요. · [근거](https://www.visa.com/en-us/personal/cards/debit)

### 120. 실버

앞으로 5년 동안은 시장 금리가 올라도 내 대출 이자율은 4% 그대로예요. 이 방식은?

우대금리 / 변동금리 / 혼합금리 / **고정금리**

힌트: 약속한 기간에는 움직이지 않아요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 121. 실버

내 대출 이자율은 6개월마다 기준이 되는 지표를 따라 오르거나 내려요. 이 방식은?

**변동금리** / 혼합금리 / 우대금리 / 고정금리

힌트: 시장과 함께 움직여요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 122. 실버

처음 5년은 이자율이 그대로이고, 그 뒤에는 6개월마다 바뀌는 대출을 받았어요. 이 방식은?

변동금리 / 고정금리 / 기준금리 / **혼합금리**

힌트: 두 방식을 이어 붙였어요. · [근거](https://www.consumerfinance.gov/ask-cfpb/what-is-the-difference-between-a-fixed-rate-and-adjustable-rate-mortgage-arm-loan-en-100/)

### 123. 실버

여윳돈이 생겨 대출을 예정보다 일찍 갚으려니 추가 비용이 있대요. 이 비용은?

자기부담금 / **중도상환수수료** / 해약환급금 / 예대마진

힌트: 빨리 갚는데도 내는 돈이에요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 124. 실버

대출을 받고 처음 1년은 이자만 내고, 원금은 그 뒤부터 갚기로 했어요. 처음 1년을 뭐라고 할까요?

만기일시상환 / 만기연장 / **거치기간** / 계약갱신요구권

힌트: 원금 갚기를 잠시 세워 둬요. · [근거](https://www.consumerfinance.gov/ask-cfpb/what-is-an-interest-only-loan-en-101/)

### 125. 실버

금리가 그대로라면 첫 달부터 마지막 달까지 은행에 내는 돈이 똑같이 50만 원이에요. 이 상환 방식은?

무이자할부 / 원금균등상환 / 만기일시상환 / **원리금균등상환**

힌트: 원금과 이자를 합친 금액이 일정해요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 126. 실버

빚 1,200만 원을 매달 원금 100만 원씩 똑같이 갚으니, 이자가 줄어 내는 돈이 점점 작아져요. 이 방식은?

원리금균등상환 / 복리 / **원금균등상환** / 만기일시상환

힌트: 똑같은 것은 원금 조각이에요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 127. 실버

3년 동안 이자만 내다가 마지막 날에 빌린 1억 원을 한꺼번에 갚기로 했어요. 이 방식은?

**만기일시상환** / 원리금균등상환 / 원금균등상환 / 만기연장

힌트: 원금은 끝에 몰아서 갚아요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 128. 실버

이자가 더 낮은 은행에서 새로 빌려 기존의 비싼 대출을 갚았어요. 이런 대출은?

**대환대출** / 신용대출 / 만기연장 / 카드론

힌트: 빚으로 빚을 갈아타요. · [근거](https://en.wikipedia.org/wiki/Refinancing)

### 129. 실버

암에 걸리거나 사고가 났을 때의 보장을 중심으로 하고, 만기에 돌려받는 돈은 거의 없는 보험이에요. 이런 종류는?

갱신형보험 / 인덱스펀드 / **보장성보험** / 저축성보험

힌트: 모으기보다 대비가 목적이에요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 130. 실버

10년을 채우면 낸 돈에 이자 성격의 금액을 더해 돌려받는 보험이에요. 이런 종류는?

**저축성보험** / 비갱신형보험 / 보장성보험 / 공모펀드

힌트: 목돈 마련의 성격이 있어요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 131. 실버

병원비로 실제 8만 원을 냈고, 보험은 약정 범위에서 내가 낸 만큼을 기준으로 돌려줬어요. 이 보상 방식은?

**실손보상** / 자기부담금 / 정액보상 / 해약환급금

힌트: 영수증의 금액이 기준이에요. · [근거](https://edu.knia.or.kr/edu/knowledge2_search.do?article_id=20170630194858110170)

### 132. 실버

치료비가 얼마 나왔든 진단을 받으면 약속한 1,000만 원을 주는 보험이에요. 이 보상 방식은?

해약환급금 / 자기부담금 / **정액보상** / 실손보상

힌트: 금액이 미리 정해져 있어요. · [근거](https://edu.knia.or.kr/edu/knowledge2_search.do?article_id=20170630194858110186)

### 133. 실버

수리비 50만 원 중 20만 원은 내가 내고 나머지만 보험에서 나와요. 내가 지는 20만 원은?

**자기부담금** / 중도상환수수료 / 정액보상 / 해약환급금

힌트: 보험이 있어도 내 몫이 남아요. · [근거](https://edu.knia.or.kr/edu/knowledge2_search.do?article_id=20170630194858110177)

### 134. 실버

처음에는 보험료가 쌌는데 3년마다 다시 계산되며 오르고 있어요. 이런 보험은?

보장성보험 / **갱신형보험** / 비갱신형보험 / 저축성보험

힌트: 주기마다 조건을 새로 정해요. · [근거](https://kbthink.com/main/asset-management/insurance/insurance-13-241011.html)

### 135. 실버

처음 정한 보험료를 납입 기간 내내 똑같이 내는 조건으로 가입했어요. 이런 보험은?

저축성보험 / 실손보상 / 갱신형보험 / **비갱신형보험**

힌트: 중간에 다시 계산하지 않아요. · [근거](https://kfif.or.kr/resource/reference/_/10086/10078/download)

### 136. 실버

보험을 중간에 그만두었더니 낸 돈보다 적은 금액을 돌려받았어요. 이때 받은 돈은?

실손보상 / **해약환급금** / 자기부담금 / 예대마진

힌트: 사고가 나서 받는 돈이 아니에요. · [근거](https://edu.knia.or.kr/edu/knowledge2_search.do?article_id=20170630194858110200)

### 137. 실버

보험에 들 때 최근 수술받은 사실을 묻자 사실대로 적어야 했어요. 가입자의 이 의무는?

수선의무 / 공시 / 계약갱신요구권 / **고지의무**

힌트: 숨기면 보상에 문제가 될 수 있어요. · [근거](https://edu.knia.or.kr/edu/knowledge1.do)

### 138. 실버

내가 사망하면 보험금을 딸이 받도록 계약서에 적었어요. 계약상 딸의 지위는?

**보험수익자** / 자기부담금 / 해약환급금 / 고지의무

힌트: 보험금을 받을 권리를 가진 사람이에요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 139. 실버

어떤 종목은 하루에 10%씩 오르내리고, 다른 종목은 1%도 안 움직여요. 이렇게 가격이 흔들리는 정도는?

경제성장률 / 생산성 / **변동성** / 유동성

힌트: 오르는 것만이 아니라 출렁임의 크기예요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/what-risk)

### 140. 실버

예금은 바로 현금으로 바꿀 수 있지만 시골 땅은 급매로 내놓아도 팔리기 어려워요. 이 차이를 나타내는 성질은?

변동성 / 자본 / 생산성 / **유동성**

힌트: 얼마나 손쉽게 돈이 되는가예요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/glossary/liquidity-or-marketability)

### 141. 실버

여러 종목을 묶은 상품인데, 증권 앱에서 주식처럼 실시간 가격으로 사고팔아요. 이것은?

채권 / 액티브펀드 / 자사주 / **상장지수펀드**

힌트: 펀드인데 거래소에 올라 있어요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/glossary/exchange-traded-fund-etf)

### 142. 실버

종목을 골라 맞히기보다 코스피200 같은 시장 평균 수치를 그대로 따라가는 것이 목표인 펀드예요. 이것은?

액티브펀드 / 저축성보험 / 채권 / **인덱스펀드**

힌트: 시장 평균을 따라 걸어요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4)

### 143. 실버

운용역이 직접 종목을 골라 시장 평균보다 높은 성과를 노리는 펀드예요. 이것은?

채권 / **액티브펀드** / 인덱스펀드 / 공모펀드

힌트: 평균을 이기려고 움직여요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4)

### 144. 실버

누구나 은행 창구나 앱에서 가입할 수 있도록 일반 투자자에게 공개적으로 돈을 모으는 펀드예요. 이것은?

**공모펀드** / 인덱스펀드 / 자사주 / 기업공개

힌트: 모집의 문이 널리 열려 있어요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 145. 실버

갖고 있던 종목이 요건을 못 지켜 거래소에서 더 이상 거래되지 않게 된대요. 이 일은?

**상장폐지** / 자사주 / 기업공개 / 공시

힌트: 거래소 명단에서 빠져요. · [근거](https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/reverse)

### 146. 실버

펀드에 가입하기 전 어떤 곳에 투자하고 어떤 위험이 있는지 적힌 공식 문서를 받았어요. 이 문서는?

손익계산서 / 등기부 / 구두계약 / **투자설명서**

힌트: 광고 전단보다 먼저 읽어야 해요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4)

### 147. 실버

치킨집이 판 돈에서 재료비와 인건비, 임대료를 뺐어요. 이자나 부동산 처분은 빼고 본업에서 남긴 이 성과는?

국내총생산 / 평균소득 / **영업이익** / 현금흐름

힌트: 장사 본업의 성적표예요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 148. 실버

장부상으로는 남았는데 외상값이 안 들어와 통장에 돈이 마른 회사가 있어요. 실제 돈의 들고남을 가리키는 말은?

자본 / **현금흐름** / 영업이익 / 유동성

힌트: 장부의 성과와 통장 잔액은 다를 수 있어요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 149. 실버

회사가 1년 동안 얼마를 팔고 비용을 써서 얼마를 남겼는지 보여 주는 표는?

**손익계산서** / 현금흐름 / 등기부 / 투자설명서

힌트: 기간 동안의 성적표예요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 150. 실버

가게의 재산이 1억 원이고 빚이 6천만 원이에요. 빚을 빼고 남는 주인의 몫 4천만 원을 회계에서는?

현금흐름 / 유동성 / **자본** / 가처분소득

힌트: 재산에서 갚을 것을 덜어 낸 나머지예요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 151. 실버

상장 회사가 큰 계약을 맺었다는 사실을 정해진 방식으로 모든 투자자에게 알렸어요. 이런 정보 공개는?

고지의무 / **공시** / 구두계약 / 투자설명서

힌트: 보도자료보다 법의 틀이 있는 알림이에요. · [근거](https://www.investor.gov/introduction-investing/getting-started/researching-investments/using-edgar-research-investments)

### 152. 실버

가족끼리 주식을 갖고 있던 회사가 일반 투자자에게 주식을 처음 모집하며 증시에 나가요. 이 과정은?

자사주 / 공모펀드 / 상장폐지 / **기업공개**

힌트: 흔히 IPO라고 불러요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 153. 실버

회사가 시장에서 자기 회사의 주식을 사들여 보유하고 있어요. 이 주식을 뭐라고 할까요?

상장지수펀드 / **자사주** / 자본 / 채권

힌트: 주인이 바로 그 회사예요. · [근거](https://law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1031455411)

### 154. 실버

생산과 소비, 고용이 함께 좋아졌다 나빠지기를 되풀이해요. 이렇게 오르내리는 경제 전반의 흐름을 한 낱말로 하면?

**경기** / 경제성장률 / 생산성 / 경기침체

힌트: 계절처럼 좋았다 나빴다 해요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 155. 실버

생산과 소비, 일자리가 여러 달에 걸쳐 함께 위축되는 국면에 들어섰대요. 이것은?

변동성 / **경기침체** / 상장폐지 / 경기

힌트: 한 업종의 부진보다 넓고 길어요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 156. 실버

뉴스에서 '올해 우리 경제 규모가 작년보다 2% 커졌다'고 해요. 이 2%는?

경기 / 생산성 / 국내총생산 / **경제성장률**

힌트: 커진 속도를 재요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 157. 실버

한 해 동안 우리나라 안에서 새로 만든 최종 재화와 서비스의 가치를 모두 합쳤어요. 이 지표는?

국민총소득 / 가처분소득 / **국내총생산** / 경제성장률

힌트: '나라 안'이 기준이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 158. 실버

우리 국민이 해외에서 번 임금과 배당까지 포함해 벌어들인 몫을 넓게 잡은 지표는?

평균소득 / **국민총소득** / 국내총생산 / 가처분소득

힌트: '어디서'보다 '누가' 벌었는지를 봐요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 159. 실버

월급 400만 원에서 세금과 사회보험료를 내고 남아, 마음대로 쓰거나 모을 수 있는 몫은?

**가처분소득** / 국민총소득 / 현금흐름 / 평균소득

힌트: 내 뜻대로 처분할 수 있는 돈이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 160. 실버

같은 8시간 동안 한 가게는 빵 100개를, 다른 가게는 160개를 구웠어요. 투입에 비해 얼마나 만들었는지 보는 말은?

변동성 / **생산성** / 경제성장률 / 유동성

힌트: 들인 것 대비 나온 것이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 161. 실버

집을 계약하기 전 주인이 누구이고 빚이 걸려 있는지 확인하려고 떼어 보는 공적 장부는?

**등기부** / 손익계산서 / 투자설명서 / 확정일자

힌트: 부동산의 이력서 같은 것이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%B6%80%EB%8F%99%EC%82%B0%EB%93%B1%EA%B8%B0%EB%B2%95/%EC%A0%9C15%EC%A1%B0)

### 162. 실버

전세 계약서를 들고 가 '이 날짜에 이 문서가 있었다'는 도장을 받았어요. 보증금을 지키는 데 쓰이는 이것은?

등기부 / **확정일자** / 인도 / 공시

힌트: 계약서에 날짜를 못 박아요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A3%BC%ED%83%9D%EC%9E%84%EB%8C%80%EC%B0%A8%EB%B3%B4%ED%98%B8%EB%B2%95/%EC%A0%9C3%EC%A1%B0%EC%9D%982)

### 163. 실버

세 든 집의 보일러가 낡아 고장 났을 때, 쓸 수 있게 고쳐 줘야 하는 집주인의 책임은?

**수선의무** / 고지의무 / 계약갱신요구권 / 전대

힌트: 빌려준 쪽이 지켜야 할 일이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C623%EC%A1%B0)

### 164. 실버

월세로 빌린 방을 집주인 몰래 또 다른 사람에게 빌려줬어요. 이렇게 빌린 것을 다시 빌려주는 것은?

계약갱신요구권 / 인도 / 대환대출 / **전대**

힌트: 빌림이 한 단계 더 이어져요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C629%EC%A1%B0)

### 165. 실버

전세 만기를 앞두고 세입자가 법이 정한 요건에 따라 '계약을 한 번 더 이어 달라'고 했어요. 세입자의 이 권리는?

인도 / **계약갱신요구권** / 전대 / 확정일자

힌트: 한 번 더 살겠다고 말할 수 있는 힘이에요. · [근거](https://www.law.go.kr/법령/주택임대차보호법/제6조의3)

새 용어: 세입자가 법이 정한 요건에서 임대차 계약을 한 번 더 이어 달라고 할 수 있는 권리. 갑자기 이사해야 하는 부담을 덜어 주려고 둔 장치예요.

### 166. 실버

잔금을 치른 날 집 열쇠를 넘겨받아 실제로 쓸 수 있게 됐어요. 법에서 이렇게 넘겨주는 것을 뭐라고 할까요?

하자 / 확정일자 / 전대 / **인도**

힌트: 서류상 권리와 별개로 손에 쥐여 주는 일이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C192%EC%A1%B0)

### 167. 실버

새로 입주한 집의 벽에서 물이 새고 창문이 닫히지 않아요. 갖춰야 할 성능에 생긴 이런 결함은?

전대 / 담보 / **하자** / 수선의무

힌트: 집수리 분쟁에 자주 나오는 말이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C580%EC%A1%B0)

### 168. 실버

100만 원을 연 10%로 맡겼는데 2년 뒤 이자가 딱 20만 원이에요. 처음 돈에만 이자를 붙이는 방식은?

복리 / 기준금리 / **단리** / 우대금리

힌트: 이자에는 이자가 붙지 않아요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 169. 실버

100만 원의 첫해 이자 10만 원이 원금에 더해져, 다음 해에는 110만 원에 이자가 붙어요. 이 방식은?

기준금리 / 원금균등상환 / **복리** / 단리

힌트: 이자가 새끼를 쳐요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 170. 실버

월급 통장을 옮기고 카드를 쓰면 대출 이자율을 0.5%포인트 깎아 준대요. 조건을 채우면 적용하는 이 금리는?

고정금리 / 기준금리 / **우대금리** / 변동금리

힌트: 조건을 지키면 유리해져요. · [근거](https://image.kebhana.com/cont/download/documents/manual/0100319000101_20260316_m.pdf)

### 171. 실버

뉴스에서 '한국은행이 금리를 0.25%포인트 올렸다'고 해요. 중앙은행이 정책의 기준으로 정하는 이 금리는?

고정금리 / 혼합금리 / 우대금리 / **기준금리**

힌트: 다른 금리들의 출발점 역할을 해요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 172. 실버

은행이 예금에는 연 3% 이자를 주고, 그 돈을 빌려주면서는 연 5%를 받아요. 은행에 남는 이 차이는?

**예대마진** / 자기부담금 / 우대금리 / 기준금리

힌트: 맡길 때와 빌릴 때의 값이 달라요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

새 용어: 대출로 받는 이자율과 예금에 주는 이자율의 차이로 생기는 은행의 몫. 은행은 맡은 돈을 빌려주며 그 차이로 비용을 대고 남겨요.

### 173. 실버

갚기로 한 날이 다가오자 은행과 합의해 대출 기한을 1년 뒤로 미뤘어요. 이것은?

거치기간 / 대환대출 / 계약갱신요구권 / **만기연장**

힌트: 빚을 갚은 것이 아니라 날짜를 옮겼어요. · [근거](https://www.helpwithmybank.gov/glossary/index-glossary.html)

### 174. 실버

집이나 예금을 맡기지 않고 직장과 신용기록을 보고 돈을 빌려줬어요. 이런 대출은?

**신용대출** / 담보 / 대환대출 / 만기연장

힌트: 맡긴 물건 없이 믿음을 바탕으로 해요. · [근거](https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/glossary/)

### 175. 실버

음악, 영상, 클라우드, 배송까지 정기 결제가 쌓여 관리하기도 지치고 해지를 고민해요. 이 경험은?

부분유료화 / **구독 피로** / 전환비용 / 다크패턴

힌트: 하나하나는 작아도 모이면 버거워요. · [근거](https://consumer.ftc.gov/articles/getting-and-out-free-trials-auto-renewals-and-negative-option-subscriptions)

### 176. 실버

게임은 공짜로 시작하는데 특별한 캐릭터와 편의 기능은 돈을 내야 해요. 이 사업 방식은?

**부분유료화** / 끼워팔기 / 구독 피로 / 가격차별

힌트: 문은 열어 두고 안쪽에서 팔아요. · [근거](https://developer.apple.com/app-store/business-models/)

### 177. 실버

중고 거래에서 문서 없이 말로 '10만 원에 사겠다, 좋다' 하고 합의했어요. 이렇게 맺은 것은?

인도 / 전대 / **구두계약** / 고지의무

힌트: 글이 없어도 약속은 성립할 수 있어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C563%EC%A1%B0)

### 178. 실버

아홉 명은 200만 원, 한 명은 1억 원을 벌어요. 모두 더해 10으로 나눈 이 값은?

**평균소득** / 가처분소득 / 국민총소득 / 현금흐름

힌트: 아주 큰 한 사람에게 크게 끌려가요. · [근거](https://www.itl.nist.gov/div898/handbook/eda/section3/eda351.htm)

### 179. 실버

올해 3월 판매량을 작년 3월과 비교해 10% 늘었다고 발표했어요. 이 비교 방식은?

전월비 / 단리 / 경제성장률 / **전년동월비**

힌트: 한 해 전 같은 달이 기준이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 180. 실버

이번 4월 판매량을 바로 앞의 3월과 비교해 2% 줄었대요. 이 비교 방식은?

전년동월비 / 경제성장률 / 복리 / **전월비**

힌트: 한 달 전이 기준이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

## 골드

### 181. 골드

한 가방 브랜드가 값을 크게 올렸는데, '아무나 못 든다'며 찾는 사람이 더 늘었어요. 이 현상은?

낙수효과 / **베블런 효과** / 승자의 저주 / 프레이밍 효과

힌트: 비쌈이 자랑거리가 돼요. · [근거](https://ko.wikipedia.org/wiki/베블런재)

새 용어: 값이 비쌀수록 오히려 더 갖고 싶어지는 소비 현상. 비싼 가격 자체가 '아무나 못 산다'는 과시의 신호가 되기 때문이에요. 경제학자 베블런의 이름을 땄어요.

### 182. 골드

한 달 지출 200만 원 가운데 식료품에 50만 원을 썼어요. 이렇게 '먹는 데 쓴 비율'을 나타내는 이 숫자는?

**엥겔지수** / 화폐착각 / 한계효용 체감 / 파레토 법칙

힌트: 19세기 통계학자의 이름이 붙었어요. · [근거](https://ko.wikipedia.org/wiki/엥겔의_법칙)

새 용어: 가계의 소비지출에서 식료품비가 차지하는 비율. 먹는 지출은 소득이 늘어도 그만큼 빨리 늘지 않아, 살림 형편을 가늠하는 데 쓰여요.

### 183. 골드

선물 받은 새 책상이 너무 멋져서, 어울리지 않는 의자와 조명, 서랍장까지 차례로 바꿨어요. 이 현상은?

자산효과 / **디드로 효과** / 베블런 효과 / 프레이밍 효과

힌트: 새 가운 한 벌을 얻은 철학자의 이야기예요. · [근거](https://ko.wikipedia.org/wiki/디드로_효과)

새 용어: 새 물건 하나에 어울리게 다른 것까지 줄줄이 바꾸게 되는 현상. 프랑스 사상가 디드로가 새 가운을 얻은 뒤 방의 물건을 차례로 바꾼 일화에서 왔어요.

### 184. 골드

대출 금리 안내에 '기준이 되는 금리 3% + 1.5%'라고 적혀 있어요. 여기서 더해지는 1.5%는?

송금 중계수수료 / 교차보조 / 환전 스프레드 / **가산금리**

힌트: 위험과 비용을 반영해 얹어요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 185. 골드

요건을 갖춘 소수의 투자자에게서만 비공개로 돈을 모아 운용하는 펀드예요. 이것은?

**사모펀드** / 유사수신 / 공공재 / 레버리지

힌트: 아무에게나 광고하지 않아요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 186. 골드

본업 성과에 이자비용과 세금, 일회성 손익까지 모두 반영해 올해 최종으로 남은 금액은?

교차보조 / 고객획득비용 / 규모의 경제 / **당기순이익**

힌트: 맨 마지막 줄의 결과예요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 187. 골드

12월 31일 그날 회사가 가진 것과 갚을 것, 주인 몫이 얼마인지 한 장에 정리한 표는?

신용등급 / 선행지표 / 계절조정 / **재무상태표**

힌트: 특정한 날의 사진이에요. · [근거](https://www.sec.gov/investor/pubs/begfinstmtguide.htm)

### 188. 골드

회사가 새 주식을 찍어 돈을 받고 팔아 자금을 늘리기로 했어요. 이것은?

레버리지 / 채무인수 / 채권양도 / **유상증자**

힌트: 새 주식과 새 돈이 함께 들어와요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 189. 골드

집을 보니 은행이 '최대 1억 2천만 원까지' 담보로 잡아 두었어요. 빌리고 갚으며 액수가 변하는 빚을 담보하는 이 권리는?

**근저당권** / 연대보증 / 채권양도 / 채무인수

힌트: 한도를 정해 두고 잡는 담보권이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C357%EC%A1%B0)

### 190. 골드

예금 이자는 연 3%인데 물가가 5% 올라 통장 돈으로 살 수 있는 게 줄었어요. 물가를 따진 이 이자율은?

화폐착각 / 실질임금 / **실질금리** / 72의 법칙

힌트: 숫자가 아니라 구매력으로 본 금리예요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 191. 골드

5억 원짜리 집을 맡겨도 70%인 3억 5천만 원까지만 빌릴 수 있대요. 집값 대비 대출 한도의 이 비율은?

**담보인정비율** / 엥겔지수 / 가산금리 / 총부채원리금상환비율

힌트: 벌이가 아니라 맡긴 물건의 값이 기준이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 192. 골드

연소득 5천만 원인데 모든 대출의 한 해 원금과 이자가 2천만 원이라 40%래요. 이 비율의 이름은?

담보인정비율 / **총부채원리금상환비율** / 고용률 / 실업률

힌트: 버는 돈에 비해 갚을 돈이 얼마나 무거운지 봐요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 193. 골드

중고차의 속 상태를 파는 사람만 알아요. 사는 사람이 낮은 값만 부르자 좋은 차는 빠지고 문제 있는 차만 남았어요. 이런 시장은?

회색 코뿔소 / 블랙스완 / **레몬시장** / 치킨게임

힌트: 파는 쪽만 속사정을 알아요. · [근거](https://ko.wikipedia.org/wiki/레몬_시장)

새 용어: 품질을 아는 정도가 달라 나쁜 물건이 주로 남게 되는 시장. 사는 쪽이 품질을 모르면 평균값만 내려 하고, 좋은 물건의 주인은 팔기를 꺼려요. 미국에서 겉만 멀쩡한 불량 중고차를 레몬이라 부른 데서 왔어요.

### 194. 골드

경매에서 끝까지 값을 올려 그림을 따냈는데, 알고 보니 실제 가치보다 훨씬 비싸게 산 것이었어요. 이런 상황은?

죄수의 딜레마 / 코브라 효과 / 치킨게임 / **승자의 저주**

힌트: 이긴 것이 꼭 좋은 일은 아니었어요. · [근거](https://ko.wikipedia.org/wiki/승자의_저주)

새 용어: 경쟁에서 이겼지만 너무 비싼 값을 치러 오히려 손해를 보는 상황. 가치를 가장 낙관적으로 본 사람이 낙찰받기 쉽기 때문이에요.

### 195. 골드

두 가게가 서로 먼저 값을 내릴까 봐 동시에 할인했고, 결국 둘 다 남는 게 줄었어요. 각자의 합리적 선택이 모두에게 손해가 되는 이 상황은?

**죄수의 딜레마** / 공유지의 비극 / 승자의 저주 / 담합

힌트: 따로 심문받는 두 사람의 이야기에서 왔어요. · [근거](https://ko.wikipedia.org/wiki/죄수의_딜레마)

새 용어: 각자 자기에게 유리한 선택을 했는데 둘 다 손해를 보는 상황. 상대를 믿을 수 없으면 협력보다 배신이 안전해 보이기 때문이에요.

### 196. 골드

금액은 같은데 은이 많이 든 옛 동전은 사람들이 간직하고, 값싼 새 동전만 시장에 돌아요. 이 현상을 설명하는 말은?

파레토 법칙 / 굿하트의 법칙 / 72의 법칙 / **그레셤의 법칙**

힌트: '나쁜 돈이 좋은 돈을 몰아낸다'로 알려져 있어요. · [근거](https://ko.wikipedia.org/wiki/그레셤의_법칙)

새 용어: 같은 액면이면 가치 낮은 돈만 돌고 가치 높은 돈은 사라지는 현상. 사람들이 귀한 돈은 간직하고 덜한 돈부터 쓰기 때문이에요. '악화가 양화를 몰아낸다'로 알려져 있어요.

### 197. 골드

뱀을 줄이려고 잡아 오면 돈을 줬더니, 사람들이 뱀을 길러서 가져왔어요. 대책이 문제를 더 키운 이런 현상은?

승자의 저주 / **코브라 효과** / 낙수효과 / 레몬시장

힌트: 좋은 뜻으로 건 보상이 거꾸로 일을 키웠어요. · [근거](https://ko.wikipedia.org/wiki/비뚤어진_인센티브)

새 용어: 문제를 풀려던 보상이 오히려 문제를 키우는 현상. 사람들이 목적이 아니라 보상 조건에 맞춰 움직이기 때문이에요.

### 198. 골드

상담원을 '통화 건수'로 평가했더니 전화를 빨리 끊고 건수만 늘렸어요. 숫자를 목표로 삼자 잣대가 망가지는 이 현상은?

그레셤의 법칙 / 파레토 법칙 / **굿하트의 법칙** / 코브라 효과

힌트: 영국 경제학자의 이름이 붙었어요. · [근거](https://en.wikipedia.org/wiki/Goodhart%27s_law)

새 용어: 어떤 수치를 목표로 삼는 순간 그 수치가 좋은 잣대가 아니게 되는 현상. 목표가 되면 사람들이 실제 성과보다 숫자를 맞추기 때문이에요.

### 199. 골드

흉년에 빵값이 올랐는데, 가난한 집은 비싼 고기를 끊고 오히려 빵을 더 많이 샀어요. 값이 오를수록 더 사는 이런 재화는?

캐즘 / **기펜재** / 공공재 / 롱테일

힌트: 처음 주목한 사람으로 알려진 스코틀랜드인의 이름이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

새 용어: 값이 오르는데도 오히려 더 많이 사게 되는 열등한 재화. 형편이 빠듯할 때 빵이나 쌀 같은 주된 먹거리 값이 오르면, 더 비싼 반찬을 포기하고 그 먹거리를 더 사게 되기 때문이에요.

### 200. 골드

가게 장부를 보니 손님의 20% 남짓이 매출의 80% 가까이를 만들고 있었어요. 이런 쏠림 경향을 부르는 말은?

**파레토 법칙** / 72의 법칙 / 굿하트의 법칙 / 그레셤의 법칙

힌트: 80 대 20으로 유명해요. · [근거](https://ko.wikipedia.org/wiki/파레토_법칙)

새 용어: 결과의 대부분이 소수의 원인에서 나오는 경향. 기여가 고르게 나뉘지 않기 때문이에요. 흔히 80 대 20으로 말해요.

### 201. 골드

온라인 서점에서는 한 달에 한두 권 팔리는 책 수십만 종의 매출 합이 베스트셀러 못지않아요. 이 현상은?

양면시장 / 범위의 경제 / **롱테일** / 규모의 경제

힌트: 판매량 그래프의 길게 늘어진 부분을 가리켜요. · [근거](https://ko.wikipedia.org/wiki/긴_꼬리)

새 용어: 잘 안 팔리는 다수 상품의 합이 큰 몫을 이루는 현상. 온라인에서는 진열 공간 제약이 작아 드문 상품도 계속 팔 수 있어요.

### 202. 골드

전기차가 얼리어답터에게는 빠르게 팔렸는데, 대중으로 넓어지기 전에 판매가 한동안 주춤했어요. 이 구간은?

레몬시장 / **캐즘** / 골디락스 경제 / 유동성 함정

힌트: 땅이 갈라진 깊은 틈이라는 뜻의 영어예요. · [근거](https://www.venturesquare.net/2342/)

새 용어: 새 상품이 초기 이용자에서 대중으로 넘어가기 전에 수요가 주춤하는 구간. 대중은 새로움보다 가격과 편리함, 검증을 따지기 때문이에요.

### 203. 골드

경기가 나쁘다며 온 동네가 지갑을 닫자 가게 수입이 줄고, 결국 모두의 저축할 돈도 줄었어요. 이 현상은?

구축효과 / 승자의 저주 / 공유지의 비극 / **절약의 역설**

힌트: 한 사람에게는 옳은 일이 모두에게는 다르게 나타나요. · [근거](https://ko.wikipedia.org/wiki/절약의_역설)

새 용어: 모두가 아끼면 경제 전체의 소득이 줄어 저축도 늘지 않을 수 있는 현상. 누군가의 소비는 다른 사람의 소득이기 때문이에요.

### 204. 골드

정부가 큰 사업을 하려고 돈을 많이 빌리자 금리가 올라, 기업들이 투자를 미뤘어요. 이 현상은?

**구축효과** / 유동성 함정 / 절약의 역설 / 낙수효과

힌트: 한 쪽이 늘며 다른 쪽을 밀어내요. · [근거](https://ko.wikipedia.org/wiki/구축)

새 용어: 정부 지출이 늘면서 금리가 올라 민간의 투자가 밀려나는 현상. 정부가 돈을 많이 빌리면 자금의 값인 금리가 오를 수 있어요.

### 205. 골드

뷔페에서 첫 접시는 황홀했는데 네 번째 접시는 감흥이 거의 없어요. 더할수록 하나의 만족이 줄어드는 이 경향은?

규모의 경제 / **한계효용 체감** / 비교우위 / 파레토 법칙

힌트: '하나 더'의 기쁨이 점점 작아져요. · [근거](https://ko.wikipedia.org/wiki/한계효용)

새 용어: 같은 것을 더 가질수록 하나가 주는 만족이 줄어드는 경향. 급한 욕구가 먼저 채워지기 때문이에요.

### 206. 골드

변호사가 타자도 비서보다 빠르지만, 자신은 변론에 집중하고 타자는 맡기는 편이 더 이득이에요. 이 원리는?

교차보조 / 규모의 경제 / **비교우위** / 범위의 경제

힌트: 누가 더 잘하나보다 무엇을 덜 포기하나를 봐요. · [근거](https://ko.wikipedia.org/wiki/비교_우위)

새 용어: 모든 일을 더 잘해도, 포기하는 것이 상대적으로 적은 일을 나눠 맡으면 서로 이득인 원리. 한 일을 고르면 다른 일을 포기하는 비용이 사람과 나라마다 다르기 때문이에요.

### 207. 골드

은행이 위험하다는 소문에 예금자들이 앱과 창구로 몰려 한꺼번에 돈을 빼요. 이 사태는?

유동성 함정 / **뱅크런** / 치킨게임 / 블랙스완

힌트: 불안이 예금자들 사이에 한꺼번에 번졌어요. · [근거](https://ko.wikipedia.org/wiki/뱅크런)

새 용어: 은행이 못 돌려줄까 걱정한 예금자들이 한꺼번에 돈을 찾는 사태. 은행은 맡은 돈을 모두 금고에 두지 않아, 몰려서 찾으면 멀쩡한 곳도 버티기 어려워요.

### 208. 골드

아무도 가능성을 따져 보지 않았던 사건이 갑자기 터져 시장이 크게 흔들렸어요. 이런 사건을 비유하는 말은?

**블랙스완** / 회색 코뿔소 / 레몬시장 / 뱅크런

힌트: 흰 새만 있다고 믿던 사람들이 다른 색을 만났어요. · [근거](https://ko.wikipedia.org/wiki/블랙_스완_이론)

새 용어: 거의 일어나지 않을 것 같았지만 터지면 충격이 매우 큰 뜻밖의 사건. 과거에 본 적이 없으면 없다고 여기기 때문이에요. 검은 백조의 발견에서 온 비유예요.

### 209. 골드

가계 빚이 위험하다는 경고가 몇 년째 나오고 모두가 알지만 대책을 계속 미뤄요. 이런 뻔히 보이는 큰 위험은?

코브라 효과 / 뱅크런 / **회색 코뿔소** / 블랙스완

힌트: 멀리서부터 보이는 커다란 동물에 빗댔어요. · [근거](https://mofe.go.kr/sisa/dictionary/detail?idx=2964)

새 용어: 계속 경고가 나오는데도 대응을 미루는 크고 뻔한 위험. 눈에 보이지만 당장 급하지 않아 보여 미루기 때문이에요. 미셸 부커가 2013년에 소개했어요.

### 210. 골드

금리를 더 내릴 수 없게 되자 중앙은행이 국채를 대량으로 사들여 시중에 돈을 풀었어요. 이 정책은?

재정정책 / 자동안정화장치 / **양적완화** / 유동성 함정

힌트: 금리가 아니라 돈의 '양'을 늘려요. · [근거](https://ko.wikipedia.org/wiki/양적_완화)

새 용어: 중앙은행이 채권 등을 사들여 시중에 돈을 직접 푸는 정책. 금리를 더 내리기 어려울 때 쓰는 방법이에요.

### 211. 골드

작은 공방들이 골목을 유명하게 만들었는데, 임대료가 치솟아 그 공방들이 떠나게 됐어요. 이 현상은?

**젠트리피케이션** / 낙수효과 / 구축효과 / 자산효과

힌트: 뜬 동네의 그늘이에요. · [근거](https://ko.wikipedia.org/wiki/젠트리피케이션)

새 용어: 낡은 동네가 뜨면서 임대료가 올라 원래 살던 사람과 가게가 밀려나는 현상. 찾는 사람과 투자가 늘면 부동산 값과 임대료가 오르기 때문이에요.

### 212. 골드

'큰 기업이 잘되면 협력업체와 동네 가게까지 혜택이 흘러내린다'는 주장이에요. 이것을 부르는 말은?

**낙수효과** / 절약의 역설 / 자산효과 / 구축효과

힌트: 위 컵에서 넘친 물이 아래 컵을 채우는 모습이에요. · [근거](https://ko.wikipedia.org/wiki/낙수_효과)

새 용어: 대기업과 부유층의 성장이 아래로 흘러 모두에게 퍼진다는 주장. 투자와 소비가 늘면 일자리와 거래가 따라 늘 것이라는 생각이에요.

### 213. 골드

'수술 성공률 90%'라고 들으면 안심되는데 '10명 중 1명은 실패'라고 들으면 망설여져요. 이 현상은?

구성효과 / 자산효과 / **프레이밍 효과** / 기저효과

힌트: 같은 그림도 액자에 따라 달라 보여요. · [근거](https://ko.wikipedia.org/wiki/프레이밍)

새 용어: 같은 내용도 어떻게 표현하느냐에 따라 판단이 달라지는 현상. 사람은 내용과 함께 표현의 방향에 반응하기 때문이에요.

### 214. 골드

월급이 3% 올라 부자가 된 기분이었는데, 물가는 5% 올랐다는 걸 따지지 않았어요. 액수에 속는 이 경향은?

구성효과 / **화폐착각** / 자산효과 / 프레이밍 효과

힌트: 숫자는 커졌는데 살 수 있는 건 줄었어요. · [근거](https://ko.wikipedia.org/wiki/화폐_착각)

새 용어: 물가 변화를 잊고 돈의 액수만으로 판단하는 경향. 숫자는 바로 보이지만 살 수 있는 양은 따져야 알 수 있기 때문이에요.

### 215. 골드

식당이 음식값을 올리려면 차림표와 간판을 새로 만들어야 해서 값 바꾸기를 미뤄요. 이렇게 가격 변경에 드는 것은?

송금 중계수수료 / **메뉴비용** / 고객획득비용 / 공급충격

힌트: 값을 바꾸는 데에도 돈이 든다는 이야기예요. · [근거](https://ko.wikipedia.org/wiki/메뉴_비용)

새 용어: 가격을 바꾸는 데 드는 비용. 가격표와 안내를 새로 만드는 일 때문에 값을 자주 바꾸기 어려워요.

### 216. 골드

연 6% 복리면 돈이 두 배가 되는 데 약 12년이 걸린다고 암산했어요. 이런 어림셈 방법은?

파레토 법칙 / 그레셤의 법칙 / **72의 법칙** / 굿하트의 법칙

힌트: 어떤 수를 수익률로 나누는 요령이에요. · [근거](https://ko.wikipedia.org/wiki/72의_법칙)

새 용어: 72를 연 수익률로 나눠 돈이 두 배가 되는 햇수를 어림하는 방법. 복리로 불어나는 속도를 암산하기 쉽게 만든 어림셈이에요.

### 217. 골드

금리를 0%까지 낮추고 돈을 풀어도 사람들이 쓰지 않고 현금만 쥐고 있어요. 이 상태는?

디스인플레이션 / 구축효과 / **유동성 함정** / 통화정책 시차

힌트: 돈은 흘러나왔는데 어딘가에 갇혀 버렸어요. · [근거](https://ko.wikipedia.org/wiki/유동성_함정)

새 용어: 금리를 낮추고 돈을 풀어도 소비와 투자로 이어지지 않는 상태. 앞날이 불안하면 싼 돈도 쓰지 않고 쥐고 있기 때문이에요.

### 218. 골드

성장은 꾸준하고 물가는 안정돼, 너무 뜨겁지도 차갑지도 않아요. 이런 상태를 부르는 말은?

유동성 함정 / **골디락스 경제** / 수요견인 물가상승 / 디스인플레이션

힌트: 동화 속에서 딱 알맞은 수프를 고른 아이의 이름이에요. · [근거](https://ko.wikipedia.org/wiki/골디락스_경제)

새 용어: 과열도 침체도 아닌 알맞게 좋은 경제 상태. 성장은 이어지면서 물가는 안정된 균형이에요. 동화 속 '딱 알맞은 수프'에서 온 이름이에요.

### 219. 골드

앱으로 그때그때 배달과 번역 일감을 건당 받아 일하는 사람이 늘었어요. 이런 방식의 경제는?

골디락스 경제 / 양면시장 / **긱 경제** / 범위의 경제

힌트: 공연장의 단기 섭외를 뜻하는 말에서 왔어요. · [근거](https://ko.wikipedia.org/wiki/긱_경제)

새 용어: 필요할 때마다 건당으로 일감을 맡기고 맡는 방식의 경제. 플랫폼이 일감과 사람을 바로 이어 주기 때문이에요. '긱'은 공연의 단기 섭외에서 온 말이에요.

### 220. 골드

두 회사가 손해를 감수하며 값을 계속 내리고, 누구도 먼저 물러서지 않아 둘 다 휘청여요. 이런 대결은?

담합 / 승자의 저주 / 뱅크런 / **치킨게임**

힌트: 마주 달리는 자동차에서 먼저 피하면 겁쟁이가 돼요. · [근거](https://ko.wikipedia.org/wiki/치킨_게임)

새 용어: 서로 양보하지 않고 버티다 둘 다 큰 손해를 볼 수 있는 대결. 먼저 물러서면 지는 것 같아 끝까지 버티기 때문이에요.

### 221. 골드

예금 이자가 100만 원 붙었는데 세금 15만 4천 원을 떼고 84만 6천 원이 손에 남았어요. 실제로 따져야 할 이 남은 몫은?

자산효과 / **세후수익** / 추종오차 / 실질임금

힌트: 관련 세금을 뺀 뒤의 몫이에요. · [근거](https://www.sec.gov/rules-regulations/2001/09/disclosure-mutual-fund-after-tax-returns)

### 222. 골드

인가도 등록도 없는 업체가 '원금 전액에 월 5%를 보장한다'며 불특정 다수에게서 돈을 모아요. 이런 불법 자금 조달은?

채무인수 / **유사수신** / 뱅크런 / 레버리지

힌트: 은행인 척 돈을 받는 행위예요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%9C%A0%EC%82%AC%EC%88%98%EC%8B%A0%ED%96%89%EC%9C%84%EC%9D%98%EA%B7%9C%EC%A0%9C%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C2%EC%A1%B0)

### 223. 골드

중앙은행이 금리를 올렸지만 물가에 효과가 나타나기까지는 여러 달이 걸려요. 이런 성질은?

디스인플레이션 / **통화정책 시차** / 자동안정화장치 / 인플레이션 기대

힌트: 밟고 나서 차가 늦게 서는 것과 비슷해요. · [근거](https://www.ecb.europa.eu/mopo/intro/transmission/html/index.en.html)

### 224. 골드

내년에도 값이 오를 거라 생각한 사람들이 임금 인상을 요구하고 물건을 미리 사요. 앞날의 물가에 대한 이 예상은?

통화정책 시차 / **인플레이션 기대** / 수요견인 물가상승 / 디스인플레이션

힌트: 마음속 전망이 실제 가격에도 영향을 줘요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 225. 골드

작년에는 물가가 5% 올랐는데 올해는 2%만 올랐어요. 값은 여전히 오르지만 속도가 낮아진 이 현상은?

인플레이션 기대 / 스태그플레이션 / **디스인플레이션** / 수요견인 물가상승

힌트: 값이 내리는 것과는 달라요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 226. 골드

소득이 늘어 사려는 사람이 한꺼번에 몰리자 여러 물건값이 함께 올랐어요. 이런 상승은?

통화정책 시차 / 환율 전가 / **수요견인 물가상승** / 디스인플레이션

힌트: 원가가 아니라 사려는 힘이 끌어올려요. · [근거](https://www.ecb.europa.eu/mopo/intro/transmission/html/index.en.html)

### 227. 골드

원화 가치가 떨어지고 몇 달 뒤 수입 커피와 밀가루의 국내 값이 올랐어요. 바깥에서 생긴 비용 변화가 국내 가격표로 넘어오는 이 현상은?

환노출 / 환헤지 / **환율 전가** / 환전 스프레드

힌트: 바깥의 변화가 매장 가격표까지 건너와요. · [근거](https://www.ecb.europa.eu/press/economic-bulletin/articles/2020/html/ecb.ebart202003_01~7fc0abdec2.en.html)

### 228. 골드

은행에서 달러를 살 때는 1,420원, 팔 때는 1,370원이었어요. 이 두 값의 차이는?

환노출 / 송금 중계수수료 / **환전 스프레드** / 환율 전가

힌트: 수수료가 가격 차이 속에 숨어 있어요. · [근거](https://www.gov.uk/hmrc-internal-manuals/vat-finance-manual/vatfin2730)

### 229. 골드

해외로 1,000달러를 보냈는데 받는 사람에게는 980달러가 도착했어요. 중간 은행이 떼어 간 이것은?

환전 스프레드 / 환율 전가 / **송금 중계수수료** / 고객획득비용

힌트: 돈이 거쳐 가는 길목에서 붙어요. · [근거](https://www.fca.org.uk/publications/good-and-poor-practice/consumer-duty-international-payment-pricing-transparency-good-poor-practice)

### 230. 골드

6개월 뒤 달러를 받을 수출회사가 환율이 떨어질까 봐 지금 미리 교환 가격을 정해 두었어요. 이런 대비는?

**환헤지** / 레버리지 / 환노출 / 환율 전가

힌트: 흔들림에 울타리를 쳐요. · [근거](https://www.bis.org/publications/bulletin-123-investment-funds-de-facto-currency-risk-exposure.pdf)

### 231. 골드

해외 주식을 샀는데 주가가 그대로여도 환율이 내리면 원화로 본 금액이 줄어요. 환율 영향을 그대로 받는 이 상태는?

환전 스프레드 / 환헤지 / **환노출** / 환율 전가

힌트: 울타리 없이 바람을 맞고 있어요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/international-investing)

### 232. 골드

올해 상품을 6,000억 달러 팔고 5,500억 달러어치 사 와 500억 달러가 남았어요. 이 차이는?

환노출 / 재정정책 / 경상수지 / **무역수지**

힌트: 물건의 수출입만 따져요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 233. 골드

상품 거래에 여행 같은 서비스, 해외에서 받은 배당까지 합쳐 나라의 대외 거래를 따진 이것은?

재정정책 / 환노출 / 무역수지 / **경상수지**

힌트: 물건만 보는 지표보다 범위가 넓어요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 234. 골드

가로등 불빛은 내가 누려도 옆 사람 몫이 줄지 않고, 돈을 안 낸 사람만 막기도 어려워요. 이런 재화는?

독점 / 양면시장 / 기펜재 / **공공재**

힌트: 시장에 맡기면 충분히 공급되기 어려워요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 235. 골드

누구나 쓰는 목초지에 저마다 소를 더 풀다가 풀이 모두 사라졌어요. 이 문제는?

무임승차 / 죄수의 딜레마 / 절약의 역설 / **공유지의 비극**

힌트: 주인 없는 자원이 먼저 망가져요. · [근거](https://openstax.org/books/introduction-political-science/pages/6-4-collective-action-problems-the-problem-of-incentives)

### 236. 골드

건강에 자신 없는 사람이 주로 보험에 몰려, 보험사의 부담이 커졌어요. 정보 차이 때문에 가입 전에 생기는 이 문제는?

**역선택** / 외부효과 / 무임승차 / 도덕적 해이

힌트: 거래 전부터 불리한 상대가 더 많이 찾아와요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 237. 골드

어느 지역에 물건을 공급하는 회사가 단 하나뿐이라 값을 올려도 다른 선택이 없어요. 이 시장 구조는?

과점 / 담합 / 양면시장 / **독점**

힌트: 경쟁자가 사실상 없어요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 238. 골드

휴대전화 통신처럼 서너 회사가 시장 대부분을 차지하고 서로의 움직임을 살펴요. 이 구조는?

담합 / 공공재 / 독점 / **과점**

힌트: 하나는 아니고 몇 안 돼요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 239. 골드

경쟁해야 할 세 회사가 몰래 만나 '값을 함께 올리자'고 약속했어요. 이 행위는?

독점 / 과점 / **담합** / 교차보조

힌트: 겉은 경쟁, 속은 짬짜미예요. · [근거](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1033074599)

### 240. 골드

배달 앱은 손님이 많아야 가게가 모이고, 가게가 많아야 손님이 모여요. 두 집단을 잇는 이런 시장은?

과점 / **양면시장** / 범위의 경제 / 롱테일

힌트: 앞면과 뒷면의 이용자가 서로를 끌어요. · [근거](https://www.oecd.org/content/dam/oecd/en/publications/reports/2019/05/an-introduction-to-online-platforms-and-their-role-in-the-digital-transformation_970fc377/53e5f593-en.pdf)

### 241. 골드

빵집이 같은 오븐과 직원으로 쿠키까지 만들어, 따로 차리는 것보다 비용이 적게 들어요. 이 효과는?

**범위의 경제** / 규모의 경제 / 양면시장 / 교차보조

힌트: 많이보다 '여러 가지를 함께'가 핵심이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 242. 골드

영화관이 표는 싸게 팔고 팝콘에서 남겨 전체를 유지해요. 한쪽 수익으로 다른 쪽 낮은 값을 받치는 방식은?

**교차보조** / 고객획득비용 / 규모의 경제 / 범위의 경제

힌트: 이쪽에서 벌어 저쪽을 메워요. · [근거](https://www.oecd.org/content/dam/oecd/en/publications/reports/2019/05/an-introduction-to-online-platforms-and-their-role-in-the-digital-transformation_970fc377/53e5f593-en.pdf)

### 243. 골드

새 앱이 광고비 1,000만 원을 써서 1,000명이 가입했어요. 한 명당 1만 원꼴인 이 지표는?

메뉴비용 / 송금 중계수수료 / 교차보조 / **고객획득비용**

힌트: 손님 한 사람을 모셔 오는 값이에요. · [근거](https://openstax.org/books/principles-marketing/pages/2-4-marketing-plan-progress-using-metrics)

### 244. 골드

은행이 위험한 상품을 팔면서 원금을 잃을 수 있다는 점을 고객이 이해하게 알려야 해요. 이 책임은?

채무인수 / 부당약관 / 채권양도 / **설명의무**

힌트: 파는 쪽이 먼저 알기 쉽게 말해야 해요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%95%BD%EA%B4%80%EC%9D%98%EA%B7%9C%EC%A0%9C%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C3%EC%A1%B0)

### 245. 골드

'어떤 경우에도 환불 불가, 모든 책임은 고객'처럼 한쪽에만 지나치게 불리한 조항은?

설명의무 / **부당약관** / 연대보증 / 채무인수

힌트: 공정함을 잃어 효력이 부정될 수 있어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%95%BD%EA%B4%80%EC%9D%98%EA%B7%9C%EC%A0%9C%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0/%EC%A0%9C6%EC%A1%B0)

### 246. 골드

친구가 못 갚으면 대신 갚겠다고 서명했는데, 채권자가 친구에게 청구해 보지도 않고 곧바로 나에게 전액을 갚으라고 해요. 이런 강한 책임 형태는?

채무인수 / 설명의무 / 채권양도 / **연대보증**

힌트: '저 사람에게 먼저 받으라'고 미룰 수 없어요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C437%EC%A1%B0)

### 247. 골드

돈을 받을 권리를 가진 가게가 그 권리를 다른 회사에 넘겼고, 이제 그 회사에 갚으래요. 이것은?

**채권양도** / 채무인수 / 연대보증 / 유사수신

힌트: 바뀐 쪽은 '받을 사람'이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C450%EC%A1%B0)

### 248. 골드

부모님이 진 빚을 자녀가 채권자의 동의를 얻어 자기 빚으로 떠안았어요. 이것은?

**채무인수** / 설명의무 / 연대보증 / 채권양도

힌트: 바뀐 쪽은 '갚을 사람'이에요. · [근거](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%AF%BC%EB%B2%95/%EC%A0%9C454%EC%A1%B0)

### 249. 골드

개별 회사에는 문제가 없는데 금리 급등으로 거의 모든 주식이 함께 떨어졌어요. 이런 위험은?

집중위험 / 신용위험 / 유동성위험 / **시장위험**

힌트: 종목을 늘려도 다 피할 수는 없어요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/what-risk)

### 250. 골드

돈을 빌려 간 회사가 자금난에 빠져 이자와 원금을 못 갚을 수 있어요. 이 위험은?

유동성위험 / 시장위험 / 집중위험 / **신용위험**

힌트: 상대가 약속을 못 지킬 가능성이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 251. 골드

급히 현금이 필요한데 가진 것은 상가뿐이라 헐값에라도 내놓아야 할 상황이에요. 이 위험은?

집중위험 / 시장위험 / 신용위험 / **유동성위험**

힌트: 팔고 싶을 때 제값에 팔기 어려워요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/glossary/liquidity-or-marketability)

### 252. 골드

월급도 회사에서 받고 저축도 그 회사 주식에 몰아넣었어요. 회사가 흔들리면 둘 다 잃는 이 위험은?

추종오차 / 신용위험 / 시장위험 / **집중위험**

힌트: 한곳에 너무 많이 몰렸어요. · [근거](https://www.investor.gov/introduction-investing/getting-started/asset-allocation)

### 253. 골드

내 돈 1억 원에 빌린 2억 원을 더해 3억 원을 투자했어요. 빚으로 규모를 키우는 이것은?

자산효과 / 집중위험 / 환헤지 / **레버리지**

힌트: '지렛대'라는 뜻이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 254. 골드

지수를 따라가는 상품인데, 비용과 운용 방식 때문에 날마다 수익률이 지수와 조금씩 엇갈려요. 이렇게 어긋나는 정도를 뭐라고 할까요?

레버리지 / **추종오차** / 집중위험 / 구성효과

힌트: 그림자가 주인과 살짝 다르게 움직였어요. · [근거](https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4)

### 255. 골드

평가회사가 어느 기업의 빚 갚을 능력을 AAA, BB처럼 매겼어요. 이것은?

선행지표 / 중위소득 / **신용등급** / 신용위험

힌트: 글자로 매기는 성적표예요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 256. 골드

일하는 사람과, 일자리를 찾으며 일할 수 있는 실업자를 합친 인구는?

고용률 / 중위소득 / **경제활동인구** / 비경제활동인구

힌트: 노동시장에 발을 들인 사람 전체예요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 257. 골드

학업에만 전념하는 학생처럼, 취업해 있지도 않고 일자리를 찾고 있지도 않은 사람들을 통계에서는 뭐라고 할까요?

고용률 / 경제활동인구 / **비경제활동인구** / 실업률

힌트: 노동시장 바깥에 있어요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 258. 골드

만 15세 이상 100명 중 60명이 일하고 있어요. 이 60%를 뭐라고 할까요?

중위소득 / 실업률 / **고용률** / 경제활동인구

힌트: 분모가 해당 나이의 인구 전체예요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 259. 골드

일하거나 일자리를 찾는 100명 중 4명이 아직 못 구했어요. 이 4%는?

고용률 / 경제활동인구 / **실업률** / 비경제활동인구

힌트: 분모는 노동시장에 참여한 사람들이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 260. 골드

월급 명세서에 작년 250만 원, 올해 260만 원이라고 찍혔어요. 물가를 따지지 않은 이 액수는?

화폐착각 / **명목임금** / 실질임금 / 자산효과

힌트: 겉으로 보이는 돈의 숫자예요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 261. 골드

월급은 4% 올랐는데 물가가 6% 올라, 살 수 있는 양은 오히려 줄었어요. 구매력으로 본 임금은?

세후수익 / **실질임금** / 명목임금 / 화폐착각

힌트: 장바구니에 얼마나 담기는지로 봐요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 262. 골드

101가구를 소득 순서로 세웠을 때 정확히 51번째 가구의 소득은?

**중위소득** / 기저효과 / 명목임금 / 실질임금

힌트: 한가운데 서 있는 값이에요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 263. 골드

건축 허가와 신규 주문처럼, 경기보다 먼저 움직여 앞날을 가늠하게 하는 것은?

동행지표 / **선행지표** / 계절조정 / 후행지표

힌트: 앞서 달리는 신호예요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 264. 골드

지금의 생산과 판매처럼 현재 경기와 나란히 움직여 '지금'을 보여 주는 것은?

후행지표 / **동행지표** / 선행지표 / 계절조정

힌트: 현재와 발을 맞춰요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 265. 골드

경기가 살아난 한참 뒤에야 변하는 것들처럼, 지나간 흐름을 확인해 주는 것은?

계절조정 / 선행지표 / **후행지표** / 동행지표

힌트: 뒤늦게 따라와요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 266. 골드

아이스크림은 여름마다 잘 팔려서, 통계를 내는 기관이 그런 반복 영향을 걷어 내고 흐름을 봐요. 이 처리는?

구성효과 / **계절조정** / 기저효과 / 자동안정화장치

힌트: 해마다 되풀이되는 물결을 덜어 내요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 267. 골드

임금이 낮은 일자리가 한꺼번에 줄자, 아무도 임금이 오르지 않았는데 평균 임금이 올랐어요. 이 현상은?

화폐착각 / **구성효과** / 자산효과 / 계절조정

힌트: 섞인 비율이 바뀌어 생긴 착시예요. · [근거](https://www.bls.gov/opub/hom/ces/concepts.htm)

### 268. 골드

소득은 그대로인데 집값과 주식이 오르자 부자가 된 기분에 씀씀이가 커졌어요. 이 현상은?

구성효과 / 화폐착각 / **자산효과** / 낙수효과

힌트: 가진 것의 값이 지갑을 열게 해요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 269. 골드

경기가 나빠지자 정부가 세금을 깎고 공공사업 지출을 늘렸어요. 이런 정책은?

**재정정책** / 양적완화 / 자동안정화장치 / 통화정책 시차

힌트: 중앙은행의 금리가 아니라 나라의 살림을 써요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)

### 270. 골드

경기가 나빠지면 따로 법을 새로 만들지 않아도 걷는 세금은 줄고 실업급여는 늘어요. 이 작용은?

계절조정 / 디스인플레이션 / 양적완화 / **자동안정화장치**

힌트: 미리 짜 둔 제도가 저절로 완충해요. · [근거](https://www.bok.or.kr/fileSrc/portal/5cbf35f51f3842dd9ed1fba7cef5199a/1/74ac2f04b15c4debac64fd6931aea9fd.pdf)
