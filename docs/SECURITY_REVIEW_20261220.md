# 보안 점검 2026-12-20

범위: main 6da85f3(투자·민법·심리학 카드 반영 직후). 로컬 런타임, 일회용 QA DB(`ANEUN_DB` 임시 경로), 공개 GitHub 저장소의 모든 도달 가능한 커밋(84개). 운영 Worker·D1에는 접속하지 않았다.

## 결과

| 항목 | 결과 | 근거 |
|---|---|---|
| 비밀 키(API 키·토큰·개인 키) — 작업 파일 | PASS | `npm run security:scan` 지적 0건(텍스트 3134개) |
| 비밀 키 — Git 이력 전체 | PASS | 같은 스캔이 도달 가능한 객체 4508개 검사 + 모든 커밋에 키 패턴(sk-, ghp_, github_pat_, AKIA, AIza, xox, PRIVATE KEY, CLOUDFLARE_API_TOKEN, api_key) 직접 검색. 걸린 것은 `disk-space` URL 같은 오탐뿐 |
| 추적 중인 민감 파일 | PASS | `.env`·`.data/`·`.tmp/`·`*.pem`·`*.key`·`settings.local` 추적 없음, `.gitignore`에 포함 |
| `.openai/hosting.json` | 참고 | Cloudflare 계정 ID와 D1 데이터베이스 ID만 있음. 둘 다 식별자라 API 토큰 없이는 접근할 수 없다. 비밀값 없음 |
| 창업자 이메일 — 현재 main | PASS | HEAD에 없음(소유자는 SHA-256으로만 저장) |
| 창업자 이메일 — 과거 커밋 | **알려진 노출** | 2026-12-09 `d0caecc` 이전 커밋 8개에 이메일이 남아 있다. `5d6b40e`에서 지웠지만 공개 이력에는 그대로다. 키가 아니라서 재발급할 것은 없다. 지우려면 이력 재작성과 강제 푸시가 필요한데, 저장소 규칙상 하지 않았다 |
| 로컬 경로(C:/Users/…) — 현재 main | PASS | HEAD에 0건. 과거 커밋의 `design/black-app-v010/source/*.json` 등에는 남아 있다(이메일과 같은 사정) |
| 비공개 파일 제공 차단 | PASS | 임시 서버에서 `/server.mjs`, `/server/*`, `/.data/`, `/.openai/hosting.json`, `/tests/*`, `/package.json`, `/AGENTS.md`, `/content/reviewed/discovery.json`, `/design/**/server.py`, `/.git/config`, `%2e%2e`·`..%2f`·`..%5c` 경로 탐색이 모두 404 |
| 보안 헤더 | PASS | `Content-Security-Policy`(default-src 'self'), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` |
| 옛 경계(생명 0일 때 새 문제 생성) | PASS | `npm run security:probe`: 옛 경로 4개 모두 410, 생명·포인트 변화 없음 |
| 호스팅 묶음 경계 | PASS | `npm run build:hosted` 뒤 `npm run test:hosted`(처음 기록은 예전 빌드 기준이었고, 배포 전에 새 빌드로 다시 확인): 소유자 2명 양성 확인, 익명 비공개 접근 거부, 다른 사람의 문제 거부, 오래된 쓰기 차단, 교차 출처 차단, 비공개 파일 차단 |
| 회귀 | PASS | 테스트 244/244, `check`(활성 1778), `verify` PASS |

## 하지 않은 것

- 운영 Worker·D1 실제 계정 간 접근 시험(일회용 로컬 묶음으로만 확인).
- 과거 커밋의 이메일·로컬 경로 제거(이력 재작성 + 강제 푸시 필요, 창업자 결정 사항).
- 게스트·계정 복구 한계는 [2026-11-04 기록](SECURITY_REVIEW_20261104.md)대로 남아 있다. 이번 결과는 전체 보안 통과가 아니다.

## 다시 하는 법

```
npm run security:scan
npm run security:probe
npm run test:hosted
npm test && npm run check && npm run verify
```
