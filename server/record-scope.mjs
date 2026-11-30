import { createHash } from 'node:crypto';

// A display-isolation identifier, never an authorization credential.
export function recordScopeFor(playerId) {
  return createHash('sha256')
    .update('vereum-viewer:' + playerId)
    .digest('base64url')
    .slice(0, 22);
}
