import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';

const tests = (await readdir('tests'))
  .filter((name) => name.endsWith('.test.mjs'))
  .map((name) => 'tests/' + name);
const steps = [
  ['Regression tests', ['--test', ...tests]],
  ['Syntax, content and runtime assets', ['scripts/check.mjs']],
  ['900 content drafts and individual card assets', ['scripts/check-content.mjs']],
  ['900-question editorial diagnostics', ['scripts/audit-editorial.mjs']],
  ['Design sources and text contrast', ['scripts/check-design.mjs']],
  ['Redacted secret and Git-history scan', ['scripts/security-scan.mjs']],
  ['Legacy learning boundary', ['scripts/security-boundary-probe.mjs']],
  ['Ten synthetic behaviors across all active discoveries', ['scripts/run-expanded-qa.mjs', '--discovery']],
];
for (const [label, args] of steps) {
  console.log('\n' + label);
  const result = spawnSync(process.execPath, args, {
    stdio: 'inherit',
    windowsHide: true,
    timeout: 600000, // the full-pool discovery QA took 289s on CI at 3108 questions
  });
  if (result.error || result.status !== 0) {
    console.error('Verification failed: ' + label);
    process.exit(result.status || 1);
  }
}
console.log('\nVEREUM verification: PASS');
