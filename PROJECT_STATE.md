# VEREUM 현재 상태 — v0.5.1

갱신: **2026-11-02 Asia/Seoul**. 승인 디자인의 실제 적용과 코드·보안 수정을 완료했다. [최신 검사](docs/SECURITY_REVIEW_20261102.md)·[적용/체험](docs/DESIGN_IMPLEMENTATION_20261102.md)·[계약](docs/PROTOTYPE_V03.md)·[인수인계](docs/HANDOFF.md) 우선.

1. **목표/단계:** 일반 성인의 하루 하나 발견/섬 탐험/카드 수집·꾸미기, PHASE4 로컬 프로토타입. 공개 출시·시장성·수익은 후속 검증.
2. **완료:** 마을/지도/문제/힌트/획득/도감/꾸미기의 공통 디자인, 서버 배정→카드 뒷면→뒤집기→문제. 느린 응답 중 Back으로 떠나도 늦은 창이 열리지 않는다. 취소/Escape/새로고침은 같은 문제와 기록을 보존한다.
3. **유지:** schema3·기존 문항/카드·하루3라이프·카드당 하루 최대1차감·보호 힌트1회·10분 회복·20P/10XP+첫 카드5P·확정 외형/소유품·이전 기록/호환 세션. DB 초기화 없음.
4. **기술:** 프로젝트 Node24.22.2, 내장 HTTP/SQLite/test·브라우저 ES 모듈. api-client/daily-discovery/daily-draw/http-input으로 책임 분리. 요청별15초 제한, URL/JSON 경계 검증. 신규 앱 의존성0. 전역 Node24.16.0은 그대로다.
5. **검증:** npm run verify PASS(46/46·구문/설정/문항/자산·디자인·비밀정보/이력·이전 API 우회). formatter/diff 검사 PASS. 임시 DB4186의 지연 Back/이어가기·모바일 힌트·25P/카드·Escape 확인. 실제 사용자18테이블 전체 행 동일/integrity ok, 일관 백업 .data/backups/pre-v051-20261102.sqlite.
6. **실행/저장:** http://localhost:4173/ 실제 앱은 같은 DB/전용 런타임으로 재시작했다. 메타 .tmp/interactive-server.json. QA 서버 종료·뷰포트 원복. 사용자 승인으로 이전 디자인 작업과 이번 수정을 비공개 GitHub의 기존 codex/prototype-v0.2에 저장한다. 실제 해시는 Git/최종 보고로 확인한다. 공개 배포 없음.
7. **다음/한계:** 창업자 카드 뽑기·전체 흐름 체험 →27문항 난도/힌트·카드별 아트 개선. 게스트 쿠키 재발급에 의한 새 신원 생성은 남아 있어 공개 과금 전 계정/복구/남용 방지 필요. 운영 인증·실결제·전체 접근성/외부 침투·부하 검증은 후속이다.

## 이전 v0.4.0 및 별도 검토본 작업 이력

**디자인 작업 갱신 2026-11-02:** 사용자는 전체 화면의 완성도와 통일감을 우선한다고 답했다. frontend-design과 전용 vereum-designer 스킬을 설치했고 [도구 상태](docs/DESIGN_TOOLCHAIN.md)·[디자인 제안 기준](docs/DESIGN_SYSTEM.md)·[별도 검토 시안](design/review-20261102/index.html)을 만들었다. 실행 앱/API/학습/보상/DB는 변경하지 않았다. 다음 작업은 이 기준으로 실제 UI를 단계적으로 적용하는 것이며 시안을 출시/기능 개발 완료로 보고하지 않는다. Figma 연결 및 Product Design 설치를 확인했다. Product Design 로컬 context preflight는 저장 컨텍스트 없음으로 현재 대화/저장소를 사용한다. 이번에는 커밋/푸시하지 않았다.

**디자인 후속 검토:** Product Design의 audit 절차로 별도 검토본의 마을→지도→문제·힌트→카드·도감→꾸미기를 캡처하고 모바일 안내 누락·줄바꿈·초점·알림 가림·의상 미리보기 이동을 수정했다. [감사 보고서/증거](docs/DESIGN_AUDIT_20261102.md). 실행 앱과 DB는 여전히 변경하지 않았다. 이것은 이미지/Figma 타깃 충실도 검사인 design-qa 통과가 아니다.

갱신: 2026-10-30 Asia/Seoul. [현재 계약](docs/PROTOTYPE_V03.md)·[인수인계](docs/HANDOFF.md)·[보안 재검사](docs/SECURITY_REVIEW_20261030.md) 우선. 영구 서비스/저장소명 VEREUM.

1. **목표:** 일반 성인이 매일 하나를 발견하고 섬의 문제를 골라 카드·꾸미기를 모으는 로컬 프로토타입. 시장성·장기 학습효과·매출은 미검증.
2. **현재 단계:** PHASE4. 이전 신규학습 API 우회 차단, VEREUM용 Node 업데이트, 작은 캐릭터의 지도 보행과 도착 문제 시트를 구현했다. 공개 출시는 아니다.
3. **규칙:** 3섬/오늘 고정 랜덤1/난도색 물음표6/4지선다/정답 카드1. 하루3라이프·동일 카드/한국 날짜 최대1차감·첫오답 즉시 보호힌트1회·종료10분 뒤 회복·0이면 새 도전은 내일. 기본20P/10XP·첫카드5P. 확정 외형 고정, 의상/소품 변경 가능. 보상 수치와 기존 기록은 유지한다.
4. **기술/도구:** Node 내장 HTTP/SQLite/test, 브라우저 ES 모듈, schema3. `.node-version` 24.22.2, 최소24.22.1의24.x만 허용. 이 PC는 `.runtime/node-v24.22.2-win-x64/node.exe`로 서비스와 npm 개발/검증 명령을 실행한다. PC 전역 Node는24.16.0 그대로이며 전역 MSI 교체는 관리자 권한 부족으로 실패했다. 보안 패치된 프로젝트 런타임은 정상 설치/실행됐다. `.runtime`은 Git/정적 제공 대상이 아니다.
5. **완료:** `/api/sessions`·`discovery`·`reviews`·`retries` 신규POST410. 이전 세션 읽기/답/확인/취소와 카드 보존. 작은 탐험가가 길/다리 경유 → 도착?가! → 문제 시트 상승 → 힌트/카드/지도 복귀. 이동 취소·중복 선택·서버 고정 문제·Back/Forward/새로고침 복원 지원. 기존 그림에 보행 모션을 적용했으며 별도 방향별 스프라이트는 아니다.
6. **검증/잔여 위험:** 자동37/37·check·security:probe PASS, security:scan 한정발견0, 실제3섬/320·390px/취소·복원/힌트/카드/의상 검증. [TEST_REPORT](docs/TEST_REPORT.md) 참조. 실사용 DB18테이블 전후 전체행 동일/integrity ok, 백업 `.data/backups/pre-v040-20261030.sqlite`. QA 서버/탭 종료·viewport 원복, 일반4173은 전용24.22.2로 유지한다. 두 서비스 이슈는 수정했다. PC 전역 업데이트는 별도 관리자 작업, 로그인/복구·실제결제·부하/공개운영 인증은 후속이다. 쿠키 재발급 한계는 유지한다.
7. **다음 우선:** 창업자 직접 보행/문제 시트 체험 → 27문항 난도·힌트 편집과 다음 카드 CTA 개선. 키즈/새섬/랭킹/900문항/구독은 후속. 기존 원화·프롬프트·문서 이력을 보존한다.

실행: `npm start` 또는 `start.cmd` → http://localhost:4173/. 전역 Node가 오래된 Windows 클론은 `powershell -File scripts/install-node-runtime.ps1`로 공식 런타임을 먼저 설치한다. SHA-256/서명/버전을 검증하며 PATH/관리자 권한 변경은 없다.

GitHub 저장은 사용자 승인 범위이며 비공개 hoya0328/VEREUM의 기존 기본 브랜치 `codex/prototype-v0.2`를 유지한다. 실제 커밋/원격 일치는 Git으로 확인한다. 사용자 DB 초기화·공개 배포·과금·외부 메시지는 하지 않는다. [직전 상태](docs/history/PROJECT_STATE-pre-v040-20261030.md).
