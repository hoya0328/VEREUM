import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

export class HostingOwnershipError extends Error {
  constructor(message) {
    super(message);
    this.name = 'HostingOwnershipError';
    this.code = 'HOSTING_OWNER_UNVERIFIED';
  }
}

// 저장소가 공개되어 있어서 소유 계정 이메일은 해시로만 보관해요. 관측한 소유자 이메일의 해시와 비교해요.
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** Operator checkpoint only: this never changes cloud ownership or authenticates a caller. */
export function assertHostingOwner({ hosting, policy, verification, now = Date.now() }) {
  const fail = (message) => {
    throw new HostingOwnershipError(message);
  };
  const email = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
  if (!/^[0-9a-f]{64}$/.test(policy?.requiredOwnerEmailSha256 ?? ''))
    fail('VEREUM hosting must belong to the founder account recorded in the ownership policy.');
  if (policy.verificationMaxAgeMs !== 1800000 || !Array.isArray(policy.retiredProjectIds))
    fail('The hosting ownership policy is incomplete or invalid.');
  if (!hosting?.project_id || typeof hosting.project_id !== 'string')
    fail(
      'No approved hosting project. Confirm the founder account owns the project before registration/build.',
    );
  if (policy.retiredProjectIds?.includes(hosting.project_id))
    fail('The previous project is retired because its owner is incorrect.');
  const checkedAt = Date.parse(verification?.checkedAt ?? '');
  if (
    !Number.isFinite(checkedAt) ||
    checkedAt > now ||
    now - checkedAt > policy.verificationMaxAgeMs
  )
    fail('Refresh the authenticated Sites owner verification within 30 minutes of the build.');
  // Cloudflare: proof comes from `wrangler whoami --json` (scripts/verify-cloudflare-owner.mjs).
  if (hosting.provider === 'cloudflare') {
    const account = verification?.accounts?.find((item) => item.id === hosting.project_id);
    if (verification?.provider !== 'cloudflare' || !account)
      fail('Verify this exact Cloudflare account with the logged-in founder account.');
    if (sha256(email(verification.email)) !== policy.requiredOwnerEmailSha256)
      fail('The logged-in Cloudflare account does not match the founder account.');
    return {
      projectId: account.id,
      ownerEmailSha256: policy.requiredOwnerEmailSha256,
      checkedAt: new Date(checkedAt).toISOString(),
    };
  }
  const site = verification?.site;
  if (site?.id !== hosting.project_id || site.current_user_role !== 'owner')
    fail('Verify this exact project and the current owner account.');
  const owners = site.access_policy?.allowed_users?.filter((user) => user.role === 'owner') ?? [];
  if (
    owners.length !== 1 ||
    owners[0].is_external ||
    owners[0].pending ||
    sha256(email(owners[0].email)) !== policy.requiredOwnerEmailSha256
  )
    fail(
      'The authenticated Site owner does not match the founder account. Viewer/editor access is insufficient.',
    );
  return {
    projectId: site.id,
    ownerEmail: email(owners[0].email),
    checkedAt: new Date(checkedAt).toISOString(),
  };
}

export function loadHostingOwnerCheck(root, { proofPath, now } = {}) {
  const hosting = JSON.parse(readFileSync(resolve(root, '.openai/hosting.json'), 'utf8'));
  const policy = JSON.parse(readFileSync(resolve(root, 'deployment/sites/ownership.json'), 'utf8'));
  // Reject an unbound/retired destination even when an obsolete proof file is present.
  if (!hosting.project_id || policy.retiredProjectIds.includes(hosting.project_id))
    return assertHostingOwner({ hosting, policy, now });
  let verification;
  try {
    verification = JSON.parse(
      readFileSync(resolve(root, proofPath ?? '.tmp/hosting-owner-verification.json'), 'utf8'),
    );
  } catch {
    throw new HostingOwnershipError(
      'Authenticated owner verification is missing. Do not reuse another account.',
    );
  }
  return assertHostingOwner({ hosting, policy, verification, now });
}
