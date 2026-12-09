# Contributing

VEREUM is a portfolio prototype. It is not accepting feature work, but issues about bugs and unclear behavior are welcome.

1. Open an issue describing the problem before a substantial change.
2. Keep the server as the owner of answers, learning state, points and purchases. Do not send a card's identity to the client before it is earned.
3. Preserve existing player records, stable card IDs and in-flight sessions. Never reset a real user database; use a temporary `ANEUN_DB` for QA.
4. Run `npm test`, `npm run check` and `npm run security:scan` before opening a pull request.
5. Do not add API keys, personal records, database files or production exports.
6. Update `docs/HANDOFF.md` when behavior or scope changes.
