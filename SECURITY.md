# Security policy

Please report suspected vulnerabilities privately through GitHub's security advisory feature. Do not open a public issue containing player records, recovery keys, credentials, or reproducible exploit details.

Reports involving answer or card-identity leaks before a correct answer, reward or purchase duplication, access to another player's record, export or recovery keys, or the static-file boundary (`.data/`, `server/`, `tests/`, source artwork) receive priority.

The project has no third-party runtime dependencies and needs no API keys. Credentials must stay outside Git. Run `npm run security:scan` before committing; it checks the working tree and reachable Git objects. Suspected exposed credentials must be revoked, not merely deleted from the latest commit.

Known limitations are documented rather than hidden. See [security review 2026-11-04](docs/SECURITY_REVIEW_20261104.md) and [security review 2026-12-01](docs/SECURITY_REVIEW_20261201.md). Guest and account recovery and production hosting security remain open. Passing automated tests or the scan is not a claim of complete application security.
