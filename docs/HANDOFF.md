# VEREUM 인수인계 — v0.8.0

**최신 2026-11-25 v0.8.0:** [폰 중심 앱 실행안](MOBILE_APP_V08.md). 창업자는 60분 자율 실행과 필요한 권한을 사전 승인했다. 공통 최대480px 앱/4탭, 풍경 중심 마을, 오늘·섬의 동일 전체 화면 문제/힌트/결과, 지도 복귀 지점, 앨범 크기와 캐릭터 옷장을 구현했다. 이전 질문 모달 history는 owner API 조회 후 현행 전체 화면으로 바꾼다. `learning-screen.js`와 `mobile-home.js`를 사용하고, 오래된 중복 홈/퀴즈 렌더러를 제거했다. 공정성 테스트도 실제 사용 렌더러를 검사한다.

현재 원격은 비공개 기본 브랜치 `codex/prototype-v0.2`; 사용자 승인 범위에서 README·CHANGELOG·검증 근거를 함께 저장한다. 실제 최종 커밋/CI는 Git과 Actions를 확인한다. 앱 manifest/홈 아이콘은 기반 설정이다. API·사용자 기록을 캐시하는 service worker는 추가하지 않았다. 서버는 loopback 전용, 실물 iOS/Android 설치와 네이티브/스토어 검증은 별도다.

기존 DB는 일관 백업 후 정상 4173 서버를 재시작했으며 19테이블 126행의 해시가 같고 integrity ok다. DB/쿠키 내부 이름·schema3·규칙을 바꾸지 않았다. 아래 과거의 종료 요청은 영구 설정이 아니며 이번 작업은 PC 종료를 요청받지 않았다. 다음은 창업자 직접 체험과 실물 폰 검증이다.

**최우선 방향: 폰 앱.** 2026-11-25 창업자는 폰이 기본이고 앱으로 만들 것임을 재확인했다. [현재 디자인 진단과 다음 화면 기준](MOBILE_APP_DESIGN_20261125.md)을 우선한다. 390×844 IAB·메모리 서버의 10장 캡처로 7단계를 확인했으며 실제 휴대폰/네이티브 검증은 아니다. 다음은 마을·공통 퀴즈/힌트·카드 획득 세 화면의 앱 구조 확정이다. 현재 반응형/회귀 통과를 앱 디자인 완성으로 표현하지 않는다. 바람길 탐험가와 섬/학습/보상/기존 기록은 유지한다. 이번 진단에서 앱 코드는 바꾸거나 새 커밋/푸시하지 않았다.

**최신: 2026-11-25.** [가상 평가 10개 관점과 구현](IMPROVEMENT_20261125.md). 현재 90문항/849보관, schema3와 학습·보상·구매 규칙을 유지하며 모바일 시작·도감·결과·꾸미기, 앱 복귀와 모달 내부 연결 오류를 고도화했다. 12개 생활 예시는 canonical editorial JSON에서 수정·빌드했다. 새 서버 필드는 종료 후 소유자에게만 주는 `daily.takeaway`, 최초 오답 `confusion`, 기존 XP의 `growth` 표시다.

검증: `npm run verify` 79개 회귀+90×10, `npm run test:9000` 9,000조합, `npm run test:mobile` 14개 Chromium 시나리오. 기본 Chrome 외 경로는 `CHROME_PATH`; QA는 실제 DB나 기존 브라우저에 접속하지 않는다. 결과는 `docs/evidence/improvement-20261125/`와 `.tmp/mobile-qa/`에 있다. 후속 사용자 요청으로 코드·README·[CHANGELOG](../CHANGELOG.md)·검증 근거를 기존 비공개 기본 브랜치 `codex/prototype-v0.2`에 함께 저장한다. 최종 커밋과 원격 CI 상태는 Git/GitHub Actions에서 확인한다. 공개 배포·구독·로그인 추가는 없다. 다음은 휴대폰 직접 체험이며 기존 계획·아트·호환 기록을 보존한다.

**2026-11-06 테마 발견판.** [발견의 섬](DISCOVERY_WORLDS_20261106.md). 현재 로컬 은행은 `content/reviewed/discovery.json`의 90문항이다. `content/reviewed/bank.json`은 이전 편집본과 소유자 기록 호환용으로 유지한다. 새 문항 원본 두 파일을 편집한 뒤 `npm run content:build`, `npm run verify`, `npm run test:discoveries`를 실행한다. 다음은 창업자가 세 섬에서 용어의 흥미와 체감 난도를 확인하는 단계다.

**2026-11-06 GitHub 반영 검증.** 모바일 UI·보안 수정·출제 공정성 편집을 함께 재검사했다. 자동 71개·9,000개 합성 조합·320/390px와 데스크톱 Chromium의 주요 경로를 통과했다. [범위와 결과](VERIFICATION_20261106.md).

**2026-11-06 출제 공정성 수정.** [편집·재검사 기록](CONTENT_FAIRNESS_20261106.md). 편집본 `2026-11-06.editorial2`에서는 용어형 보기 4개 모두 같은 섬·난도의 도감 이름이고, 설명형은 정확히 일치하는 이름이 없다. `scripts/catalog-choice-fairness.mjs`를 빌드와 검사에서 사용한다. 새 출제에 적용하며 이미 배정된 문제는 저장한 보기와 응답을 이어간다.

**2026-11-06 보안 수정과 재검사.** [최신 기록](SECURITY_REVIEW_20261106.md). 서버는 유효한 상태 조회에서만 새 게스트를 만들고, 거부 요청/외부 출처에는 새 기록을 발급하지 않는다. 공개 파일 경계는 실제 경로도 확인한다. 결과 확인이 오늘 배정을 바꾸지 않으며, 뒤로 가기에서 이전 게스트의 HTML을 복원하지 않는다. 기존 쿠키·스키마·카드·라이프·보상 규칙을 유지한다. 테스트 70/70·check·라이프 우회·비밀정보 스캔 및 임시 DB Chromium 재검사를 통과했다. Cloudflare quick 기록은 Windows의 실행 격리/검증 제약 때문에 미완료다. Git 저장·공개 배포 없음.

**2026-11-06 모바일 개선 1차 구현.** 마을 주 버튼, 보유 카드 우선 도감과 접이식 필터, 문제·힌트·결과의 읽기 순서를 반영했다. 테스트 66개와 `npm run check`를 통과했다. 임시 DB에서 오늘 카드·힌트 재개·카드와 25P·도감 검색 복귀·섬 문제 창을 검증했다. [검증과 화면](MOBILE_REFINEMENT_20261106.md). 로컬 앱은 기존 4173에서 체험할 수 있다. 후속 검증에는 실제 iOS·Android의 터치, 검색 키보드, 안전영역을 포함한다.

**2026-11-06 모바일 점검:** 창업자는 휴대폰 앱을 목표로 한다. [현재 화면 점검](MOBILE_AUDIT_20261106.md)의7단계/11장 증거와 다음 모바일 구성 권고를 우선 확인한다.390px 핵심 흐름·320px 경계·PC 비교는 명시적 새 임시DB로 수행했고 실사용4173의 진행 중 문제는 조작하지 않았다. 앱 코드/규칙은 그대로이며 모바일 재구성·설치형 빌드·실기기 검증은 아직 완료가 아니다. 신규 커밋/푸시는 하지 않았다.

2026-11-04. 로컬 구현/검증과 코드 `8da755a`의 비공개 GitHub 저장·원격 자동 CI 통과를 확인했다. 최종 인수인계 문서는 후속 일반 커밋으로 저장한다. 이전의1단계만 승인 제한은 사용자의 남은 전체 단계 요청으로 확장됐다. 공개 배포·실결제·새 유료 도구는 미승인이다.

- 현재 계약은 [PROTOTYPE_V07](PROTOTYPE_V07.md). 기존 라이프/보상은 [PROTOTYPE_V03](PROTOTYPE_V03.md)의 동일 규칙을 따른다. 카드별 최초 정답/최종 해설 공개20P·10XP, 첫 카드+5P, 하루3라이프/문제당 하루1차감/보호 힌트/10분 회복이다.
- `content/editorial/{harbor,civic,science}.json`이 편집 원본이다. 기준90개는 standardSample, 최종 전체900개는 원문 대조·보기·학습가치 AI 편집본이다. `content:build`가 비공개 reviewed/bank.json·제작실·그림을 재생성한다. 최초 worktree 수입용 prepare-editorial은 일상 편집에 다시 실행하지 않는다. 통합 후11개 표현 수정이 덮어써질 수 있다.
- `server/content-policy.mjs`는 로컬 편집과 공개 승인 gate를 분리한다. `gradeCalibrated:false`를 통과시키려고 공개 gate를 낮추지 않는다. `server/exploration-catalog.mjs`가 체크섬/900개/등급별100개를 검증하고 이전27개를 archive로 보관한다.
- 새 문제의 미완료 식별자는 `server/encounter-visibility.mjs`에서 가린다. 상태·일일/회복·상세 seen·내보내기를 함께 유지해야 한다. 소유자 도전 UUID를 사용한 재개를 실제 HTTP로 검사했다. 과거27개 API 호환성은 보존한다.
- `public/collection-ui.js`는24장 페이지/검색/필터, `knowledge-reveal.js`는4개 설명·HTTPS 근거, `question-presentation.js`는 모든 등급의 수집명/아트 가림을 담당한다. 기존 세계/보행/아트 방향을 유지한다.
- 검증: `npm run verify`66/66 및 구문·900원본/체크섬/927SVG·진단·17명암비·이력/비밀정보·이전 API 차단 PASS. `npm run test:9000`10×900 PASS. [브라우저/합성 DB](evidence/content-upgrade-20261104/browser-checks.json), [전수](evidence/content-upgrade-20261104/9000-engine-cases.json), [실제 기록](evidence/content-upgrade-20261104/user-record-preservation.json).
- 임시 DB5개/탭7개에서 뽑기·취소·힌트복원·검색/Back/Forward·보관·299→300 완주·0라이프·회복5P·망토 구매/착용을 확인했다. 299개는 준비된 fixture이며 실제299회 플레이 주장이 아니다. 시계10분 이동도 QA 주입이다.17장 JPEG와 경고/오류0 로그를 저장했다. QA 서버/탭 종료, 뷰포트 복원.
- 실제 앱은 localhost4173, 같은 `.data/aneun-island.sqlite`, Node24.22.2로 실행 중이다. `.tmp/interactive-server.json` 참고. 일관 백업은 `.data/backups/pre-v070-20261104-*.sqlite`, 상세 경로는 `.tmp/pre-v070-20261104-records.json`. 실제18테이블 전후 동일/integrity ok, 실제 학습 API QA0회. DB를 초기화하거나 덮어쓰지 않는다.
- Git: 비공개 기본 브랜치 `codex/prototype-v0.2`, 코드 `8da755a9c1db1010c7bd3020c392e378f88b5905` 원격 해시 일치. [자동 CI](https://github.com/hoya0328/VEREUM/actions/runs/41821148110)의66개/9,000조합 및 보안 스캔 통과. 추가 수동 원격 실행도 통과했다. 훅은 이 clone에서 `.githooks`로 활성화했다. 최종 문서 마감은 후속 커밋이며 실제 최종 HEAD는 Git 로그를 확인한다.
- 추후: 창업자 체험, 실제 성인의 난도/이해/반복 사용 관찰. 구독/가격·계정/복구·공개 운영 보안은 아직 별도이다. 과거 draft1의 평점을 이 판에 재사용하거나 자동 변경하지 않는다.

**종료 요청:** 창업자가 작업 완료 후 PC 종료를 요청했다. 다음 재개 때는 서버가 계속 실행 중이라고 가정하지 말고 `npm start`/`start.cmd`로 같은 DB와 쿠키를 유지한다. 이 요청은 일반적인 향후 작업마다 PC를 끄라는 영구 설정이 아니다.

## 이전 기록

아래 수량·승인 범위·미완료 표시는 각 과거 날짜의 이력이다. 현재 상태는 위 내용을 우선한다.

## 최신: 출제 공정성1단계 완료 — 2026-11-03

- 사용자는5단계 계획 중1단계만 진행하라고 승인했다.2단계90개 고도화/전체 재평가/신규 출제/Git저장·공개로 확장하지 않았다. [결과/11문항 전후/7장 증거](CONTENT_FAIRNESS_STAGE1_20261103.md).
- 구현: `public/question-presentation.js`,문제/힌트와 daily-draw의 브론즈 제목·앞면 SVG·낭독 이름 가림. 결과/도감의 이름·그림 유지. `cardMetadata`의 선택적quizTitle 전달만 서버에 추가했고 스냅샷/게임/DB이행/라이프/보상 로직은 그대로다. 새 필드 없는 이전 세션은 표시 기본값으로 처리한다.
- 콘텐츠: draft2-fairness,원본7행 수정+`content/fairness-revisions.json`의 ID결합11개 발문/보기/해설·오답이유·근거. 자동 참조의 다른9문항도 연동 변경.900개 ID/이름/번호/섬/등급과900개 아트는 원판대조 PASS. 선택한 근거11개가 있어도 전체 factChecked/승인은false/0,실제 풀27이다. 제작실은 재생성 catalog를 읽는다.
- 재현: content:build→content:check→`node scripts/run.mjs scripts/check-content-fairness.mjs`,npm test56/56,check PASS.브라우저: 신규 예금은계정/보상없는 렌더fixture;실제 앱은명시적 임시ANEUN_DB합성1명/기존27풀.3→2라이프·힌트복원·1장/25P·재열람추가0P·로그0.QA탭/서버종료,실사용DB/API미접속.전체모바일/운영보안 재검증은아니다.
- 이력: history/2026-11-03.draft1에원본JSON/3txt보존.앞선900평점/9,000관점은draft1전용이며기존감사 스크립트가현행판에서버전/해시불일치로멈추는것은의도한방어다.새평가없이평점/집계를덮어쓰거나재사용하지않는다.다음제안은2단계90개편집이며아직미착수다.

## 최신: 900문항 가상 관점 콘텐츠 감사 — 2026-11-03

- 요청: 900문항을 가상 사용자10명 관점에서 난도·도움·흥미 평가. 실제 인간0명/독립 AI0개/문제 제출0회. 한 AI 편집 평가900개와 가정 프로필10개에 대한 규칙 투영9,000행이며 가상 만족도·정답률을 실측으로 보고하지 않는다.
- 결과: [CONTENT_PERSONA_AUDIT](CONTENT_PERSONA_AUDIT_20261103.md), content/audit-20261103의 평점/프로필/41개 메모/출처4개, docs/evidence/content-audit-20261103의900검수CSV/9,000관점CSV/요약/해시. scripts/audit-content-personas.mjs로 재현. 원문 SHA-256을 고정했으므로 문항이 바뀌면 새 평가가 필요하다.
- 핵심: 신규 브론즈300개 제목=정답 선택지이며 현행 학습UI가 제목을 먼저 표시하므로 무수정 연결 위험이 있다. 제작실은 편집자용으로 제목을 보여주며 현재27개 운영 오류로 확대 해석하지 않는다. 보기 중첩7개/정의 범위4개 우선 검토,900개 공통 정의+힌트 해설·난도·의미중복7쌍을 개선할 후보로 기록했다.448개 난도 재검토는 임의의 편집 척도에 따른 제안으로 실증된 오분류가 아니다.
- 다음: 제목/보기 공정성→각 섬/난도10개씩90개를 원문·사례·새 배움 한 줄로 편집→실제 성인10명이 각18개를 분산 확인하는 후속 실험 제안. 모집/발송·구독·라이프/보상 변경은 하지 않았다. 신규 승인0/실제27 유지.
- 보존/검사: 원본9파일의 전후 해시 동일,900개/90평가 묶음/10프로필/9,000고유 조합과 각 문항10관점 단언. DB/API를 사용하지 않으며 앱 코드와 기존 기록은 변경하지 않는다. 이번 감사는 과거52개 회귀/보안/브라우저 검사의 재실행이 아니다. 새 커밋/푸시/배포 없음.

## 최신: 섬 세계 전환·900문항 제작 — 2026-11-03

- 사용자: 세 섬 이동에 로딩/차원 전환,목적지의 full 화면 테마,등급별 같은 주제 반복 대신 고유 카드,각 섬/난도100개를 둘 다 지금 제작. 계산보다 일상에 도움 되는 개념/단어·지식 획득과 많은 검색을 추가 지시했다.
- 구현: public/island-world.js/css. travelIsland는 이미지 준비/최대1.1초 연출/건너뛰기/취소·Escape·Back/4초 실패 안내. 상태·라이프 API 호출 없음. app의 visitIsland가 도착 후에만 목적지와 history를 저장하고 취소된 이동의 뒤늦은 도착을 막는다. 세 섬 전체 폭 테마/직접 출구,문제·힌트·결과도 테마 유지. 보행 그래프/원본 아트는 그대로다.
- 콘텐츠: content/drafts 3파일 각300,90소주제의 생활 맥락,문항별 주인공 소품+공통 보조 소품 명세. generated에900문항/CSV/검수큐/927아트 manifest/요약/구조 검사. scripts/content-library·build-content·card-illustration·check-content·preview-content. 실제 서버가 신규900개를 import하지 않는다. 검수 승인0개·현재 앱27개. **생성 완료와 사실검증/운영 반영 완료를 혼동하지 말 것.**
- 검색:60질의/8직접열람 시도,공식 출처 후보48개와 접근 상태. evidence는900개 모두 빈 배열이고 factChecked=false. 원문 문단별 대조/한국 법·제도 적용/과학 예외/선택지·의미중복·생활 가치·난도·그림 반복성 검수는 미완료다. 모듈형 SVG900개는900장 수작업 원화가 아니다.
- 검토: npm run content:preview → localhost4188. 루프백/Host/고정 파일과카드SVG만 제공,API/DB/환경파일 없음. 창업자 초안 검토 도구이며 운영용 관리자 인증이 아니다. design/content-studio는 공개 앱 public 밖에 있고 정답 포함catalog.js는 제작실에서만 제공한다.
- 보존: 최초 답/세션 스냅샷/기존27·54·개념카드/포인트·XP/외형 고정/라이프·보호힌트·10분 규칙/쿠키/DB 유지. 실행 앱4173은 public 파일 새로고침으로 반영. 신규 의존성0,package0.6.0.
- 상세 검증/화면/실행 정보는 [WORLD_CONTENT](WORLD_CONTENT_20261103.md). 다음 담당은 내용 편집/근거 대조와 승인 묶음의 서버 연동이다. 공개된 ID는 유지해야 하며 초안 제목 수정은 생성 ID를 바꿀 수 있으므로 승인 시 고정한다. 이전 미커밋 기획자 보고서도 보존했다. 이번 Git commit/push/공개 배포는 하지 않는다.
- 검증 마감: verify52/52·900구조/927SVG·17명암비·secret/legacy probe PASS,실사용18테이블 전체동일/integrity ok. 분리QA4190(합성1명)에서3섬·취소/Escape/Back·보행/힌트복원·25P/1장→일일50P/2장·재열람50P/라이프2 유지.320/390px 넘침0. 제작실9필터100·검색/페이지·힌트/해설/출처 링크 확인. 증거15장/results.json. QA서버/탭 종료·viewport원복,4188은별도현재 preview-content로숨김실행(.tmp/content-preview-20261103.json). 실제4173기존서버유지.900팩트체크·의미중복·실난도·최종원화·OS모션축소/오류주입·실기기는미검증.
- 실행 마감 정정: 최종검사에서 실제4173은꺼져있어 일관백업 `.data/backups/pre-v060-20261103.sqlite` 후같은DB/Node24.22.2로재실행했다. 위의기존서버유지는이전메타참조였으며현재는 `.tmp/interactive-server.json`의새실행을우선한다. 새JS/카드SVG·4188sources HTTP200,재실행뒤18테이블전체동일/integrity ok. 실제게스트로API상태조회/문제풀이를하지않았다.

아래는 이전 작업 이력이다.

## 최신: 기획자 점검 — 2026-11-02

- 요청: 현재 앱 정의·진행 단계·경쟁사·더 보완할 것을 기획자에게 검토. 별도 AI 기획 검토를 읽기 전용으로 진행하고 메인에서 공식 경쟁 조사/용량 재현과 통합했다. 인간 기획자/실제 고객 인터뷰 결과로 표현하지 않는다.
- 산출물: [PRODUCT_REVIEW](PRODUCT_REVIEW_20261102.md), [메모리 용량 결과](PLANNING_CAPACITY_CHECK_20261102.json), PROJECT_CONTEXT/ROADMAP/DECISIONS 갱신. 제품은9d5558a/v0.5.2 그대로다.
- 핵심 사실:27카드지만9개념/난도별9문항. 미노출·미보유와 준비된 회복 후보가 없으면 NO_DISCOVERY. 브론즈를 하루1개 모두 맞히면10일째 소진, 선택 탐험을 모두 맞히면 한 날짜에27장/675P·라이프3 가능. .tmp/planner-capacity-probe-20261102.mjs의 별도 메모리 DB2개로 재현, 실사용 DB/HTTP 요청 없음.
- 기획 판단: 핵심 흐름을 갖춘 로컬 알파(PHASE4), 시장/반복 사용·수익 가설은 미검증. 게임화/퀴즈/수집만으로 차별화된다고 결론 내리지 않는다. Trivia Crack/뉴닉/Imprint/싸다보카/Brilliant/Duolingo의 확인된 기능과 추론을 분리했다. 공식 출처/확인일은 보고서에 있다.
- 권고: 문항 검수/공급·소진 계획→실제 코호트 계측/접근·기록→최근 발견 수첩/작은 목표. 다음 담당은 기획/콘텐츠의 기존27문항 검수표와 추가 탐험을 포함한 공급안 구체화. 새 기능 구현 승인은 이 점검으로 대체하지 않는다.
- 검증 제안: 인터뷰 대신 준비 후 닫힌 실제 사용 약10명/D0~D7.7개 날짜 중3일 이상 daily.completed(최종 결과)인 실사용자 수를 북극성 후보로 두고 acknowledged는 분리. 소진/0라이프를 별도 표시. 업계 기준·유료 수요·학습효과 증거가 아니다.
- 변경 경계: 제품 코드·라이프/보상·DB·서버/배포·가격 미변경. 이번 문서/용량 JSON은 로컬 저장이며 새 커밋/푸시는 하지 않았다. 이전 UI 수정은9d5558a로 GitHub 반영된 상태다. 다음 개발 때 관련 문서를 함께 보존한다.

아래는 실제 UI 수정 및 그 이전의 이력이다.

## 최신: 배지·체험 섬 완료·결과 행동 수정 — 2026-11-02

- 사용자 승인: 세 항목 수정, 기존 학습/보상/기록 유지, 재검사 후 GitHub 반영. 이전 미커밋 가상 사용자 보고서/증거도 함께 보존·저장한다.
- 구현: public/design.css에서 배지51/60px 상속을 끊고 약5.39px로 표시. exploration-ui에서 결과 요약/마무리를 카드/해설보다 먼저 배치,PC는 카드 옆/모바일은 상단. 기존 finish API/data-next 그대로,0라이프는 지도 보기. 고정 오버레이 없음.
- 완료: experience-state.islandProgress는 보유/전체 수로 체험 완료를 판정한다. 모두 보기만 한 경우 회복 안내,실제9/9는 완료/체크·다음 섬/도감. 모두27장이면 도감만 안내한다. 추가 보상 없음. island-walk의 배치 함수도 완료 체크를 유지한다.300장 정식 목표 달성으로 표현하지 않는다.
- 검증: 새 의미 검사2개 포함48/48·verify·formatter/diff PASS. QA7개 계정/DB에서 남녀/기본의상·망토·배지,320/390px/PC,마지막 카드200→225P·9/9,전체/미수집 소진,힌트 새로고침·25P/카드1·재열람 추가0P,0라이프 무료해설→지도 잠금,Tab/Enter 마무리 확인. console warn/error0. [상세/10장 화면](UI_FIXES_20261102.md).
- 기록: 실제DB18테이블 전체 행 전후 동일/integrity ok,백업 .data/backups/pre-v052-20261102.sqlite. .tmp/ui-fixes-records.mjs와 .tmp/ui-fixes-20261102-record-check.json은 무시된 개인 검사물. QA결과는 docs/evidence/ui-fixes-20261102/results.json에 합성 수치만 저장.
- 환경: .tmp/ui-fixes-qa.mjs,임시DB7개/4190–4196,QA 서버/탭 종료·viewport 원복. 실제4173은 기존 서버5488/DB/runtime 유지하며 public 소스만 갱신되어 브라우저 새로고침 필요. PID는 재사용될 수 있으므로 .tmp/interactive-server.json과 실제 포트로 재확인한다.
- 범위: 서버/API/schema3/문항/보상/외형 고정/원화 변경 없음. 도감 목표 맥락·재열람 제목·신규 기능/결제는 후속. 기존 비공개 기본 브랜치 codex/prototype-v0.2에 일반 커밋/푸시하며 실제 해시는 Git/최종 보고로 확인한다. 공개 배포 없음.

아래는 수정 전 감사 및 이전 구현의 이력이다. 최신 상태는 위를 우선한다.

## 최신: 가상 사용자 10유형 테스트 — 2026-11-02

- 사용자 요청: 가상 사용자10명 정도로 부족한 점·보완점·추가 기능을 검토할 수 있는지. 실제 작업으로 진행해 계정10개/임시 DB10개를 만들고 한 AI 평가자가 순차 UI 과제를 수행했다. 인간/독립 AI10명의 반응이나 부하 시험은 아니다.
- 기준: 직전 승인 작업은781d96d로 비공개 기존 브랜치에 커밋/푸시·원격 일치 확인 완료. 이번 테스트는 그 코드 그대로 실행했다. [보고서/시나리오10개·18장 화면](PERSONA_AUDIT_20261102.md), [합성 수치](evidence/personas-20261102/results.json).
- 정상: 신규 시작/카드 뽑기, 필터/섬 이동/골드, 두 오답 최대1차감/새 문제, 힌트 새로고침, 오늘 난도 고정, 구매/착용 보존,0라이프 보호 기회, 키보드 시작/취소/재개/정답, 완료 결과 중복 보상0, 내보내기에 새 카드3/탐험3 포함.
- 미수정 발견: 상단 배지51px가30×42px 캐릭터를 넘는다.390px client375/scroll381, 제거 시375/375;320px305/314. 이전 profile img의51/60px 높이를 새 CSS가 배지에 다시 표시해 드러낸 문제. 경제9/9 후 모든 노드가 잠겼는데 선택 지시가 남고 완주 안내가 없다.
- 다음 권고: 두 표시 문제→모바일 결과의 보상/다음 행동 가시성→도감에서 찾던 카드/난도 맥락→재열람 제목. 추가 기능은 최근 배운 카드/다음 꾸미기 목표/난도 예시를 작게 검토한다. 전면 반복 복습·보상 정책·구독·키즈로 확대하지 않았다.
- QA 경계: .tmp/persona-qa.mjs가4190–4199/포트별 합성 계정을 연결. 데이터는 .tmp/persona-qa-20261102/. 실제 사용자 DB는 읽기 전용 전후 대조,18테이블 전체 동일/integrity ok. .tmp/personas-20261102-record-check.json 보관. 서버/탭 종료·viewport 원복. 실제4173은 유지한다.
- 이번 변경: 보고서·증거·작업 문서만 로컬 저장. 제품 코드·규칙 수정, 새 커밋/푸시/공개 배포 없음. 직전46개 자동 회귀 검사는 과거 기록이며 이번 브라우저 감사에서 재실행한 것으로 보고하지 않는다.

## 최신: 코드·클린코드·보안 수정과 GitHub 저장 — 2026-11-02

- 사용자 승인: 코드 검증·클린코드·보안 검사, 발견 문제 해결 후 GitHub 업로드. 아래 v0.5.0의 미커밋 디자인/도구/증거도 이번 저장에 포함한다. 공개 배포·과금·계정 정책 변경은 없다.
- 수정: API 요청별15초 제한/오류 안내, daily-discovery의 지연 응답 후 취소 확인, daily-draw의 close/Escape/실패 정리, HTTP URL/JSON 파싱 경계, 검토 서버 예외/메서드/헤더. 기존 학습·보상·쿠키·DB 식별자/schema3 유지.
- 코드: api-client.js/daily-discovery.js/server/http-input.mjs 분리, 주요 변경 파일 Prettier3.6.2 정리(임시 도구만, 앱 의존성0), 구문 검사 재귀화, npm run verify 추가. 외부 원문/라이선스/해시·생성 아트 유지.
- 검증: verify 46/46·check·디자인/8쌍 명암비·비밀정보/도달 가능한 이력 발견0·legacy probe PASS, formatter/diff PASS. 메모리 HTTP의 익명/A/B·위조 관리자/보상·정적 출력 양성 대조 포함. [최신 보고서](SECURITY_REVIEW_20261102.md).
- 브라우저: 실제 사용자 DB 대신 임시 QA4186/주입 날짜 사용. 2.5초 지연 중 Back→같은 문제 이어가기, 오답3→2/모바일 힌트 복원→정답25P/카드1, 다음 날 연출 Escape/재개,320px 넘침 없음. console warn/error 없음. QA 서버/탭 종료·뷰포트 원복.
- 기록: 이번 작업 전후 사용자DB18테이블 전체 행 동일/integrity ok. .data/backups/pre-v051-20261102.sqlite 일관 백업. .tmp/security-20261102-record-check.json은 개인 QA 증적으로 무시되며 Git 저장하지 않는다. 이전 v0.5.0의 추가2행 기록과 혼동하지 않는다.
- 실행: 실제 localhost4173은 현재 코드/기존 DB/Node24.22.2로 재시작. .tmp/interactive-server.json 메타와 npm start/start.cmd 유지. 사용자 체험 전 브라우저를 새로고침한다. 전역24.16.0은 그대로다.
- Git: 비공개 origin hoya0328/VEREUM, 기존 기본 브랜치 codex/prototype-v0.2 유지. 승인된 작업만 일반 커밋/푸시, 강제 갱신·공개 배포 없음. 실제 원격 해시는 Git/최종 보고에서 확인한다.
- 한계/다음: 게스트 쿠키 재발급 제한·계정 복구·실결제·공개 TLS/부하/외부 침투 검증 미완료. 창업자 체험 후 콘텐츠/카드 아트 개선. 이번 PASS를 운영 전체의 보안 인증으로 확대하지 않는다.

아래는 v0.5.0 적용 시점 및 이전 작업의 이력이다. 최신 상태는 위를 우선한다.

## 최신: 실제 앱 디자인 적용 — 2026-11-02

- 사용자 승인: 검토본 디자인을 마을→지도→문제/힌트→획득/도감→꾸미기 전체에 적용, 오늘 카드 뽑기 연출. 기록과 학습/보상 유지.
- 구현: public/design-tokens.css(검토 토큰과 동일), design.css(기존 CSS 뒤 최종 레이어), exploration-ui.js(실제 데이터의 구성/카드 프레임/한국어 안내), daily-draw.js(뒷면→뒤집기→문제), app.js/index.html 연결. 현재 package0.5.0/schema3. 이전 CSS·소스 원화·보행 좌표 유지.
- 일일 연출은 API에서 배정한 첫 질문에만 적용. 카드 뒤집기는 답/보상/새 추첨이 아니다. 취소/Escape/Back은 같은 문제를 보존하고, 힌트/결과 재열람에는 연출을 생략. replay는 받은 보상/지급 완료 표시. render가 필터/난도 선택의 키보드 초점을 복원한다.
- 검증: npm test38/38·npm run check·check-design·diff check PASS. 임시 QA DB4183과 일관 복제/미래 날짜4184 사용. 오답3→2/힌트→25P+카드1, 지도 보행→카드2/50P, 망토40P→10P/착용/새로고침, 다음 날/취소/Back/0라이프 힌트 마무리·새문제잠금,320·390px/세 섬 겹침 없음. [전체 보고서/증거](DESIGN_IMPLEMENTATION_20261102.md).
- 사용자 DB는 읽기 전용 해시 대조: 작업 전 행18테이블 모두 보존/integrity ok. 일반 앱 재접속 때 기존 Game.state의 ensureDiscovery가 당일 이전 배정/활동 각1행 추가. 삭제/초기화/복원하지 않았다. 개인 해시/내용은 .tmp에만 저장.
- 실행: 실제4173 서버가 꺼져 있어 .tmp/serve-app-design.mjs로 같은 createApp을 전용Node24.22.2/실제DB에서 재실행. 메타 .tmp/interactive-server.json. 일반 시작 명령 npm start/start.cmd 유지. QA4183/4184 서버 종료, 뷰포트 원복.
- Git/배포: 로컬 변경만, 이번 커밋/푸시/공개 배포 없음. 앞선 도구/검토본의 미커밋 변경도 보존했다.
- 다음: 창업자 체험 피드백, 대표 카드 아트/문항·힌트 편집. 카드 그림은 기존 섬+주제 문양 조합이며27장 개별 신규 아트 제작 완료가 아니다. 전체 접근성/운영 보안 인증으로 확대해 보고하지 않는다.

아래는 실제 적용 전 검토본 및 v0.4.0 이력이다. 위 최신 항목과 상충하면 위를 우선한다.

## 2026-11-02 디자인 작업 인수인계

- 요청/확정: 외부 MCP/GitHub 디자인 기술과 디자이너 역할 도입, 전체 화면 통일감 우선. 밝은 픽셀 세계/마을+3섬/기존 캐릭터/학습·보상 유지.
- 설치: `~/.codex/skills/frontend-design`(Anthropic 원문/Apache-2.0, commit41bbe19...), `~/.codex/skills/vereum-designer`(VEREUM 전용 역할). 프로젝트 원본 design/skills/vereum-designer, 외부 사본/라이선스/해시 design/vendor-skills/frontend-design. 다음 턴부터 재사용 가능. 설치본과 검토본 해시 일치 확인.
- MCP/플러그인: Figma 인증 연결 확인(Starter/View, Code Layers 불가 응답), 실제 파일 쓰기는 안 했다. Product Design은 작업 중 설치됨을 재확인했고 로컬0.1.56의 index/user-context/audit/design-qa 지침을 읽었다. context preflight는 저장 컨텍스트 없음이라 현재 대화/저장소로 계속했다. 실제 이미지 타깃 구현/충실도 검사 전체를 수행했다고 주장하지 않는다. PixelLab/Pro Max는 미설치/미실행 후보. 외부 서비스에 그림/사용자 데이터를 업로드하지 않았다.
- 문서/검토본: DESIGN_SYSTEM/TOOLCHAIN, design/system/tokens.css, design/review-20261102의5화면. 상단 화면 선택/모바일 폭 전환/문제·힌트·결과/도감 필터/꾸미기 예시. 가상 지갑/카드 상태이며 API/DB와 연결하지 않았다. 개별 카드 아트는 기존 섬 그림을 재사용한 프레임 예시다.
- 실행: `node scripts/run.mjs scripts/preview-design.mjs` → http://localhost:4182/. 현재 검토 서버는 같은 코드의 .tmp 사본으로 실행 중이다. 프로세스/포트/시작시각 메타는 `.tmp/design-preview-server.json`. 고정 파일 목록만 제공, API·DB·원화·키는 제공하지 않는다. 일반 앱4173을 바꾸거나 사용자 DB를 테스트하지 않았다. 검토 탭을 전달용으로 유지했고 viewport는 원복했다.
- 검증: `node scripts/run.mjs scripts/check-design.mjs` 기본 스킬 메타데이터/원본해시/JS구문/자산/본문토큰8쌍명암비 PASS(최소5.17:1), npm run check PASS. Python 공식 스킬 validator는 PyYAML 부재로 미실행이며 새 의존성을 설치하지 않았다. 브라우저320/390px/데스크톱 시안·상태/필터/폭 전환 확인, warn/error 로그 없음. [검토 노트](../design/review-20261102/REVIEW_NOTES.md). 실제 앱 회귀 테스트나 전체 접근성 인증으로 확대하지 않는다.
- 다음: 디자이너 스킬을 사용해 공통 토큰/부품 → 마을/지도/문제/힌트/보상 → 도감/꾸미기·예외 상태 순으로 실제 UI에 적용한다. 학습 로직과 기록을 보존하고 개발 시 임시 ANEUN_DB에서 npm test/check 및 사용자 흐름 검증. 이번 변경은 커밋/푸시/공개 배포하지 않았다.

### Product Design 설치 후 실제 감사 적용

`audit` 워크플로로 현재 검토본을 직접 캡처·저장·재열람하고 [DESIGN_AUDIT_20261102.md](DESIGN_AUDIT_20261102.md)에 5단계 결과와 수정 전/후 증거를 남겼다. review.js/css에서 모바일 난도 안내·수집 수, 한글 제목 줄바꿈, 화면/질문/힌트/결과 초점, 검토 알림의 본문 가림, 의상 미리보기 이동을 보완했다. 320/390px·데스크톱, 오답 C→힌트→정답 B→획득→도감/필터와 망토 미리보기를 확인했다. 힌트에서 Tab→보기 A/3px 초점 테두리, warn/error 없음, 기본 뷰포트 원복/마을 탭 유지. `check-design` PASS. 실제 앱/DB 변경과 전체 회귀 테스트는 없으며 design-qa 충실도 판정과도 구분한다.

아래는 실제 실행 앱 v0.4.0의 기존 인수인계다.

2026-10-30. 사용자 승인: 남은 보안2건 수정·Node 업데이트·기록/보상 재검사·GitHub 반영 + 작은 캐릭터가 섬의 물음표로 걸어가 도착! 뒤 문제 카드 표시. [현재 상태](../PROJECT_STATE.md), [계약](PROTOTYPE_V03.md), [검증](TEST_REPORT.md), [보안](SECURITY_REVIEW_20261030.md).

## 구현

- server.mjs: 이전 신규POST4개410/LEGACY_CREATION_DISABLED. UI만 숨긴 것이 아니라 HTTP에서 닫았다. 기존 소유자 세션 GET/answer/ack/cancel·카드 열람은 유지. game.mjs의 내부 호환 함수는 이행/기존 기록/테스트용으로 남긴다. 새 API로 다시 공개하지 않는다.
- server/runtime.mjs: 최소24.22.1의Node24.x만 서버 시작. `.node-version`24.22.2. `scripts/run.mjs`가 npm start/dev/test/check/security:\* 실제 자식 실행기를 보안패치된 Node로 선택한다. 구버전으로 서버를 직접 실행하면 거부된다.
- scripts/install-node-runtime.ps1: nodejs.org 공식 ZIP/SHASUMS256·OpenJS Authenticode·실행버전 확인 후 `.runtime/`에 설치. Git/정적 제공 제외. 이 PC의 전역 MSI 교체는1603/1730 관리자 권한 부족으로 실패했고 전역24.16.0을 유지했다. 서비스/검증은 전용24.22.2 사용. 다른 프로젝트/PATH 변경 없음.
- public/island-walk.js/css: 3섬 정사각 그림 좌표에 맞춘 길/다리 그래프, 이전 도착점에서 최단 경로. 지도 캐릭터48px/모바일36px, 물음표46px 이상 터치 영역. 기존 아트의 상하/회전/방향 전환 보행이며 별도 방향별 스프라이트/자유 이동 게임 엔진은 없다.
- app.js: 서버에 문항을 먼저 고정 → 취소 가능한 보행 → 도착! → native dialog 문제 시트 상승. 정답/힌트/결과는 최신 서버 응답. Back/메뉴 전환 취소 시 뒤늦은 팝업 방지, 열린 문제는 이어가기. 모달 Back/Forward/새로고침은 서버 재조회. 완료하면 물음표로 복귀하고 표시를 다시?로 바꾼다. reduced-motion에서는 이동/등장 애니메이션을 생략한다.
- schema3·27새문항/54이전난도/27이전연습·최초답·고유카드·포인트·XP·소유품·고정외형은 유지한다. 위치는 연출이며 문제/보상/라이프 권한 근거가 아니다.

## 실행/기록 보존

`npm start`/`start.cmd` → localhost4173. 기존 `.data/aneun-island.sqlite`와 쿠키 식별자 유지. 이행/업데이트 전 백업 `.data/backups/pre-v040-20261030.sqlite`. `.tmp/pre-v040-records.json`과 읽기 전용 대조 결과 `.tmp/v040-records-check.json`: 18테이블 전체행 동일/integrity ok. 실제 데이터/쿠키/해시는 Git에 넣지 않는다.

서버 프로세스 메타는 `.tmp/interactive-server.json`에 executable/PID/시각을 기록한다. 재시작 시 PID만 믿지 말고 경로/명령/시작시각을 대조한다. QA는 `.tmp/qa-v040-20261030.sqlite`4178 및 별도 motion fixture4179만 사용했다. QA 서버/탭은 종료하고 viewport를 원복했다. 일반4173은 전용Node24.22.2/HTTP200/최신보행CSS를 확인한 채 유지한다. 실제 사용자 문제를 QA로 풀지 않았다.

## 검증 및 다음

자동37/37·check·security:probe PASS, security:scan 검사 범위 발견0. 상세 명령 결과와 브라우저 증거는 TEST_REPORT에 기록한다. 보안 probe는 이제4개경로410/증가0P일 때만PASS이며 예상 외500도실패한다. 기존 활성 호환 세션은0라이프에서도 원래3문제/보상을 완료할 수 있으나 새세션은 만들지 못한다. 이는 의도한 이행 경계다.

다음: 창업자 체험 피드백,27문항 편집, 최근 카드/결과 CTA. PC 전역 Node 설치는 별도 관리자 권한 필요. 운영 인증/결제/계정복구/대규모 콘텐츠는 구현되지 않았다. 비공개 기존 GitHub 기본브랜치에 승인된 범위만 commit/push. 공개 배포는 별도 요청 필요. [직전 인수인계](history/HANDOFF-pre-v040-20261030.md).
