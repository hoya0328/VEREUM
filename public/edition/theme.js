import { store } from './store.js';
// 저장해 둔 화면 모드(어둡게/밝게)를 첫 화면이 그려지기 전에 적용해요. '기기 설정'이면 기기가 바뀔 때도 따라가요.
const KEY = 'vereum-edition-theme';
const query = matchMedia('(prefers-color-scheme: light)');
export const themeChoice = () => (['dark', 'light'].includes(store.get(KEY)) ? store.get(KEY) : 'system');
export function applyTheme(choice = themeChoice()) {
  const resolved = choice === 'system' ? (query.matches ? 'light' : 'dark') : choice;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#f6f4ef' : '#090a0b');
}
export function setTheme(choice) {
  if (choice === 'system') store.remove(KEY);
  else store.set(KEY, choice);
  applyTheme();
}
applyTheme();
query.addEventListener?.('change', () => applyTheme());
