import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export class HostingOwnershipError extends Error {
  constructor(message) {
    super(message);
    this.name = 'HostingOwnershipError';
    this.code = 'HOSTING_OWNER_UNVERIFIED';
  }
}

/** Operator checkpoint only: this never changes cloud ownership or authenticates a caller. */
export function assertHostingOwner({ hosting, policy, verification, now = Date.now() }) {
  const fail = (message) => {
    throw new HostingOwnershipError(message);
  };
  const email = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
  if (policy?.requiredOwnerEmail !== 'letshoya@gmail.com')
    fail('VEREUM hosting must belong to letshoya@gmail.com.');
  if (policy.verificationMaxAgeMs !== 1800000 || !Array.isArray(policy.retiredProjectIds))
    fail('The hosting ownership policy is incomplete or invalid.');
  if (!hosting?.project_id || typeof hosting.project_id !== 'string')
    fail(
      'No approved hosting project. Confirm letshoya@gmail.com ownership before registration/build.',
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
  const site = verification?.site;
  if (site?.id !== hosting.project_id || site.current_user_role !== 'owner')
    fail('Verify this exact project and the current owner account.');
  const owners = site.access_policy?.allowed_users?.filter((user) => user.role === 'owner') ?? [];
  if (
    owners.length !== 1 ||
    owners[0].is_external ||
    owners[0].pending ||
    email(owners[0].email) !== policy.requiredOwnerEmail
  )
    fail(
      'The authenticated Site owner does not match letshoya@gmail.com. Viewer/editor access is insufficient.',
    );
  return {
    projectId: site.id,
    ownerEmail: policy.requiredOwnerEmail,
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
