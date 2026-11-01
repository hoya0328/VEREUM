# VEREUM 디자이너 역할과 도구 — 2026-11-02

사용자 요청: 디자이너 포지션·외부 MCP·GitHub 디자인 기술로 더 정교한 앱을 만들고 싶다. 추가 답변: **전체 화면의 완성도와 통일감 우선**. 기존 밝은 픽셀 탐험 방향·서비스명·확정 캐릭터·학습/보상 정책은 유지한다.

**후속 실행 완료:** 사용자가 검토본의 실제 적용과 오늘 카드 뽑기를 승인해 v0.5.0 전 화면에 연결했다. 아래 도구 설치/시안 구분은 준비 단계 이력이다. [실제 적용/검증](DESIGN_IMPLEMENTATION_20261102.md), 실행 주소 http://localhost:4173/. 도구 추가 설치/외부 업로드/비용은 이번 구현에 필요하지 않았다.

## 실제 구성 결과

| 구분 | 도구/역할 | 이번 확인/수행 | VEREUM에서 맡기는 일 |
| --- | --- | --- | --- |
| 전용 디자이너 | `vereum-designer` | 프로젝트 원본 작성 + 로컬 스킬 설치 | 화면 간 통일감·토큰·반응형·아트 일관성·시각 검수 |
| GitHub 스킬 | Anthropic `frontend-design` | 고정 커밋 설치, 원문/라이선스 해시 대조, 프로젝트 사본 보관 | 타이포·구성·색·밀도·인터랙션의 시각 완성도 |
| 연결된 디자인 MCP | Figma | 인증된 연결 확인. 현재 Starter/View, Code Layers 사용 불가 응답 | 추후 편집 가능한 프레임/변수/부품/디자인 전달. 실제 파일 쓰기는 아직 미검증 |
| 추가 디자인 플러그인 | Product Design | 작업 중 **설치 완료 확인**. index/user-context/audit/design-qa 지침 확인, 로컬 context preflight 실행 | 전체 화면 방향 검토·흐름 감사·프로토타입 비교 |
| 자산 제작 후속 | PixelLab MCP | 공식 기능 확인, 현재 카탈로그 검색 일치 없음. 직접 연결/실행 안 함 | 필요 시 같은 인물의 다방향/걷기 프레임·타일셋 |
| 참고 후보 | UI UX Pro Max | 공식 SKILL/라이선스·폴더 구조만 검토. **미설치**, 검색 스크립트 미실행 | 추후 UX/색/타이포 참고 데이터. 제안이 VEREUM 아트 방향을 덮어쓰지 않게 선별 |

스킬은 작업 지침이고 MCP는 외부 서비스 도구 연결이다. 둘을 설치했다고 일러스트나 디자인 품질이 자동 보장되지는 않는다. 이번에는 기존 스택을 유지하면서 ‘전용 디자이너 + 시각 설계 스킬 + 공통 토큰 + 실제 화면 검수’로 연결했다. 앱 런타임에 UI 라이브러리/게임 엔진/새 npm 패키지를 추가하지 않았다.

## 설치와 원본

- 로컬 사용 경로: `~/.codex/skills/vereum-designer/`, `~/.codex/skills/frontend-design/`. 새 스킬은 다음 턴부터 사용할 수 있다.
- VEREUM 전용 원본: [SKILL.md](../design/skills/vereum-designer/SKILL.md), [UI 메타데이터](../design/skills/vereum-designer/agents/openai.yaml).
- 외부 스킬 사본: [frontend-design](../design/vendor-skills/frontend-design/SKILL.md), [원본 라이선스](../design/vendor-skills/frontend-design/LICENSE.txt), [커밋/해시](../design/vendor-skills/frontend-design/SOURCE.json).
- 공식 skill-installer helper로 `anthropics/skills`의 `skills/frontend-design`, commit `41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f`를 설치했다. SKILL.md/Apache-2.0 라이선스를 먼저 읽고 SHA-256이 설치본과 같음을 확인했다. 외부 실행 스크립트는 없다. 새 전용 스킬은 기존 디렉터리를 덮어쓰지 않고 복사했다.
- 재사용 예: `$vereum-designer VEREUM 전체 화면을 같은 디자인 기준으로 정교하게 다듬어줘.` 구현이 이미 요청된 경우 같은 승인을 반복해서 묻지 않도록 했다. 기획/도구 세팅만 요청된 경우 검토안과 실행 앱을 구분한다.

## 도구 선택 근거와 한계

Figma는 현재 연결되어 있으므로 다시 설치할 필요가 없다. 공식 문서는 프레임/변수/컴포넌트와 코드의 연결을 지원한다고 안내한다. 실제 쓰기에는 파일 권한과 대상이 필요하고, 현재 계정의 Code Layers를 전제로 작업하지 않는다. View/Starter의 읽기 호출 제한도 있으므로 모든 화면 반복 캡처를 Figma 읽기 호출로 대체하지 않는다. 업그레이드·신규 파일 업로드·유료 크레딧 사용을 이번에 수행하지 않았다. [공식 MCP 소개](https://developers.figma.com/docs/figma-mcp-server/), [권한/제한](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/).

Product Design은 처음에는 설치 추천 상태였지만 작업 중 카탈로그의 installed=true와 로컬 패키지0.1.56을 확인했다. 재설치를 요청하지 않는다. 플러그인의 라우터/검수 지침을 읽고 user-context preflight를 실행했으며 저장 컨텍스트는 없었다. 현재 대화와 저장소 문서로 작업을 계속했다. 설치 확인과 클라우드 문서 생성/업로드·정식 시각 타깃 일치 QA 수행은 구분한다. 이번 시안은 플러그인 설치 전에 로컬 코드로 만든 제안이며 Product Design의 이미지 타깃 구현/충실도 검사 전체를 통과한 결과라고 주장하지 않는다.

설치 후에는 Product Design의 `audit` 워크플로를 실제 적용했다. 현재 검토본의 5단계를 새로 캡처·저장·재열람하고 모바일 안내/줄바꿈/초점/알림/의상 미리보기를 수정했다. [감사 보고서](DESIGN_AUDIT_20261102.md). 별도 검토본의 UX 감사이며 실제 앱 감사나 이미지 원본 대비 `design-qa` 충실도 검사는 아니다.

PixelLab은 캐릭터의4/8방향·걷기/대기 애니메이션·타일셋 기능을 공식적으로 안내한다. 지금의 우선순위는 전체 UI이므로 후순위다. API 토큰/사용량/비용을 확인하고 필요한 범위를 승인받기 전 외부 이미지 전송이나 생성은 하지 않았다. 현재 카탈로그에서 못 찾은 것을 공식 원격 MCP 부재로 해석하지 않는다. [공식 PixelLab MCP](https://www.pixellab.ai/mcp).

UI UX Pro Max의 공식 자료는 UX·색·서체·스타일과 스택별 로컬 검색을 제공하며 MIT 라이선스를 표시한다. 이번에는 큰 참고 자료/스크립트를 전부 들여오지 않았다. 원문과 실행 코드 전체를 검토한 상태가 아니므로 안전 검증/실행 완료라고 보고하지 않는다. [공식 저장소](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), [SKILL 원문](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/.claude/skills/ui-ux-pro-max/SKILL.md), [라이선스](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/LICENSE).

## 검토 산출물

- [화면 기준](DESIGN_SYSTEM.md), [공통 토큰](../design/system/tokens.css).
- [검토 시안](../design/review-20261102/index.html): 마을/지도/문제·힌트·획득 결과/도감/꾸미기를 같은 토큰으로 표현한 별도 HTML이다. 상단 화면 선택과 모바일 폭 전환으로 비교한다. 질문/지갑/카드 수는 가상 데이터이며 서버 API/실제 보상과 연결하지 않는다. 카드 그림은 기존 섬 아트의 프레임 검토용 재사용 예시다.
- 검토 서버는 `node scripts/run.mjs scripts/preview-design.mjs` → loopback4182에서 지정된 HTML/CSS/JS와 실행용 WebP/SVG만 제공한다. DB/백업/server/원화/키를 제공하는 폴더 전체 HTTP 서버를 띄우지 않았다. 현재는 같은 코드의 `.tmp` 사본으로 실행 중이며 앱 배포물은 아니다.
- 검수 명령: `node scripts/run.mjs scripts/check-design.mjs`. 스킬 기본 메타데이터, 시안 JS 구문/자산, 본문/보조/난도/오류 토큰8쌍의 명암비를 검사한다. 비율은5.17~12.89:1로4.5:1 이상이다. 전체 접근성 인증은 아니다. 공식 Python 스킬 validator는 PyYAML 미설치로 실행하지 못했고, 이를 위해 새 패키지를 설치하지 않았다.

검토 시안이 실행 앱의 리디자인 완료를 의미하지 않는다. 실제 적용은 공통 부품 → 핵심 연결 화면 → 도감/꾸미기·예외 상태 순서로 진행하고 별도 QA DB에서 기능 회귀를 확인한다. GitHub 커밋/푸시·공개 배포·과금은 이번 작업에서 하지 않는다.
