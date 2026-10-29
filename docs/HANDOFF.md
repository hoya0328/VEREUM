# 다음 작업 인수인계 — 앱 v0.2 개발 완료

**확정 서비스명: VEREUM.** 2026-10-30 창업자가 이름을 확정했다. 이전 문서·시안의 ‘아는섬’은 이력이며 현재 표시명과 저장소는 VEREUM을 사용한다. 기존 DB 파일명·쿠키는 기록 보존을 위해 유지한다. GitHub 1차 정리: [GITHUB_CHECKPOINT](GITHUB_CHECKPOINT.md).

갱신 2026-10-30. 개발 완료 후 창업자는 **VEREUM 이름 확정과 GitHub 1차 정리·저장**을 요청했다. 이 요청의 범위는 docs/GITHUB_CHECKPOINT.md를 따른다. 다음 제품 작업은 직접 체험이다. 운영 기획만 하던 이전 요청은 대체됐다. [PROJECT_STATE](../PROJECT_STATE.md)·[README](../README.md)·[구현 계약](PROTOTYPE_PLAN.md)부터 읽는다.

## 완료한 변경

- 난도3종과 형식3종을 분리한54문항, 정답 카드/승급·오답 노트, 카드1장 최고 난도·골드 직접 획득.
- 하루 고정 랜덤 발견1개, 관심 밖/최근 덜 방문 섬 우선, 결과의 실제 미수집 카드→섬/난도 학습. 관심 학습 별도3목표.
- 무료토큰3·목표당추가2회, 예약/제출차감/미제출취소반환. 다음날첫회복·예정복습무료. 실제 판매 없음.
- 학습·해설·노트/연습 노출 시각 저장. 48h 유효 기억·7d/14d·오답24h회복 분리.
- schema2 비파괴 이행, 이전 카드 legacy표시·잔액/XP/소유품/진행세션 유지, 문항 스냅샷·최초 답·고유 보상.
- 기존 마을/세섬/캐릭터/꾸미기 스타일·의상 유지. 도감/난도/미수집 필터·단답 Enter·카드 Enter/Escape·320px+ 화면.

## 파일·검증

- 새 server/question-bank.mjs, public/adventure-ui.js, public/adventure.css.
- 수정 server/game.mjs, server/content.mjs, server.mjs, public/app.js/index.html, tests/game.test.mjs, scripts/check.mjs, package.json(v0.2.0), 운영 문서.
- npm test **14개 PASS**, npm run check PASS. [TEST_REPORT](TEST_REPORT.md)에 이행/서버/브라우저 증거.
- 브라우저: 경제관심→과학랜덤→오답카드0/20P→취소토큰복구→변형정답Bronze→미수집지진Silver→광년Gold직접→경제학습→총100P/카드4→망토40+배지30→30P. 외형변경/새로고침/서버재시작 후 보존, 토큰2, 기억0.
- 캡처 design/qa/v02-home-desktop.jpg, v02-cards-desktop.jpg. 브라우저 오류/경고 없음. 임시 viewport 원복·QA서버 종료.

## 안전한 재개

- 실행 start.cmd → localhost:4173. 일반 .data/aneun-island.sqlite를 초기화하지 않는다. QA는 .tmp/qa-v02-20261030.sqlite.
- 이행 전 일관된 백업 .data/backups/pre-v02-consistent-1793294668708.sqlite(integrity ok, player1/learning0) 보존. 원본/백업 삭제 금지.
- 동일 주소·브라우저 쿠키 필요. 내보낸JSON으로 복원/로그인하는 기능 없음.
- 브라우저 자동화는 CUA만, 실제 UI 입력으로 검수한다. 승인되지 않은 결제·외부 발송·공개 배포·커밋/푸시는 하지 않는다.

## 다음 작업

1. 창업자 직접 체험의 화면/문항/보상 피드백을 받는다. 이미 승인된 난도/형식/서술형 제외를 재질문하지 않는다.
2. 콘텐츠 난도·변형 동등성 편집 검수와 추가 개념을 우선순위대로 진행한다. 모든 개념에3난도는 아직 없고 난도는 임시 분류다.
3. 실제 구독·유료토큰·계정·공개 운영은 별도 기획/승인. 운영안의 Plus/토큰팩 가격은 미채택 가설이다.

장기 학습효과·시장성·실제48h 재방문·출시 준비 전체는 미검증이다. 과거 인수인계 전문은 history/docs--HANDOFF-pre-app-v02-20261030.md에 보존했다.
