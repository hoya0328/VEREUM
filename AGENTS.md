# VEREUM prototype

Read PROJECT_STATE.md and docs/HANDOFF.md first. Existing planning and generated source artwork must be preserved.

- Communicate in Korean. For substantial work, estimate elapsed time/token share first and give progress at least every 60 seconds.
- User commands: 서비스 기획 → plan-service; 서비스 세팅 → service-setup; 서비스 설계 → design-service; 기능 개발 → develop-feature; 릴리스 점검 → check-release; 운영 점검 → review-operations; 보안 검사/보안 점검 → check-security.
- Runtime: Node.js 24+, built-in HTTP/SQLite/test runner; browser-native ES modules. No dependency installation is needed.
- Server owns answers, learning state, points and purchases. Keep public assets in public/; never serve .data/, server/, tests/, source PNGs or secrets.
- Preserve first answers, immutable session items, unique cards and idempotent reward/purchase entries. Same-question practice earns no points or recall credit.
- Avatar male/female IDs describe appearance only. Both receive identical learning and reward rules.
- Run npm test and npm run check for changes to core behavior. Validate meaningful user flows in the browser for UI changes.
- Do not deploy, create paid resources, send external messages, delete user data, commit or push without user authorization.
- Keep durable decisions and handoff in repository docs. Never claim a browser mockup or local-only prototype is a production launch.

- Current app contract: docs/PROTOTYPE_PLAN.md v0.2. Grades reflect question difficulty independently of format; correct answers earn/upgrade cards. Preserve legacy cards and schema2 migrations. Runtime questions are server/question-bank.mjs, not the draft JSON.
- Daily discovery is stable per player/Korea day. Personal quotas, retry reservations/spending/cancellation, and exposure-aware recall are server-owned invariants. Never reset the user database for QA; use an explicit temporary ANEUN_DB.

- The founder has finalized the permanent service and repository name as VEREUM. Older 아는섬 labels are design history only. Keep the existing internal database/cookie identifiers to preserve user records.
