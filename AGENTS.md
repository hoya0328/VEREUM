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

- Current app contract: docs/DISCOVERY_WORLDS_20261106.md and docs/PROTOTYPE_V07.md, schema3. The default local pool is 1078 questions: 90 in private content/reviewed/discovery.json, 18 in content/reviewed/history.json, 270 생활경제 in content/reviewed/harbor-batch.json (source: content/drafts/harbor-batch*.json, built by scripts/compile-harbor.mjs) and 300 경제학 in content/reviewed/economics.json (source: content/drafts/economics-20261215*.json, built by scripts/compile-economics.mjs; shown in the harbor region until categories are split; added 2026-12-15) and 금융 in content/reviewed/finance.json (source: content/drafts/finance-20261215*.json, same script; 300 complete) and 투자 in content/reviewed/investment.json (source: content/drafts/investment-20261215*.json, same script; 100 so far). Read docs/RELEASE_V014_20261201.md and docs/HOSTING_V014.md for current scope and private hosting limits. The 900-question source bank and original 27 cards remain available for compatibility. Preserve stable card IDs and serials, v2 questions, migrations and in-flight sessions.
- Daily discovery is stable per player/Korea day. Three daily lives; at most one loss per card/Korea day, one immediate protected hint retry, then free reveal and a server-enforced 10-minute recovery cooldown. Zero lives blocks new encounters but not an open hint/reveal. Preserve old quota/token/recall invariants for legacy records. Never reset the user database for QA; use an explicit temporary ANEUN_DB.

- The founder has finalized the permanent service and repository name as VEREUM. Older 아는섬 labels are design history only. Keep the existing internal database/cookie identifiers to preserve user records.

- Explorer appearance is chosen once and confirmed before starting; the server rejects later avatar changes, including direct API requests. Preserve existing players’ current appearance. Clothes/accessories remain changeable. Daily completed (terminal question) and acknowledged (result confirmation) are separate; neither navigation nor replay grants extra rewards.
- Security findings and the intentionally failing legacy-boundary probe are documented in docs/SECURITY_REVIEW_20261030.md. Do not claim full security clearance from passing regression tests.

- The question banks remain editorial-provisional, gradeCalibrated:false and unpublished. Edit canonical editorial JSON, then run npm run content:build, npm run verify and npm run test:9000. Verify includes the current 1078-question pool. Do not rerun worktree-only prepare-editorial over final main integration edits. Keep pending card identity hidden across state, recovery, seen and export.
- Latest bounded security review: docs/SECURITY_REVIEW_20261104.md. Guest/account-recovery and production security limitations remain. Historical findings are preserved; passing tests is not full security clearance.

- Optional Sites hosting uses deployment/sites, owner-private access, checked snapshots and D1 CAS. Never upload .data or reset the hosted snapshot to bypass failures. The local runtime still needs no external dependencies. Source credentials remain in session memory/hidden stdin only.

- Mandatory ownership: all service ownership and deployment accounts must be the founder's designated account. Its address is not stored in this public repository; only its SHA-256 is in deployment/sites/ownership.json. Do not use the previous Sites owner, invite the desired account as a substitute for ownership, or reuse the retired project ID. Current hosting.json is intentionally unbound. Verify the actual owner through authenticated hosting tools before registration, build and deployment. Run npm run hosting:check; a refusal is an expected hold, not permission to bypass the check. Read docs/HOSTING_OWNERSHIP_20261201.md before any hosting work. Existing cloud transfer/unpublication is still incomplete.

- 2026-12-09 founder decision (new "edition" UI only): lives and the 10-minute recovery wait are not applied to edition-mode encounters; a day allows the daily card plus at most two 3-question rounds (cap is a server setting, beta 7 questions); a card missed earlier may be earned when later answered correctly. The legacy UI, existing lives/loss/cooldown records and in-flight encounters keep their old rules and are never rewritten. Edition endpoints do not require an avatar; existing avatars/clothes/ownership and the server's avatar-change rejection are preserved. Plan: docs/APP_MIGRATION_PLAN_20261209.md.

- 2026-12-15 founder decision: "<테마> 문제 N개 제작해줘" means the full card production set in docs/CARD_PRODUCTION.md (research and write, AI professor-role review, unique per-card art matching the answer, final question/answer/art fit check). Categories are single academic fields, 300 questions each; the first 10 and the 생활경제 split are listed there and not yet applied to the app.
