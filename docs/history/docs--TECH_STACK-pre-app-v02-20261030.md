# 기술 구성

갱신: 2026-10-30. 로컬 프로토타입 범위.

- 런타임: Node.js 24 이상, 내장 node:http / node:sqlite / node:test.
- 화면: 의존성 없는 브라우저 ES 모듈·HTML·CSS, 밝은 고정 테마, 시스템 한국어 글꼴.
- 저장: SQLite 단일 파일, foreign_keys·WAL·트랜잭션·고유 키. 자동 생성 schema v1, 파괴적 초기화 없음.
- 게스트: 무작위 256bit 쿠키의 SHA-256 해시만 저장. API 소유권 검증, Origin/Host/본문 제한.
- 배포: 없음. localhost 전용. 호스팅 ID·도메인·결제 설정 없음.
- 개발 환경: package scripts, .gitignore, 아는섬.code-workspace, .vscode/settings.json, root AGENTS.md.
- 그림: 보존 원본 PNG → 실행용 WebP, 단순 배지는 SVG. 망토 교체는 남녀별 실제 이미지, 배지는 위에 얹는 독립 레이어.
- 이미지 생성 모드: 기존 승인 원화의 **edit**. 새로 생성한 바다빛 망토 남/녀 PNG·WebP와 정확한 최종 프롬프트를 design/assets/characters/wind-trail-{male,female}-ocean-v1.*에 보관했다. 원화는 덮어쓰지 않았다.
- Sharp는 일회성 제작 스크립트 scripts/prepare-assets.mjs에서 번들 경로로 사용했다. 실행·테스트에는 필요 없다. 스크립트는 현재 기기의 생성 원본 경로를 요구하므로 다른 환경에서 자동 재실행하지 않는다.

외부 의존성·API 호출·운영 인프라 비용은 추가하지 않았다. 이미지 생성 도구 사용을 별도의 무료 제공 약속으로 해석하지 않는다. 출시용 기술 스택·인증·호스팅은 후속 결정이다.
