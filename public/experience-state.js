// Shared presentation decisions; the server still enforces every entry rule.
export function retryStatus({ retryAt = 0, now, lives, active = false }) {
  if (lives <= 0) return { text: '내일 한국 시간 0시, 라이프 충전 후 다시 도전해요.', label: '내일 새 라이프로', disabled: true };
  if (active) return { text: '열어둔 발견을 먼저 마쳐주세요.', label: '진행 중 발견 먼저', disabled: true };
  const seconds = Math.ceil(Math.max(0, retryAt - now) / 1000);
  if (seconds) return { text: `${Math.floor(seconds / 60)}분 ${String(seconds % 60).padStart(2, '0')}초 뒤 다시 도전`, label: '기다리는 중', disabled: true };
  return { text: '지금 다시 도전할 수 있어요.', label: '다시 도전', disabled: false };
}

export function parseRoute(hash) {
  const value = hash.replace(/^#/, '');
  const match = /^(encounter|lesson)\/([a-f0-9-]+)$/.exec(value);
  if (match) return { view: match[1], id: match[2] };
  return { view: ['home', 'islands', 'cards', 'wardrobe'].includes(value) ? value : 'home' };
}

export const koreaDay = now => new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
