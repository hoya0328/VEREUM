import test from 'node:test';
import assert from 'node:assert/strict';
import { assertHostingOwner, HostingOwnershipError } from '../deployment/sites/ownership.mjs';

import { createHash } from 'node:crypto';

const OWNER = 'founder@example.test'; // 테스트용 가짜 주소예요
const now = Date.parse('2026-12-01T00:00:00Z');
function input() {
  return {
    now,
    hosting: { project_id: 'approved-fixture-project' },
    policy: {
      requiredOwnerEmailSha256: createHash('sha256').update(OWNER).digest('hex'),
      retiredProjectIds: ['retired-fixture-project'],
      verificationMaxAgeMs: 1800000,
    },
    verification: {
      checkedAt: new Date(now).toISOString(),
      site: {
        id: 'approved-fixture-project',
        current_user_role: 'owner',
        access_policy: { allowed_users: [{ role: 'owner', email: OWNER }] },
      },
    },
  };
}
test('verified exact owner and exact project allow a hosting build', () => {
  assert.deepEqual(assertHostingOwner(input()), {
    projectId: 'approved-fixture-project',
    ownerEmail: OWNER,
    checkedAt: new Date(now).toISOString(),
  });
});
for (const [name, change] of [
  [
    'unregistered destination',
    (x) => {
      x.hosting.project_id = null;
    },
  ],
  [
    'retired project even with a matching owner proof',
    (x) => {
      x.hosting.project_id = x.verification.site.id = 'retired-fixture-project';
    },
  ],
  [
    'different actual owner with desired account as viewer',
    (x) => {
      x.verification.site.access_policy.allowed_users = [
        { role: 'owner', email: 'other@example.test' },
        { role: 'viewer', email: OWNER },
      ];
    },
  ],
  [
    'editor instead of owner session',
    (x) => {
      x.verification.site.current_user_role = 'editor';
    },
  ],
  [
    'proof for a different project',
    (x) => {
      x.verification.site.id = 'different-fixture-project';
    },
  ],
  [
    'missing owner roster',
    (x) => {
      delete x.verification.site.access_policy;
    },
  ],
  [
    'missing verification',
    (x) => {
      delete x.verification;
    },
  ],
  [
    'expired verification',
    (x) => {
      x.verification.checkedAt = new Date(now - 1800001).toISOString();
    },
  ],
  [
    'future verification',
    (x) => {
      x.verification.checkedAt = new Date(now + 1).toISOString();
    },
  ],
  [
    'changed required owner',
    (x) => {
      x.policy.requiredOwnerEmailSha256 = createHash('sha256').update('other@example.test').digest('hex');
    },
  ],
  [
    'missing verification age policy',
    (x) => {
      delete x.policy.verificationMaxAgeMs;
    },
  ],
  [
    'unbounded verification age policy',
    (x) => {
      x.policy.verificationMaxAgeMs = Infinity;
    },
  ],
  [
    'pending owner grant',
    (x) => {
      x.verification.site.access_policy.allowed_users[0].pending = true;
    },
  ],
  [
    'ambiguous owners',
    (x) => {
      x.verification.site.access_policy.allowed_users.push({
        role: 'owner',
        email: 'other@example.test',
      });
    },
  ],
])
  test(`hosting blocks ${name}`, () => {
    const value = input();
    change(value);
    assert.throws(() => assertHostingOwner(value), HostingOwnershipError);
  });

test('Cloudflare: only the founder login on the exact account passes', () => {
  const x = input();
  x.hosting = { provider: 'cloudflare', project_id: 'cf-account' };
  x.verification = { provider: 'cloudflare', checkedAt: x.verification.checkedAt, email: OWNER, accounts: [{ id: 'cf-account' }] };
  assert.equal(assertHostingOwner(x).projectId, 'cf-account');
  assert.throws(() => assertHostingOwner({ ...x, verification: { ...x.verification, email: 'other@example.test' } }), HostingOwnershipError);
  assert.throws(() => assertHostingOwner({ ...x, verification: { ...x.verification, accounts: [{ id: 'other' }] } }), HostingOwnershipError);
  assert.throws(() => assertHostingOwner({ ...x, verification: { ...x.verification, checkedAt: '2026-11-30T00:00:00Z' } }), HostingOwnershipError);
});
