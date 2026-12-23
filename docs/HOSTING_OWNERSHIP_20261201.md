# VEREUM 호스팅 소유 계정 정정 — 2026-12-01

**현재 승인된 배포 대상은 없다. 모든 소유와 배포 계정은 `창업자 계정`이어야 한다.** 이전 Sites 프로젝트는 다른 계정 소유로 생성됐으므로 승인된 결과가 아니다. 코드나 문서의 이메일을 바꾸는 것과 실제 클라우드 소유권 이전은 다르다.

## 확인한 사실

- 현재 연결된 Sites에서 기존 프로젝트의 실제 owner는 `이전 소유 계정`이다. owner1명·그룹0·외부0이며, 기존 사이트는 아직 클라우드에서 게시된 상태다.
- 도구에는 소유권 이전·게시 중지·프로젝트 삭제·연결 계정 선택 기능이 없다. 이 기능을 수행했다고 보고하지 않는다. 기존 사이트를 다른 계정으로 추가 배포하거나 개인 계정을 단순 viewer로 초대하지 않았다.
- 브라우저에서 `창업자 계정` 로그인을 확인했다. 프로필은 Free·개인 계정으로 표시됐다. 현재 [공식 Sites 안내](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)는 Free/Go에서 Sites를 제공하지 않으며, 소유권 이전은 같은 workspace의 active member 사이에서 지원한다고 설명한다. 확인일은2026-12-01이다. 동일 workspace 이전 조건도 확인되지 않았다.
- GitHub의 인증된 로그인과 저장소 소유자는 `hoya0328`이다. 기존 GitHub 저장소/이력은 유지했다. 현재 토큰으로 GitHub 계정의 기본 이메일은 조회할 수 없었다. 향후 이 저장소의 Git 작성 이메일은 `창업자 계정`으로 설정했다. 작성 이메일 변경을 계정 소유권 변경으로 표시하지 않는다.

## 수행한 수정

| 항목        | 결과                                                                                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 활성 호스팅 | `.openai/hosting.json`의 잘못된 project_id 연결을 제거했다. 현재 값은null이다.                                                                                               |
| 재사용 방지 | 이전 프로젝트ID를 `deployment/sites/ownership.json`의 retiredProjectIds에 기록했다.                                                                                          |
| 소유자 확인 | `창업자 계정`의 실제 owner 역할, 정확한 프로젝트ID와30분 이내 확인 근거가 있어야 호스팅 빌드가 시작된다. viewer/editor 권한으로 통과하지 않는다.                      |
| 생성물 격리 | 이전 임시 소스·아카이브를 `.tmp/retired-hosting-v014-owner-mismatch-20261201/`로 이동해 보존하고 해당 임시 소스 저장소의 push 경로를 비활성화했다. 루트 Git 원격은 유지했다. |
| 안내 정정   | README의 기존 온라인 실행 링크를 제거하고 현재 문서·인수인계를 배포 보류로 수정했다.                                                                                         |
| 사용자 기록 | 실제 로컬DB·백업·메모·카드·라이프/보상과 원화는 변경하거나 외부 전송하지 않았다.                                                                                             |

소유 확인 파일은 운영자의 실수를 막는 로컬 체크포인트이며 인증 수단이나 클라우드 권한 정책이 아니다. 실제 도구/호스팅 화면에서 확인한 owner 정보를 사용해야 한다. 파일을 직접 편집해서 확인한 것처럼 만들지 않는다.

## 다음 세션의 필수 순서

1. `창업자 계정` 소유의 사용 가능한 호스팅 계정/연결을 확보한다. 다른 계정은 사용하지 않는다. Sites를 쓸 경우 실제 계정의 Sites 사용 자격과 해당 연결의 account/workspace를 확인한다.
2. 기존 잘못된 프로젝트는 실제 소유자나 플랫폼 관리자가 게시 중지 또는 적법한 이전을 처리해야 한다. 현재 로컬 연결 해제는 클라우드 게시 중지가 아니다. 영구 삭제는 별도 명시적 승인 없이 수행하지 않는다.
3. 새로운 승인 프로젝트의 native `get_site` 결과에서 owner를 확인한 뒤 새 project_id를 활성 manifest에 넣는다. 이전 프로젝트ID를 바꾸거나 유추하지 않는다.
4. credential이 없는 안전한 필드만 `.tmp/hosting-owner-verification.json`에 기록한다: checkedAt과site의id/current_user_role/access_policy.allowed_users(owner의email/role). 전체 응답·토큰·쿠키를 저장하지 않는다.30분 후에는 실제 계정을 다시 확인한다.
5. `npm run hosting:check` → `npm run build:hosted` → `npm run test:hosted`. 이후 실제 배포 호출 직전에도 같은 owner인지 다시 확인한다. 빌드 출력만으로 배포를 승인하지 않는다.
6. 같은 계정으로 실제 앱 접속과 기록 지속성을 검증하고, 실제 성공한 URL만 README에 복구한다.

## 현재 완료 여부

로컬 설정·재발 방지·문서 정정은 완료 대상으로 검증한다. **실제 클라우드 소유권 이전/기존 게시 중지/정상 계정 재배포는 미완료**다. 현재 연결과 계정 자격으로 수행할 수 없어 차단 사유를 남긴다. PC 종료 지시는 유지하며 저장·검증 후 종료 결과를 로컬 체크포인트에 남긴다.

## 정정 후 검증

207개 회귀·verify·활성1080합성·구문/비밀정보 검사를 통과했다. 이 중15개가 실제로 다른owner, viewer/editor대체, 만료/미래/누락 근거, 폐기된ID와 정상owner양성대조를 다룬다. 현재 build:hosted는예상대로거절되고새임시출력도만들지않는다. 실제로컬23테이블141행의값/해시는그대로다. 이통과결과가클라우드소유권이전이나게시중지를의미하지않는다.

## 2026-12-15 호스팅 선택

- 창업자 결정: Sites 대신 **Cloudflare Workers + D1**(기존 `deployment/sites` 구조 그대로)에 배포하고, Cloudflare Access로 창업자 본인만 접속하게 한다.
- 확인 결과: 이 PC의 wrangler는 창업자 계정이 아닌 다른 Cloudflare 계정으로 로그인돼 있다(이메일 해시 불일치). 이 계정으로는 배포하지 않는다.
- 다음 순서: 창업자 계정으로 Cloudflare에 가입·로그인 → `wrangler logout` 후 `wrangler login` → `wrangler whoami` 이메일 해시가 `requiredOwnerEmailSha256`와 같은지 확인 → 소유 확인 검사를 Cloudflare 계정 기준으로 맞춘 뒤 D1 생성, `build:hosted`, `test:hosted`, 배포, Access 정책 설정.
- 2026-12-15 창업자 결정으로 지정 계정을 Cloudflare에 로그인된 창업자 계정으로 변경했다(`ownership.json`에는 해시만). `npm run hosting:verify`가 `wrangler whoami` 결과(토큰 없이 이메일·계정ID)를 `.tmp/hosting-owner-verification.json`에 남기고, `hosting:check`가 Cloudflare 계정ID·이메일 해시·30분 이내를 확인한다.
- 같은 날 배포: D1 `vereum-private-pilot` 생성·마이그레이션, `build:hosted`(gzip 1.7MB, 자산 3080), `test:hosted` PASS, 전체 테스트 244/244, 배포 직전 소유 재확인 후 `wrangler deploy`. `/healthz` 200 확인. 호스팅 빌드가 묶을 수 있도록 `server/exploration-catalog.mjs`의 문항 파일 읽기를 고정 경로로 바꿨다.
- 남은 일: Cloudflare Access로 창업자 본인만 접속하게 막기(대시보드에서 창업자가 직접). 그 전까지 주소를 아는 사람은 누구나 열 수 있다. Access 확인 후에만 README에 주소를 적는다.
- 같은 날 창업자 결정: 웹 공개는 필요 없고 목표는 앱스토어 출시다. Access는 앱 안 브라우저에서 Cloudflare 로그인 보안 확인이 계속 실패해 걸지 못했고, 대신 `workers_dev: false`로 공개 주소를 껐다(Cloudflare 오류 1042, 404 확인). Worker·D1·코드는 남아 있으며 앱 출시 때 로그인 기능과 함께 다시 연다. 빌드 스크립트도 기본값을 꺼진 상태로 바꿨다.
- 2026-12-15 저녁 창업자 지시("우리 서비스 체험할수잇게 링크로 해줘")로 공개 주소를 다시 켰다. `build-hosted.mjs --public`일 때만 `workers_dev: true`이고 기본값은 여전히 꺼짐이다. `html_handling: 'none'`을 추가해 `/edition.html`이 `/edition`으로 바뀌어 404가 나던 문제를 고쳤다. main e8f3da4 기준으로 소유 재확인, `test:hosted` PASS 후 배포했다(버전 2c94b397). 주소: https://vereum-private-pilot.hoya0328.workers.dev . 주소를 아는 누구나 게스트로 쓰고 기록을 남길 수 있다. 저장은 D1 스냅숏 1.5MB 파일럿 한도라 많은 사람이 쓰기에는 맞지 않는다. 다시 끄려면 `--public` 없이 빌드해서 배포한다.
- 2026-12-16 창업자 지시("체험 링크는 끄고")로 `--public` 없이 다시 빌드해 배포했다(버전 b74d9ae2). 공개 주소는 404로 확인했다. Worker와 D1의 체험 기록은 그대로 남아 있다.
- 2026-12-20 창업자 지시("배포해주고")로 main f59813c(활성 1778문항: 투자·민법 300, 심리학 200) 기준 배포했다. `hosting:verify`·`hosting:check`로 소유 확인 → `build:hosted`(공개 주소 꺼짐, `workers_dev: false`) → `test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 bba84325). 공개 주소는 계속 404. 빌드 중 카탈로그 주석에 `readFileSync(` 글자가 들어가 묶음 검사가 막혀 주석 문구를 고쳤다(빌드 산출물로 `test:hosted`를 돌려야 함: 예전 빌드가 남아 있으면 PASS로 보일 수 있다).
- 2026-12-21 창업자 지시("다 해줘")로 main e500a95(활성 1878문항: 심리학 300 완성) 기준 배포했다. `hosting:verify`·`hosting:check` → `build:hosted`(자산 4750, 공개 주소 꺼짐) → `test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 2552d0d6, 100%). 공개 주소는 계속 404.
- 2026-12-22 창업자 지시("커밋·배포까지")로 main 0a08346(새 화면을 완성된 범주 5개·1500장으로) 기준 배포했다. `hosting:verify`·`hosting:check` → `build:hosted`(자산 4755) → `test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 6eb0f1a5, 100%). 공개 주소는 계속 404.
- 2026-12-22 창업자의 자율 진행 지시로 main 5948018(돌아오게 하는 장치 1차: 내일 예고·관심 분야·쉬는 날·맞힌 사람 비율) 기준 배포했다. 소유 확인 → `build:hosted`(자산 4755) → `test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 c6ae7cc0). 공개 주소는 계속 404.
- 2026-12-22 같은 자율 진행으로 main 20425fb(기록 되살리기) 기준 배포했다. 소유 확인 → 빌드·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 de8f315a). 공개 주소는 계속 404.
- 2026-12-22 같은 자율 진행으로 main 5982ae7(튜토리얼 관심 분야·결과 화면 내일 예고·내려받기 포함) 기준 배포했다. 소유 확인 → 빌드(sourceCommit 5982ae7)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 5928f380). 공개 주소는 계속 404.
- 2026-12-22 같은 자율 진행으로 main 385e036(공유 문구에 맞힌 사람 비율) 기준 배포했다. 소유 확인 → 빌드(sourceCommit 385e036)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 19721a1f). 공개 주소는 계속 404.
- 2026-12-22 창업자 지시("배포해줘")로 main a98ffc6(검수 수정: 관심 분야 다음 날 적용, 되살리기 실패 처리, 정리) 기준 배포했다. 소유 확인 → 빌드(sourceCommit a98ffc6, 자산 4755)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 893d2ced). 공개 주소는 계속 404.
- 2026-12-22 창업자 지시("커밋하고 배포까지 해줘")로 main 0f71bf5(깊이 더하기: 이어지는 카드, 도감 목표, 놓친 카드 판, 잊기 전에 다시, 시작 수준) 기준 배포했다. 소유 확인 → 빌드(sourceCommit 0f71bf5, 자산 4755)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 67da3242). 공개 주소는 계속 404.
- 2026-12-23 창업자 지시("배포하고 로컬띄워줘")로 main 9cc1b99(생활경제 출제 제외, 너무 쉬운 브론즈 115장 교체, 출제 1608문항) 기준 배포했다. 소유 확인 → 빌드(sourceCommit 9cc1b99, 자산 4985)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 6ec9f76c, 100%, 공개 주소 없음).
- 2026-12-23 창업자 지시("합치고 배포해줘")로 main 0b27931(이메일 회원가입·로그인, 비밀번호 계산을 기기로 옮김) 기준 배포했다. 소유 확인 → 빌드(sourceCommit 0b27931, 자산 4988)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 37546f1c, 100%). 공개 주소는 계속 404라 배포본에서 로그인은 시험하지 못했다. 주소를 열 때 가장 먼저 확인한다.
- 2026-12-23 창업자 지시("합치고 배포해줘")로 main a8c51d1(첫 문제 다음에 회원가입 권유) 기준 배포했다. 소유 확인 → 빌드(sourceCommit a8c51d1, 자산 4988)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 2b1f35b6, 100%). 공개 주소는 계속 404라 배포본에서 로그인은 아직 시험하지 못했다.
- 2026-12-23 창업자 지시("배포랑 github 작업하고", "해서 바로 해줘")로 main 5567498(다섯 분야 1500장 추가, 빈 카드 모양) 기준 배포했다. 소유 확인 → 빌드(sourceCommit 5567498, 자산 7994, 서버 묶음 압축 2,797KB)·`test:hosted` PASS → 배포 직전 소유 재확인 → `wrangler deploy`(버전 4268ecf7, 100%). 공개 주소는 계속 닫혀 있어 배포본의 로그인과 메모리 사용량은 시험하지 못했다.
