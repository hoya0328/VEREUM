# VEREUM 보안 재검사 — v0.4.0 / 2026-10-30

**결론: 앞서 발견한 서비스 보안2건을 수정하고 합성 환경에서 재검사했다. PC 전역 Node 교체는 관리자 권한 문제로 완료하지 못했으며 VEREUM 전용 보안패치 런타임을 설치해 사용한다. 이 결과는 공개 운영 전체 보안 인증이 아니다.** 사용자 승인 범위는 두 수정·런타임 업데이트·회귀 검사·GitHub 저장이며 배포/정책변경/키교체/유료도구는 실행하지 않았다. [수정 전 검사 전문](history/SECURITY_REVIEW-pre-v040-20261030.md).

## SEC01 — 수정 / PASS

원인: 이전 신규학습 HTTP 경로가 새 라이프를 공유하지 않아0라이프에서도 공통 포인트25P를 얻을 수 있었다.

- `/api/sessions`·`/api/discovery`·`/api/reviews`·`/api/retries`의 신규POST는 **410/LEGACY_CREATION_DISABLED**. 라이프3/0과 위조 잔액/관리자 필드 모두 같은 차단이다. UI가 아닌 HTTP 경계에서 폐쇄했다.
- 메모리 DB 게스트의 서로 다른3카드를 오답→해설로0라이프로 만든 뒤4경로를 호출: 모두410, 기존 세션 생성0, 추가 포인트0, 라이프0. 예상 외500이나 임의 오류를PASS로 세지 않는다.
- 기존 활성 호환 세션을 합성 fixture에 미리 만들고0라이프에서도 원래3문제/75P를 마칠 수 있는지 확인했다. 최초 답을 다시 보내도 바뀌지 않고 ack 재전송은 추가 보상0. 고정 문항/카드3/40P 의상구입/착용 유지. 기존 유한 세션을 마치는 것은 의도한 호환 정책이며 새 생성은 불가하다.
- 새 탐험의 첫 오답 최대1차감·보호힌트·10분 회복·한국 날짜·중복 보상/구입·이전 schema1/2 기록 이행 테스트도 유지했다.

재검사: `npm run security:probe` → PASS/exit0, Node v24.22.2, pointsGained0. 실제 사용자 DB가 아닌 폐기 가능한 메모리 HTTP 서버만 사용한다.

## SEC02 — VEREUM 실행 환경 수정 / PASS, PC 전역은 별도

- 공식 Node **24.22.2 LTS (2026-10-28)**를 내려받아 프로젝트 `.runtime/`에 설치했다. 최소 허용은10/21 보안패치를 포함한24.22.1의24.x다. [공식24.22.2 배포/해시](https://nodejs.org/en/blog/release/v24.22.2), [공식10월 보안 공지](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases). 확인2026-10-30.
- Windows x64 ZIP SHA-256 `ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2`가 공식 SHASUMS256과 일치. node.exe의 OpenJS Authenticode Valid와 실제 `v24.22.2`를 확인했다. 제3자 패키지/인증서 검증 우회 없이 공식 파일을 사용했다.
- `.node-version`에24.22.2 고정, server/runtime.mjs가 구버전/다른 메이저/잘못된 버전으로 서버 시작을 거부한다. start/dev/test/check/security:*는 scripts/run.mjs를 거쳐 지원되는 전역24.x 또는 전용 런타임으로 실제 서버/검사를 실행한다. 오래된 전역 Node가 supervisor를 실행하더라도 앱/SQLite/HTTP/검사는 새 자식 실행기에서만 실행된다. 전용 실행기가 없으면 실패하고 설치 명령을 안내한다.
- **PC 전역 Node24.16.0은 그대로다.** 공식 MSI 교체는 Windows Installer1603/1730(기존 per-machine 설치 제거에 관리자 권한 필요)로 실패했다. 사용자 PATH나 다른 프로젝트 실행기를 바꾸지 않았다. 전역 Node가 새 버전이라고 주장하지 않는다. 전역 교체는 관리자가 별도 수행해야 한다.
- 실제4173 서버 실행 경로/버전은 `.tmp/interactive-server.json`과 프로세스로 대조했다. `.runtime`은 무시/비추적이며 public/ 밖이고 HTTP로 제공되지 않는다. 새 클론의 Windows 설치 명령은 `powershell -File scripts/install-node-runtime.ps1`.

## 접근 행렬 — PASS (메모리 HTTP fixture)

현재 인증은 HttpOnly 게스트 쿠키이며 JWT/클라우드 공개키/관리자 역할은 없다. 실제 존재하는 합성 소유자 A 기록의 성공을 먼저 확인한 뒤 동일 ID로 B/쿠키없음 거부를 비교했다. 내부 조회는 fixture 준비/예상 답 대조용이며 허용을 증명하는 요청은 실제 게스트 HTTP다.

| 경계 | 소유자 A / 의도한 공개 | 다른 B / 쿠키 없음 / 위조 |
| --- | --- | --- |
| 마을/실행 이미지 | 200 공개 | 200 의도한 공개 |
| 실제 도전 GET/답/해설/확인/이탈 | 성공 |404/NOT_FOUND |
| 기존 활성 세션 GET/답/ack/cancel | 성공 |404/NOT_FOUND |
| 이전 신규생성4개POST |410 |410, 위조 관리자도 불가 |
| 카드 해설/내보내기 | 자신의 소유/종료 기준 | 미수집 메타데이터만, 타인 이력/정답 없음 |
| playerId/가격/포인트 위조 | 서버 소유자/가격/잔액 사용 | 타인 변경·무료 구입·미소유 장착 불가 |
| 캐릭터 외형 | 최초/동일 재전송 허용 | 확정 외형 변경409 |
| 관리자/RPC/임의 사용자 변경 | 경로 자체 없음 |404, 자기 승격 불가 |

미답변은 정답/힌트/해설/출처 비공개, 힌트는 정답/해설/출처 비공개. export에 token_hash/question_json 없음. 외부/null Origin403·위조Host403·text/plain415·16KiB초과413·DELETE405. CSP/nosniff/frame-ancestors/self-origin 헤더와 public/ 정적 경계, 인코딩 경로를 확인했다. 실제 DB/server/tests/design/.tmp/.git/.env/.runtime는 비공개다. 지도 위치/연출은 서버 문항/라이프 권한에 영향을 주지 않는다.

## 자격 증명/기록 — 한정 PASS

환경변수 PORT/ANEUN_DB만 사용하며 외부 AI/결제/클라우드 키는 없다. 외부 npm 의존성0으로 npm audit 패키지 그래프는 적용 대상이 아니다. 실제 public/가 실행 산출물이다. `npm run security:scan`은 작업 텍스트와 도달 가능한 Git 텍스트 이력의 주요키/개인키 패턴, 비공개 파일 추적, public 심볼릭 링크를 검사하며 값은 출력하지 않는다. 검사 범위 발견0. `.env`·DB/백업/.tmp/.runtime는 Git 제외/비추적이다.

일반 DB는 초기화하지 않았다. 업데이트 전 일관 백업 `.data/backups/pre-v040-20261030.sqlite`와 읽기 전용 전체행 대조:18테이블 모두 동일, integrity ok. 원본/스냅샷/검사 메타데이터는 무시 디렉터리에만 보관하고 GitHub에는 포함하지 않는다. 브라우저 QA는 별도 임시 DB4178/4179다.

## NOT TESTED / 남은 한계

계정/JWT/클라우드RLS·Storage/운영관리자/결제webhook은 미구현이다. 실제 부하/DoS·전문 퍼징·네이티브 CVE 악용·OS 사용자간 ACL·백업 암호화·HTTPS 공개 운영 구성은 검사하지 않았다. 게스트 쿠키 재발급으로 별도 이용자가 되는 시제품 한계, 쿠키 삭제 시 복구 불가는 유지한다. 패턴 검사로 모든 비밀형식/도달불가능 이력/타계정 유출 부재를 증명할 수는 없다. PC 전역 Node 보안패치는 별도 관리자 작업으로 남는다.
