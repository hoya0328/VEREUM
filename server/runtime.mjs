export const MIN_NODE = '24.22.1';

export function requireSupportedNode(version = process.versions.node) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (!/^\d+\.\d+\.\d+$/.test(version) || major !== 24 || minor < 22 || minor === 22 && patch < 1) {
    throw new Error(`VEREUM은 보안 패치가 적용된 Node.js 24.22.1 이상 24.x가 필요합니다. 현재 ${version}. https://nodejs.org/en/download`);
  }
}
