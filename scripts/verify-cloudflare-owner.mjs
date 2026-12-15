// Records which Cloudflare account wrangler is logged into, for the hosting owner check (no tokens stored).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const wrangler = fileURLToPath(new URL('../deployment/sites/node_modules/wrangler/bin/wrangler.js', import.meta.url));
const who = JSON.parse(execFileSync(process.execPath, [wrangler, 'whoami', '--json'], { encoding: 'utf8' }));
if (!who.loggedIn) throw new Error('Log in with wrangler first.');
mkdirSync(`${root}.tmp`, { recursive: true });
writeFileSync(
  `${root}.tmp/hosting-owner-verification.json`,
  JSON.stringify({
    provider: 'cloudflare',
    checkedAt: new Date().toISOString(),
    email: who.email,
    accounts: who.accounts.map(({ id }) => ({ id })),
  }) + '\n',
);
console.log(JSON.stringify({ accounts: who.accounts.length }));
