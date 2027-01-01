# VEREUM 호스팅 — v0.14

> 저장 방식은 2027-01-01에 바뀌었다(아직 배포 전). 아래의 스냅샷·sql.js 설명은 지금 배포된 예전 방식이다: [HOSTING_STORAGE_20270101.md](HOSTING_STORAGE_20270101.md).

> **현재 상태 정정:** 아래는 이전 배포 이력이다. 창업자는 모든 소유/배포를 `창업자 계정`으로 지정했다. 이전 프로젝트는 다른 계정 소유이므로 활성 연결에서 제거했다. 실제 클라우드 게시 중지/소유권 이전은 미완료다. 기존 URL을 현재 승인된 서비스로 사용하지 않는다. [최신 정정·재개 절차](HOSTING_OWNERSHIP_20261201.md).

2026-12-01. 기존 대상이 없어 새 호스팅 생성까지 창업자가 승인했다. 연결된 Sites 계정에 VEREUM 프로젝트 `appgprj_6b0da13843a08191bd44e0dcc35af4d6`를 생성했다. 생성 뒤 조회에서 owner1명·다른 허용 그룹/외부 방문자0을 확인했다. 접근 범위는 변경하지 않는다. 배포 자체는 완료됐고, 로그인 후 실화면 검증은 계정 불일치로 막혀 있다. 아래 결과와 한계를 구분한다.

## 실행 경계

로컬은 기존 Node24.22.2·네이티브SQLite·동일 `.data`/쿠키 식별자를 사용한다. Sites는 Cloudflare Worker이므로 현재 Node 파일 서버를 직접 실행하지 않는다. 별도 `deployment/sites` 어댑터가 공용 `server/api-routes.mjs`와 같은 게임 모델을 실행한다. Node의 데이터베이스 경계만 sql.js의 메모리SQLite로 연결하고 D1에 체크섬이 있는 스냅샷을 저장한다. 클라이언트에는 `public/`만 제공한다.

처음 만든 온라인DB는 새 기록으로 시작한다. 로컬DB·복구키·기존 메모·백업을 전송하지 않는다. 복구키는 기존 안내처럼 발급한 서버에서만 작동한다. 스냅샷과 쿠키는 인증 수단/데이터이고 recordScope는 표시 경계 보조 값이다.

고정 버전은 sql.js1.17.0(MIT), 빌드용esbuild0.28.2·wrangler4.169.1이다. 공개 [sql.js 원문/라이선스](https://github.com/sql-js/sql.js), [Worker 런타임 문서](https://developers.cloudflare.com/workers/runtime-apis/nodejs/)를 참고했다. 라이선스 원문은 `public/licenses/sql-js-MIT.txt`에 포함한다. 선택적 패키지만 `deployment/sites/package-lock.json`으로 관리하며 로컬 앱에는 설치가 필요 없다.

## 저장·보안

- D1 스키마는 `deployment/sites/drizzle/0000_hosted_state.sql`과 journal로 배포 전에 적용한다. 요청 처리에서 D1 테이블을 생성하거나 변경하지 않는다.
- `withSession('first-primary')`가 지원되면 기본 읽기를 primary에 연결한다. 내부SQLite의 실제 행/스키마 변경이 없는 읽기는 스냅샷을 다시 쓰지 않는다.
- 변경은 revision 조건을 붙인 compare-and-swap으로 커밋한 뒤에만 성공 응답을 보낸다. 충돌은 새 상태로 최대4번 재실행하고, 계속 충돌하면409로 종료한다. 게임의 첫 답/보상/구매 고유 키도 그대로 적용한다.
- D1 batch가 새 스냅샷과 최근8개 백업을 함께 관리한다. 체크섬이 다르거나 용량 한도를 넘으면 기존 기록을 덮거나 초기화하지 않는다.
- HTTPS·Secure/HttpOnly/SameSite 쿠키·Origin/Fetch-Site·JSON16KB·scope 쓰기 전 대조·no-store·CSP를 사용한다. 복구 시도는 비공개 검증용의 보수적인 전역8회/분 한도로 제한한다.
- 소스 동기화용 단기 credential은 도구 세션 메모리와 숨긴stdin만 사용한다. Git/파일/로그/스크린샷에 토큰을 저장하지 않는다. 고정 hosting.json에는 프로젝트ID와 binding 이름만 있다.
- 공개 파일의 정확한 허용 목록만 빌드한다. `.data/`, `.tmp/`, 서버·테스트·정본/원화·환경변수는 실행 공개 경로가 아니다.

## 재현·배포

```powershell
npm --prefix deployment/sites ci --ignore-scripts
npm run build:hosted
npm run test:hosted
```

빌드는 `.tmp/hosting-v014/site`에 별도의 소스와 `dist/client`, `dist/server/index.js`를 만든다. `SOURCE_RELEASE.json`의 VEREUM 커밋과 실제 빌드 출처를 함께 보관한다. 본 저장소를 Sites 소스 저장소로 바꾸지 않는다. 등록된 프로젝트의 source helper로 동일 staging checkout을 동기화하고 패키징한다. archivePath는 staging 밖의 `.tmp/hosting-v014/` 안에 둔다.

검증용 wrangler는 배포 디렉터리와 다른 임시 복사본에서 실행해야 한다. dev가 만든 `.wrangler`/상태/프로필을 패키지에 포함하지 않는다. 실제 공개 파일과 API를 확인하고 변경 불가 아카이브를 배포한다. 새 유료 서비스·도메인 구매·접근 범위 변경은 이 작업에 포함하지 않는다.

## 운영 한계와 복구

이 어댑터는 **owner-private 소규모 검증용**이며 공개 대규모 사용자DB가 아니다. 전체 앱 스냅샷은1,500,000바이트로 제한한다. 한도에 도달하면507로 저장을 멈추며 D1의 마지막 정상 상태와 백업을 유지한다. 운영자는 비공개 D1 백업으로 복구·용량 이전을 준비해야 한다. 사용자 전체 기록을 삭제해 공간을 만들지 않는다.

sql.js의 asm.js 빌드에는 upstream 사용 중단 예고가 있다. 별도 바이너리 모듈 없이 같은 게임 SQL을 검증 배포하기 위해 이 고정 버전을 사용했으며, npm audit 취약점과는 구별한다. 공개 운영 전에는 지원되는 WASM/행 단위 영구 저장 또는 일반 Node 영구 호스팅으로 전환하고 부하·동시성·백업 복원을 다시 검증해야 한다. 로컬 Node 실행은 이 어댑터와 독립적이다.

백업에는 민감한 기록이 포함되므로 공개 URL/이슈/Git에 올리지 않는다. 복구는 현재 상태의 읽기 전용 백업과 무결성 확인 뒤 별도 승인된 작업으로 진행한다. 이전 소스 버전으로 돌아갈 때 새 카드ID/메모/스키마를 모르는 버전을 바로 덮어쓰지 않는다. 첫 배포에는 이전 live 버전이 없으므로 코드 roll-forward와 현재 D1 백업을 우선한다. 소스 보존만으로 데이터 복원 완료를 주장하지 않는다.

## 배포 결과와 접속 확인 — 02:08 KST

- URL: (이전 소유 계정의 중단 예정 사이트 주소)
- Sites 사용자 버전1, 배포succeeded/ready. 프로젝트 appgprj_6b0da13843a08191bd44e0dcc35af4d6.
- 배포ID: appgprj_6b0da13843a08191bd44e0dcc35af4d6~appgdep_7ef0a384b6f4819189d934b0d22d39c4.
- 저장 버전ID: appgprj_6b0da13843a08191bd44e0dcc35af4d6~appgver_c403691256c081919646dda91c64a506.
- VEREUM 구현7743b66c5358df0c95286c0d305f2328f03b2220에서 만든 Sites 소스ea47e99ccdbd15c7cf8bd303de96f385202593d4와 일치한다. GitHub 구현CI success, source helper가 exact checkout을push한 뒤 아카이브를 저장/배포했다.
- 아카이브 경계 확인:1267항목·gzip22,465,278바이트, 공개 아이콘PNG6개만 포함. 사용자DB/환경변수/원화/개인키/임시브라우저/개발상태는 없다. 서버 번들 안의 비공개 출제 데이터는 공개 파일 허용 목록에 없다.
- 정상 로그인 전에는 플랫폼 로그인 안내를 확인했다. 현재 브라우저로 로그인한 뒤에는403을 확인했다. 해당 계정은 연결된 Sites의 유일한 owner와 다르며, 공유/초대/공개 설정은 변경하지 않았다. 사용할 계정을 창업자에게 확인했다.
- 플랫폼 배포 로그에 초기 GET /api/explore/state의200이1회 있다. 렌더러의 같은 요청 취소3회와 이미 고지한sql.js 사용 중단 예고도 보였다. 예외/저장 실패가 확인된 것은 아니지만, 이 로그로 온라인 사용자 흐름 검증을 대신하지 않는다.
- 따라서 **배포 완료 / 로그인 후 앱 화면·지속성 검증 미완료**다. [구조화 근거](evidence/release-v014-20261201/live-platform.json).

## 다시 시작하기

PC를 다시 켜고 로컬 기존 기록을 보려면 저장소의 start.cmd를 실행한다. 종료 뒤에는localhost 주소가 열리지 않는다. 온라인은 위 URL에서 연결된 Sites 소유 계정으로 로그인한다. 현재 브라우저 계정을 자동으로 초대하거나 인증을 우회하지 않는다.

원본DB의 재시작 전 백업은 .data/backups/v014-before-restart-1796058117509.sqlite에만 있으며 Git/배포에 포함하지 않는다. 기존23테이블141행·무결성/외래키·전체 값 해시가 재시작 뒤 동일하다. [보존 근거](evidence/release-v014-20261201/live-preservation.json).

이 서비스의 첫 Sites 버전이므로 이전 온라인 앱 버전으로의 롤백은 아직 없다. 로컬은 기존 Git 이력/백업이 있고, 호스팅 상태는 최근8개 스냅샷을 보관한다. SQL 마이그레이션은 이미 적용된 파일을 고치지 않고 후속 파일로 추가한다. 공개 운영 전에는 실제 백업 복원을 검증해야 한다.
