import { store } from './store.js';
// Applies the saved screen mode before first paint. 'system' follows the device and keeps following it.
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
