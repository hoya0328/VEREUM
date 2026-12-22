// 앱스토어 스크린샷 5장을 실제 앱 화면으로 만들어요. 실행: node design/app-store-20261223/capture.mjs
// 기록은 메모리 DB에 만든 시험용이에요. 1320×2868(6.9인치 iPhone 규격)으로 저장해요.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApp } from '../../server.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const DAY = 86_400_000, DAYS = 45;
let offset = DAYS * DAY;
const { server, game } = await createApp({ database: ':memory:', now: () => Date.now() - offset });
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

// ---- 시험 기록: 45일 동안 꾸준히 푼 사람 ----
let cookie = '';
const api = async (path, body) => {
  const response = await fetch(`${base}/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json', Origin: base }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
  const data = await response.json();
  if (!response.ok) throw new Error(`${path}: ${data.error?.message}`);
  return data;
};
await api('/edition/home');
const player = game.identify(cookie.slice(cookie.indexOf('=') + 1), { create: false });
const correctOf = (e) => JSON.parse(game.encounter(player, e.id).question_json).correct;
const solve = (e) => api(`/explore/encounters/${e.id}/answer`, { sequence: 0, choice: correctOf(e) });
for (; offset > 0; offset -= DAY) {
  await solve((await api('/edition/daily', {})).encounter);
  for (let r = 0; r < 2; r++) {
    const { round } = await api('/edition/rounds', {});
    for (let i = 0; i < 3; i++) await solve((await api(`/edition/rounds/${round.id}/next`, {})).encounter);
  }
  if (offset === DAY) {
    // 오늘의 한 장은 일상 이야기가 많은 심리학 골드로
    await api('/edition/level', { tier: 'gold' });
    await api('/edition/favorites', { categories: ['psychology'] });
  }
}

// ---- 크롬 ----
const profile = await mkdtemp(join(tmpdir(), 'vereum-store-'));
const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
let port;
for (let i = 0; !port && i < 100; i++) {
  await delay(100);
  port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0];
}
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((done) => (ws.onopen = done));
const waiting = new Map();
let n = 0;
ws.onmessage = ({ data }) => {
  const { id, result, error } = JSON.parse(data);
  waiting.get(id)?.(error ? Promise.reject(new Error(error.message)) : result);
  waiting.delete(id);
};
const cdp = (method, params = {}) => new Promise((done) => (waiting.set(++n, done), ws.send(JSON.stringify({ id: n, method, params }))));
const run = async (expression) => {
  const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};
const see = async (selector) => {
  for (let i = 0; i < 80; i++, await delay(100)) if (await run(`!!document.querySelector(${JSON.stringify(selector)})`)) return;
  throw new Error(`화면에 나오지 않음: ${selector}`);
};
const tap = async (selector) => (await see(selector), run(`document.querySelector(${JSON.stringify(selector)}).click()`));
const shoot = async (name, params) => {
  await run('Promise.all([document.fonts.ready, ...[...document.images].map((x) => x.decode().catch(() => {}))]).then(() => 1)');
  const { data } = await cdp('Page.captureScreenshot', params);
  await writeFile(join(here, name), Buffer.from(data, 'base64'));
};
const shot = async (i, wait = 900) => (await delay(wait), shoot(`shot-${i}.webp`, { format: 'webp', quality: 88 }));

try {
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await cdp('Network.setCookie', { name: 'aneun_guest', value: cookie.slice(cookie.indexOf('=') + 1), url: base });
  await cdp('Page.navigate', { url: `${base}/privacy.html` });
  await see('.privacy');
  await run("localStorage.setItem('vereum-edition-seen', '1')");
  await cdp('Page.navigate', { url: `${base}/edition.html` });
  await see('[data-action=start-daily]');
  await shot(1);
  await tap('[data-action=start-daily]');
  await see('[data-action=pick]');
  await shot(2);
  const { encounter } = await api('/edition/daily', {});
  await tap(`[data-action=pick][data-choice="${correctOf(encounter)}"]`);
  await see('.scroll.result');
  await shot(3, 3500);
  await cdp('Page.navigate', { url: `${base}/edition.html?fresh` });
  await see('[data-action=start-round], [data-to=shelf]');
  await tap('.tabbar [data-to=shelf]');
  await see('.grid');
  await shot(4);
  // 이어지는 카드가 가장 많은 내 카드를 열어요
  const { cards } = await api('/edition/shelf');
  const linked = [];
  for (const c of cards.filter((c) => c.owned && c.regionId === 'psychology'))
    linked.push({ id: c.id, title: c.title, count: (await api(`/explore/cards/${c.id}/connections`)).related.length });
  const best = linked.sort((a, b) => b.count - a.count)[0];
  await tap(`[data-action=open-card][data-id="${best.id}"]`);
  await shot(5, 1500);

  await cdp('Emulation.setDeviceMetricsOverride', { width: 2400, height: 1300, deviceScaleFactor: 3, mobile: false });
  await cdp('Page.navigate', { url: pathToFileURL(join(here, 'index.html')).href });
  await see('.poster:nth-of-type(5) img');
  await run("document.body.className = 'capture'; document.querySelector('.posters').style.padding = '0 24px'"); // 다섯 장이 한 화면에 들어오게
  await delay(800);
  for (let i = 1; i <= 5; i++) {
    const box = await run(`(() => { const { x, y, width, height } = document.querySelectorAll('.poster')[${i - 1}].getBoundingClientRect(); return { x, y, width, height }; })()`);
    await shoot(`app-store-${i}.png`, { format: 'png', clip: { ...box, scale: 1 } });
  }
  console.log('OK', best);
} finally {
  ws.close();
  chrome.kill();
  server.close();
  server.closeAllConnections();
  await delay(800);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
