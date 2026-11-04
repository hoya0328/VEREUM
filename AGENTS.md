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

- Current app contract: docs/PROTOTYPE_V07.md v0.7 / schema3 (life/reward rules preserved from PROTOTYPE_V03). Active900 source-checked editorial questions compile from content/editorial/ to private content/reviewed/bank.json and load through server/exploration-catalog.mjs. The original27 in server/exploration-bank.mjs are archived compatibility content; each question is one distinct Bronze/Silver/Gold card with four choices and a hint. Preserve legacy cards, v2 questions, migrations and in-flight sessions.
- Daily discovery is stable per player/Korea day. Three daily lives; at most one loss per card/Korea day, one immediate protected hint retry, then free reveal and a server-enforced 10-minute recovery cooldown. Zero lives blocks new encounters but not an open hint/reveal. Preserve old quota/token/recall invariants for legacy records. Never reset the user database for QA; use an explicit temporary ANEUN_DB.

- The founder has finalized the permanent service and repository name as VEREUM. Older 아는섬 labels are design history only. Keep the existing internal database/cookie identifiers to preserve user records.

- Explorer appearance is chosen once and confirmed before starting; the server rejects later avatar changes, including direct API requests. Preserve existing players’ current appearance. Clothes/accessories remain changeable. Daily completed (terminal question) and acknowledged (result confirmation) are separate; neither navigation nor replay grants extra rewards.
- Security findings and the intentionally failing legacy-boundary probe are documented in docs/SECURITY_REVIEW_20261030.md. Do not claim full security clearance from passing regression tests.

- New900 questions remain editorial-provisional, gradeCalibrated:false and unpublished; local prototype eligibility is not public release approval. Edit canonical editorial JSON, then npm run content:build/content:check/content:audit/verify and npm run test:9000. Do not rerun worktree-only prepare-editorial over final main integration edits. Keep pending card identity hidden across state, recovery, seen and export.
- Latest bounded security review: docs/SECURITY_REVIEW_20261104.md. Guest/account-recovery and production security limitations remain. Historical findings are preserved; passing tests is not full security clearance.
