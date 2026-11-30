import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, mkdir, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { randomBytes } from 'node:crypto';
import { createApp } from '../server.mjs';
import { inspectVisualAccessibility } from './visual-accessibility.mjs';
import { difficultyExamples } from '../public/qa-tools.js';

const out = resolve(process.env.QA_OUTPUT ?? '.tmp/mobile-qa');
const motion = process.env.QA_MOTION === 'full' ? 'no-preference' : 'reduce';
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(out, 'browser-'));
const { server, game } = await createApp({ database: ':memory:' });
const journalResponses = [];
server.on('request', (request, response) => {
  if (/^\/api\/explore\/cards\/[a-z0-9-]+\/journal$/.test(request.url ?? ''))
    response.once('finish', () =>
      journalResponses.push({
        status: response.statusCode,
        scopeHeaderPresent: Boolean(request.headers['x-vereum-record-scope']),
      }),
    );
});
game.draw = () => 0;
const users = ['female', 'male'].map((avatar) => {
  const token = randomBytes(32).toString('hex');
  const player = game.identify(token);
  game.setAvatar(player, avatar, 'harbor');
  return { player, token };
});
const [a, b] = users;
const legacy = game.start(a.player, 'harbor');
const first = JSON.parse(game.session(a.player, legacy.id).items_json)[0].question;
game.answer(
  a.player,
  legacy.id,
  0,
  first.format === 'short_answer' ? first.acceptedAnswers[0] : first.correct,
);
game.acknowledge(a.player, legacy.id, 0);
game.run("UPDATE sessions SET status='cancelled' WHERE id=?", legacy.id);
const initialPoints = game.player(a.player).points;

await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = spawn(
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  [
    '--headless=new',
    '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1',
    '--no-first-run',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--no-default-browser-check',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { windowsHide: true, stdio: 'ignore' },
);

const report = {
  startedAt: new Date().toISOString(),
  environment: 'isolated Chromium profile / in-memory SQLite',
  runtime: process.version,
  motion,
  widths: {},
  completed: [],
  jsErrors: [],
  unexpectedRequests: [],
  failedAssets: [],
  screenshots: [],
};
let browserError;
browser.on('error', (error) => {
  browserError = error;
});
let slowRequests = false;
let dropResponse = false;
const commands = new Map();
let ws,
  messageId = 0,
  sessionId;
function command(method, params = {}, scoped = true) {
  const id = ++messageId;
  return new Promise((done, fail) => {
    const timer = setTimeout(() => {
      commands.delete(id);
      fail(new Error(method + ' timed out'));
    }, 3500);
    commands.set(id, {
      done: (value) => {
        clearTimeout(timer);
        done(value);
      },
      fail: (error) => {
        clearTimeout(timer);
        fail(error);
      },
    });
    ws.send(JSON.stringify({ id, method, params, ...(scoped && sessionId ? { sessionId } : {}) }));
  });
}
async function until(check, label) {
  for (let i = 0; i < 100; i++) {
    const result = await check();
    if (result) return result;
    await delay(80);
  }
  throw new Error('Not reached: ' + label);
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails)
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}
const exists = (selector) =>
  until(() => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')'), selector);
async function reloadPage() {
  const previous = await evaluate('performance.timeOrigin');
  await command('Page.reload');
  await until(async () => {
    try {
      return await evaluate(
        `performance.timeOrigin!==${previous}&&document.readyState==='complete'&&!!document.querySelector('.mobile-app')`,
      );
    } catch (error) {
      if (/context.*(?:destroyed|find)|cannot find.*context/i.test(error.message)) return false;
      throw error;
    }
  }, 'new document renders app');
}
async function tap(selector, touch = true) {
  const s = JSON.stringify(selector);
  if (
    await evaluate(
      `(()=>{const element=document.querySelector(${s}),tools=element?.closest('.collection-filters');return Boolean(tools&&!tools.open&&element!==tools.querySelector(':scope > summary'));})()`,
    )
  )
    await tap('.collection-filters > summary', touch);
  const point = await until(
    () =>
      evaluate(`(() => {
    const element = document.querySelector(${s});
    if (!element || element.disabled) return null;
    element.scrollIntoView({ block: 'center', inline: 'nearest' });
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    return element.contains(document.elementFromPoint(x,y)) ? { x,y } : null;
  })()`),
    'visible hit ' + selector,
  );
  // Resizing and scrollIntoView update DOM geometry before compositor hit regions.
  // Let the rendered frame catch up before dispatching a synthetic finger tap.
  await evaluate(
    'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
  );
  if (touch) {
    await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await command('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      ...point,
      button: 'left',
      clickCount: 1,
    });
    await command('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      ...point,
      button: 'left',
      clickCount: 1,
    });
  }
}
const screen = (width, height, mobile) =>
  command('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
async function shot(name, { app = true } = {}) {
  const bounds = await evaluate(
    '({viewport:innerWidth,document:document.documentElement.scrollWidth,app:document.querySelector(".mobile-app")?.getBoundingClientRect().width})',
  );
  assert(bounds.document <= bounds.viewport, name + ' horizontal overflow');
  if (app) assert(bounds.app <= 480, name + ' app exceeds phone width');
  if (app) {
    (report.accessibility ??= {})[name] = await evaluate(
      '(' + inspectVisualAccessibility.toString() + ')()',
    );
    const tree = await command('Accessibility.getFullAXTree');
    report.accessibility[name].unnamedControls = tree.nodes
      .filter(
        (node) =>
          !node.ignored &&
          ['button', 'textbox', 'combobox', 'link'].includes(node.role?.value) &&
          !node.name?.value?.trim(),
      )
      .map((node) => ({ role: node.role.value, node: node.nodeId }));
  }
  await delay(700);
  if (name.startsWith('map-')) {
    (report.mapCharacters ??= {})[name] = await evaluate(
      `(()=>{const p=document.querySelector('.map-explorer'),i=p.querySelector('img'),r=i.getBoundingClientRect(),c=getComputedStyle(i);return {player:p.outerHTML,rect:{x:r.x,y:r.y,width:r.width,height:r.height},display:c.display,opacity:c.opacity,loaded:i.complete,natural:i.naturalWidth,cover:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.className}})()`,
    );
  }
  const { data } = await command('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
  await writeFile(join(out, name + '.jpg'), Buffer.from(data, 'base64'));
  report.screenshots.push(name + '.jpg');
}
async function geometry(width, height, label, selector, { minHeight = 44, fit = true } = {}) {
  const metrics = await evaluate(`(() => {
    const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { viewport: innerWidth, document: document.documentElement.scrollWidth,
      bottom: Math.round(r.bottom), top: Math.round(r.top), height: Math.round(r.height) };
  })()`);
  assert.equal(metrics.viewport, width, label);
  assert(metrics.document <= width, label + ' horizontal overflow');
  assert(metrics.height >= minHeight, label + ' touch target');
  if (fit)
    assert(
      metrics.top >= 0 && metrics.bottom <= height,
      label + ' button outside first viewport: ' + JSON.stringify(metrics),
    );
  (report.widths[width] ??= {})[label] = metrics;
}

try {
  // Read the endpoint only from our fresh profile; never attach to an existing user's debugger.
  const endpoint = await until(async () => {
    if (browserError) throw new Error('Cannot start isolated Chrome: ' + browserError.message);
    try {
      const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8'))
        .trim()
        .split(/\r?\n/);
      return /^\d+$/.test(port) && /^\/devtools\/browser\/[a-f0-9-]+$/.test(path)
        ? `ws://127.0.0.1:${port}${path}`
        : null;
    } catch {
      return null;
    }
  }, 'isolated Chrome endpoint');
  ws = new WebSocket(endpoint);
  await new Promise((done, fail) => {
    ws.addEventListener('open', done, { once: true });
    ws.addEventListener('error', fail, { once: true });
  });
  ws.addEventListener('message', ({ data }) => {
    const item = JSON.parse(data);
    if (item.id) {
      const handler = commands.get(item.id);
      commands.delete(item.id);
      if (item.error) handler?.fail(new Error(item.error.message));
      else handler?.done(item.result);
    } else if (item.method === 'Browser.downloadProgress') {
      report.postcardDownload = item.params.state;
    } else if (item.method === 'Page.javascriptDialogOpening') {
      (report.javascriptDialogs ??= []).push(item.params.type);
    } else if (item.method === 'Runtime.exceptionThrown') {
      report.jsErrors.push(
        item.params.exceptionDetails.exception?.description ?? item.params.exceptionDetails.text,
      );
    } else if (
      item.method === 'Network.requestWillBeSent' &&
      !item.params.request.url.startsWith(base + '/') &&
      !item.params.request.url.startsWith('blob:' + base + '/')
    ) {
      report.unexpectedRequests.push(new URL(item.params.request.url).origin);
    } else if (
      item.method === 'Network.responseReceived' &&
      item.params.response.status >= 400 &&
      new URL(item.params.response.url).origin === base &&
      !new URL(item.params.response.url).pathname.startsWith('/api/')
    ) {
      report.failedAssets.push({
        path: new URL(item.params.response.url).pathname,
        status: item.params.response.status,
      });
    } else if (item.method === 'Fetch.requestPaused') {
      void (async () => {
        if (dropResponse && item.params.responseStatusCode) {
          dropResponse = false;
          await command('Fetch.failRequest', {
            requestId: item.params.requestId,
            errorReason: 'ConnectionClosed',
          });
          return;
        }
        if (slowRequests) await delay(1400);
        await command('Fetch.continueRequest', { requestId: item.params.requestId });
      })().catch((error) => report.jsErrors.push(error.message));
    }
  });
  // Own the target explicitly; Chrome may replace its startup about:blank target.
  const { targetId } = await command('Target.createTarget', { url: 'about:blank' }, false);
  ({ sessionId } = await command('Target.attachToTarget', { targetId, flatten: true }, false));
  report.browser = (await command('Browser.getVersion', {}, false)).product;
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Network.enable');
  const switchUser = async (user) =>
    assert.equal(
      (
        await command('Network.setCookie', {
          url: base,
          name: 'aneun_guest',
          value: user.token,
          httpOnly: true,
          sameSite: 'Lax',
        })
      ).success,
      true,
    );

  await command('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: motion }],
  });
  await screen(390, 844, true);
  await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await command('Page.navigate', { url: base + '/#home' });
  await exists('.avatar-options');
  await evaluate('document.fonts.ready.then(() => true)');
  report.fonts = await evaluate(`({
    title: document.fonts.check('600 32px "Vereum Editorial"'),
    body: document.fonts.check('16px Pretendard')
  })`);
  assert(report.fonts.title && report.fonts.body, 'self-hosted app fonts loaded');
  report.fontPayload = await evaluate(
    '(()=>{const fonts=performance.getEntriesByType("resource").filter(entry=>/\\.woff2?(?:$|\\?)/.test(entry.name));return {files:fonts.map(entry=>new URL(entry.name).pathname),bytes:fonts.reduce((sum,entry)=>sum+entry.decodedBodySize,0),loadedFaces:[...document.fonts].filter(face=>face.status==="loaded").map(face=>face.family)};})()',
  );
  assert(
    report.fontPayload.loadedFaces.some((name) => name.includes('Pretendard')),
    'actual Korean font faces loaded',
  );
  assert(
    !report.fontPayload.files.includes('/assets/fonts/pretendard-variable.woff2'),
    'full Korean font is not downloaded',
  );
  await screen(1280, 800, false);
  const welcome = await evaluate(`(() => {
    const rect = s => document.querySelector(s).getBoundingClientRect();
    const brand=rect('.welcome-brand'), art=rect('.welcome-art'), title=rect('.welcome-form h1');
    return {brandBottom:brand.bottom, artTop:art.top, artBottom:art.bottom,
      titleTop:title.top, width:rect('.onboarding').width};
  })()`);
  assert(welcome.brandBottom <= welcome.artTop, 'brand and artwork do not overlap');
  assert(welcome.artBottom <= welcome.titleTop, 'artwork and title do not overlap');
  assert(welcome.width <= 480, 'wide-window onboarding keeps phone canvas');
  report.onboardingWide = welcome;
  await shot('00-onboarding-1280');
  await screen(320, 740, true);
  await shot('00-onboarding-320');
  await geometry(320, 740, 'onboarding start on short phone', '[data-action=begin]');
  await screen(390, 844, true);
  const manifest = await command('Page.getAppManifest');
  assert.equal(manifest.errors.length, 0, 'browser manifest errors');
  const metadata = JSON.parse(manifest.data);
  assert.equal(metadata.display, 'standalone');
  report.manifest = {
    status: 'parsed',
    display: metadata.display,
    icons: metadata.icons.map((i) => i.sizes),
    installed: false,
  };
  await shot('01-onboarding-390');
  await geometry(390, 844, 'onboarding start', '[data-action=begin]');
  try {
    await command('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 47, bottom: 34, left: 0, right: 0 },
    });
    report.safeArea = { supported: true, top: 47, bottom: 34 };
  } catch (error) {
    if (!/wasn't found|not supported/i.test(error.message)) throw error;
    report.safeArea = { supported: false };
  }
  if (report.safeArea.supported) {
    await shot('30-onboarding-safe-area-390');
    const safeStart = await evaluate(
      '({top:document.querySelector(".welcome-brand").getBoundingClientRect().top+parseFloat(getComputedStyle(document.querySelector(".welcome-brand")).paddingTop),bottom:document.querySelector("[data-action=begin]").getBoundingClientRect().bottom})',
    );
    assert(
      safeStart.top >= 47 && safeStart.bottom <= 810,
      'onboarding main action respects simulated notch/home indicator',
    );
    await command('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, bottom: 0, left: 0, right: 0 },
    });
  }
  await tap('[data-action=choose-avatar][data-avatar=female]');
  await tap('.initial-difficulty summary');
  await tap('[data-action=initial-difficulty][data-difficulty=silver]');
  assert(
    (await evaluate('document.querySelector(".difficulty-guide").textContent')).includes('실버'),
  );
  const firstVisitor = game.one('SELECT id FROM players WHERE avatar IS NULL').id;
  const tasterEconomy = {
    player: game.player(firstVisitor),
    lives: game.lives(firstVisitor),
    ledger: game.all('SELECT * FROM ledger WHERE player_id=?', firstVisitor),
    encounters: game.all('SELECT * FROM explore_encounters WHERE player_id=?', firstVisitor),
  };
  if (!(await evaluate('document.querySelector(".initial-difficulty").open')))
    await tap('.initial-difficulty > summary');
  await tap('[data-action=qa-taster-open]');
  await exists('.qa-taster');
  for (let index = 0; index < difficultyExamples.length; index++) {
    const answer = index === 2 ? 1 : difficultyExamples[index].correct;
    await tap('[data-action=qa-taster-answer][data-choice="' + answer + '"]');
    await exists('[data-action=qa-taster-next]');
    await tap('[data-action=qa-taster-next]');
  }
  await exists('[data-action=qa-taster-apply][data-grade=silver]');
  await shot('60-difficulty-taster-390');
  await tap('[data-action=qa-taster-apply]');
  await until(
    () =>
      evaluate(
        '!history.state?.modal && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'taster returned to appearance selection',
  );
  assert.deepEqual(
    {
      player: game.player(firstVisitor),
      lives: game.lives(firstVisitor),
      ledger: game.all('SELECT * FROM ledger WHERE player_id=?', firstVisitor),
      encounters: game.all('SELECT * FROM explore_encounters WHERE player_id=?', firstVisitor),
    },
    tasterEconomy,
  );
  report.completed.push(
    'optional public difficulty examples: three answers and recommendation leave first answers, encounters, lives and reward ledger unchanged',
  );
  await tap('[data-action=begin]');
  await exists('.avatar-confirmation');
  assert(
    (await evaluate('document.querySelector(".avatar-confirmation").textContent')).includes(
      '바꿀 수 없어요',
    ),
  );
  await tap('[data-action=confirm-begin]');
  await exists('#daily-draw[open] .draw-card');
  await tap('.draw-card');
  await tap('[data-draw-next]');
  await exists('.question-panel');
  await tap('.app-back[data-action=learning-back]');
  await exists('.village-hero');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'first visit settled',
  );
  report.completed.push(
    'first visit: visible CTA, difficulty meaning, female appearance confirmed once',
  );
  await switchUser(a);
  await reloadPage();
  await exists('.village-hero');
  await shot('02-home-390');
  await tap('.village-hero [data-action=daily]');
  await exists('#daily-draw[open] .draw-card');
  await shot('03-draw-390');
  await tap('.draw-card');
  await tap('[data-draw-next]');
  await exists('.question-panel .choice');
  await shot('04-question-390');
  const e = game.currentEncounter(a.player),
    q = JSON.parse(e.question_json);
  await tap('[data-action=reading-settings]');
  await tap('[data-action=reading-size][data-size=larger]');
  await tap('#detail > form button');
  await exists('.question-panel .choice');
  const largeQuestion = await evaluate(
    '({scene:parseFloat(getComputedStyle(document.querySelector(".question-scene")).fontSize),answer:parseFloat(getComputedStyle(document.querySelector(".choice > span:not(.choice-letter)")).fontSize)})',
  );
  assert(
    largeQuestion.scene >= 22 && largeQuestion.answer >= 22,
    'large preference applies to question and answer copy',
  );
  await shot('61-large-question-390');
  await tap('.choice[data-choice="' + ((q.correct + 1) % 4) + '"]');
  await exists('#feedback-heading');
  assert.equal(game.lives(a.player).available, 2);
  assert(
    (await evaluate(
      'parseFloat(getComputedStyle(document.querySelector(".thinking-hint p")).fontSize)',
    )) >= 22,
    'hint shares large preference',
  );
  await shot('62-large-hint-390');
  await tap('[data-action=reading-settings]');
  await tap('[data-action=reading-size][data-size=standard]');
  await tap('#detail > form button');
  await exists('.thinking-hint');
  assert(
    (await evaluate('document.querySelector(".thinking-hint").textContent')).includes(
      '번은 정답이 아니에요',
    ),
  );
  assert(
    (await evaluate('document.querySelector(".choice.incorrect").textContent')).includes(
      '선택한 오답',
    ),
  );
  await shot('05-hint-390');
  await tap('.choice[data-choice="' + q.correct + '"]');
  await exists('.single-result');
  assert.equal(game.player(a.player).points, initialPoints + 25);
  assert.equal(game.lives(a.player).available, 2);
  assert(await evaluate('!!document.querySelector(".result-example")'));
  await geometry(390, 844, 'result collection action', '[data-next=cards]');
  await shot('06-result-390');
  await exists('.first-record-reminder');
  await evaluate(
    'document.querySelector(".first-record-reminder").scrollIntoView({block:"center"})',
  );
  await shot('63-first-record-reminder-390');
  await tap('[data-action=dismiss-backup-reminder]');
  await until(
    () => evaluate('!document.querySelector(".first-record-reminder")'),
    'optional backup reminder dismissed',
  );
  assert.equal(game.lives(a.player).available, 2);
  assert.equal(game.player(a.player).points, initialPoints + 25);
  report.completed.push(
    'question, answer and hint copy share large text; first collected-card reminder is optional and grants no reward',
  );
  await tap('[data-action=finish][data-next=cards]');
  await exists('.collection-heading');
  assert.equal(await evaluate('document.querySelectorAll(".card-button").length'), 1);
  assert.equal(await evaluate('document.querySelector(".card-button").dataset.card'), q.id);
  assert(
    await evaluate('document.querySelector(".card-button").getBoundingClientRect().width<=190'),
    'a single card keeps album scale',
  );
  await shot('07-owned-album-390');
  await tap('.card-button');
  await exists('#detail[open] .learning-parts');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'card detail ready',
  );
  assert.equal(
    await evaluate('document.querySelector("#detail > form button").textContent'),
    '닫기',
  );
  assert.equal(
    await evaluate('document.querySelector("[data-card-note] button[type=submit]").textContent'),
    '메모 저장',
  );
  assert(
    await evaluate(
      'document.querySelector(".reader-definition").getBoundingClientRect().bottom<innerHeight',
    ),
    'definition visible before scrolling',
  );
  if (report.safeArea.supported) {
    await command('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 47, bottom: 34, left: 0, right: 0 },
    });
    await shot('31-reader-safe-area-390');
    assert(
      await evaluate(
        'document.querySelector("#detail > form button").getBoundingClientRect().top>=47',
      ),
      'reader close clears simulated notch',
    );
    await command('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, bottom: 0, left: 0, right: 0 },
    });
  }
  await tap('[data-action=save-card]');
  await until(
    () =>
      evaluate(
        'document.querySelector("[data-action=save-card]").getAttribute("aria-pressed")==="true"',
      ),
    'card saved',
  );
  assert.equal(game.collectedDetail(a.player, q.id).journal.saved, true);
  await tap('#card-note-input');
  await command('Input.insertText', { text: '장볼 때 같은 양의 가격을 비교하기.' });
  await tap('[data-card-note] button[type=submit]');
  await until(
    () =>
      game.collectedDetail(a.player, q.id).journal.note === '장볼 때 같은 양의 가격을 비교하기.',
    'private note saved',
  );
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'note save controls released',
  );
  assert(
    await evaluate('document.activeElement?.matches("[data-card-note] button[type=submit]")'),
    'note save keeps keyboard focus',
  );
  await screen(390, 520, true);
  await tap('#card-note-input');
  await geometry(390, 520, 'short screen note input', '#card-note-input');
  await tap('[data-card-note] button[type=submit]');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'short-screen save finished',
  );
  await geometry(390, 520, 'short screen note save', '[data-card-note] button[type=submit]');
  await screen(390, 844, true);
  await shot('24-note-reader-390');
  await tap('#card-note-input');
  await command('Input.insertText', { text: ' 이어서 적은 내용' });
  const draft = await evaluate('document.querySelector("#card-note-input").value');
  const previousJournal = game.collectedDetail(a.player, q.id).journal;
  game.updateJournal(a.player, q.id, {
    note: '다른 기기에서 쓴 메모',
    revision: previousJournal.revision,
  });
  await tap('[data-card-note] button[type=submit]');
  await exists('.note-conflict');
  assert.equal(await evaluate('document.querySelector("#card-note-input").value'), draft);
  assert.equal(game.collectedDetail(a.player, q.id).journal.note, '다른 기기에서 쓴 메모');
  await tap('[data-action=note-reviewed]');
  await tap('[data-card-note] button[type=submit]');
  await until(
    () => game.collectedDetail(a.player, q.id).journal.note === draft,
    'reviewed note saved',
  );
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'reviewed note acknowledged by browser',
  );
  await reloadPage();
  await exists('#detail[open] #card-note-input');
  assert.equal(await evaluate('document.querySelector("#card-note-input").value'), draft);
  assert.equal(game.player(a.player).points, initialPoints + 25);
  await tap('#card-note-input');
  await command('Input.insertText', { text: ' 버릴 내용' });
  await tap('[data-action=discard-note]');
  assert.equal(
    await evaluate('document.querySelector("#card-note-input").value'),
    draft,
    'discard restores saved note',
  );
  await tap('.content-feedback summary');
  await tap('#feedback-message');
  await command('Input.insertText', { text: '취소할 의견' });
  await shot('29-feedback-form-390');
  await tap('[data-action=discard-feedback]');
  await tap('.content-feedback summary');
  assert.equal(
    await evaluate('document.querySelector("#feedback-message").value'),
    '',
    'cancel clears feedback draft',
  );
  await tap('#feedback-message');
  await command('Input.insertText', { text: '개념을 실제로 쓰는 다른 상황도 궁금해요.' });
  await tap('[data-content-feedback] button[type=submit]');
  await exists('.feedback-thanks');
  await reloadPage();
  await exists('.feedback-thanks');
  assert.equal(game.all('SELECT id FROM content_feedback WHERE player_id=?', a.player).length, 1);
  await shot('25-reader-feedback-390');
  report.completed.push(
    'owned card save/private note, short-screen controls and focus, two-device edit conflict, feedback and reload preserve rewards',
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await until(
    () =>
      evaluate(
        '!history.state?.modal && !document.querySelector("#detail").open && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'card detail history restored',
  );
  assert.equal(
    await evaluate(
      'document.querySelector(".collection-ownership [aria-pressed=true]").dataset.filter',
    ),
    'owned',
  );
  assert.equal(game.player(a.player).points, initialPoints + 25);
  report.completed.push(
    'daily wrong → protected hint → card; direct collection, Back and repeated reads preserve reward',
  );
  await tap('[data-collection-search] input');
  await evaluate('document.querySelector("[data-collection-search] input").select()');
  await command('Input.insertText', { text: '장볼' });
  await tap('[data-collection-search] button');
  assert.equal(
    await evaluate('document.querySelectorAll(".card-button").length'),
    1,
    'own note searchable',
  );
  await evaluate('document.querySelector("[data-collection-search] input").value=""');
  await tap('[data-collection-search] button');
  if (!(await evaluate('document.querySelector(".collection-filters").open')))
    await tap('.collection-filters summary');
  await tap('[data-action=collection-clear][data-reset-filters=true]');
  await tap('[data-action=ownership-filter][data-filter=missing]');
  await evaluate('document.querySelector(".collection-filters").open=true');
  await tap('[data-action=grade-filter][data-filter=gold]');
  await tap('[data-action=filter][data-filter=science]');
  assert.equal(await evaluate('document.querySelectorAll(".card-button").length'), 10);
  assert.equal(
    await evaluate(
      'document.querySelector(".collection-ownership [aria-pressed=true]").dataset.filter',
    ),
    'missing',
  );
  await evaluate(
    `(() => { const input=document.querySelector('[data-collection-search] input'); input.focus(); input.value='아직 제출하지 않은 검색'; input.dispatchEvent(new Event('input',{bubbles:true})); input.setSelectionRange(2,5); document.dispatchEvent(new Event('visibilitychange')); })()`,
  );
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'passive search refresh',
  );
  assert.equal(await evaluate('document.activeElement.value'), '아직 제출하지 않은 검색');
  assert.equal(await evaluate('document.activeElement.selectionStart'), 2);
  assert.equal(await evaluate('document.querySelectorAll(".card-button").length'), 10);
  report.completed.push('compound filters and unsubmitted search/selection survive app return');
  await tap('[data-action=collection-clear][data-reset-filters=true]');
  await evaluate(
    `document.querySelectorAll('.card-button')[1].focus(); document.dispatchEvent(new Event('visibilitychange'));`,
  );
  const secondCard = await evaluate('document.querySelectorAll(".card-button")[1].dataset.card');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'passive card focus',
  );
  assert.equal(await evaluate('document.activeElement.dataset.card'), secondCard);
  await shot('07-collection-390');
  await tap('.sidebar .nav-item[data-view=wardrobe]');
  await exists('.profile-tabs');
  assert(await evaluate('!!document.querySelector(".weekly-journal")'));
  await tap('[data-action=profile-tab][data-tab=wardrobe]');
  await exists('.wardrobe-layout');
  await geometry(390, 844, 'first shop price', '[data-action=purchase][data-item=ocean-cape]', {
    fit: true,
  });
  assert(
    await evaluate(
      `document.querySelector('[data-action=purchase][data-item=ocean-cape]').getBoundingClientRect().bottom <= document.querySelector('.app-tabbar').getBoundingClientRect().top`,
    ),
    'first shop price is above navigation',
  );
  await shot('08-wardrobe-390');
  await tap('[data-action=preview][data-item=ocean-cape]');
  await exists('#detail[open] .outfit-preview');
  game.purchase(a.player, 'ocean-cape');
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await until(
    () => evaluate('!!document.querySelector("#detail [data-action=equip]")'),
    'preview after other tab purchase',
  );
  await tap('#detail [data-action=equip]');
  await exists('#detail .owned-label');
  assert.equal(game.player(a.player).outfit, 'ocean-cape');
  assert.equal(game.player(a.player).points, initialPoints + 25 - 40);
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await until(
    () =>
      evaluate(
        '!history.state?.modal && !document.querySelector("#detail").open && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'preview closed',
  );
  report.completed.push(
    'wardrobe inventory preview; other-tab purchase refreshes without duplicate cost',
  );
  await tap('.sidebar .nav-item[data-view=islands]');
  await exists('.walking-map');
  await shot('09-map-390');
  await tap('[data-action=node][data-node="0"]');
  await exists('.learning-screen .question-panel');
  const mapE = game.currentEncounter(a.player),
    mapQ = JSON.parse(mapE.question_json);
  const { currentIndex, entries } = await command('Page.getNavigationHistory');
  await command('Page.navigateToHistoryEntry', { entryId: entries[currentIndex - 1].id });
  await exists('.walking-map');
  const arrivedPoint = await evaluate(
    'document.querySelector(".map-explorer").style.left+":"+document.querySelector(".map-explorer").style.top',
  );
  assert.equal(game.currentEncounter(a.player).id, mapE.id);
  assert.equal(
    await evaluate('document.querySelectorAll(".question-node:not(:disabled)").length'),
    0,
  );
  await tap('[data-action=resume]');
  await exists('.learning-screen');
  assert.equal(game.currentEncounter(a.player).id, mapE.id);
  report.completed.push(
    'browser Back restores map, blocks another draw and resumes the exact same question',
  );

  const livesBeforeModal = game.lives(a.player).available;
  await command('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await tap('.learning-screen .choice[data-choice="' + mapQ.correct + '"]');
  await until(
    () =>
      evaluate(
        '!document.querySelector("#app").hasAttribute("aria-busy") && !document.querySelector("#connection-status").hidden',
      ),
    'learning failure visible',
  );
  assert.equal(game.currentEncounter(a.player).answers_json, '[]');
  assert.equal(game.lives(a.player).available, livesBeforeModal);
  await shot('18-learning-offline-390');
  await command('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'learning reconnected',
  );
  slowRequests = true;
  await command('Fetch.enable', {
    patterns: [{ urlPattern: base + '/api/explore/encounters/*/answer', requestStage: 'Request' }],
  });
  await tap('.learning-screen .choice[data-choice="' + ((mapQ.correct + 1) % 4) + '"]');
  await until(
    () => evaluate('!document.querySelector("#connection-status").hidden'),
    'learning slow response visible',
  );
  await shot('19-learning-slow-390');
  await exists('.learning-screen #feedback-heading');
  slowRequests = false;
  await command('Fetch.disable');
  const mapChoice = '.learning-screen .choice[data-choice="' + mapQ.correct + '"]';
  await evaluate(
    `document.querySelector(${JSON.stringify(mapChoice)}).focus(); window.scrollTo(0,130)`,
  );
  const beforeScroll = await evaluate('window.scrollY');
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'passive hint refresh',
  );
  assert.equal(await evaluate('window.scrollY'), beforeScroll);
  assert.equal(await evaluate('document.activeElement.dataset.choice'), String(mapQ.correct));
  assert.equal(await evaluate('document.querySelector("#detail").open'), false);
  await shot('13-mobile-hint');
  await tap('.learning-screen [data-action=reveal]');
  await exists('.outcome-screen');
  const resultPoints = game.player(a.player).points;
  await tap('.outcome-screen .content-feedback summary');
  await tap('.outcome-screen [data-content-feedback] button[type=submit]');
  await exists('.outcome-screen .feedback-thanks');
  assert.equal(
    await evaluate('document.querySelector("#detail").open'),
    false,
    'result feedback does not unexpectedly reopen an old reader',
  );
  assert.equal(game.player(a.player).points, resultPoints);
  await tap('.outcome-screen [data-action=finish][data-next=islands]');
  await exists('.walking-map');
  assert.equal(await evaluate('document.querySelectorAll(".app-tabbar .nav-item").length'), 4);
  assert.equal(
    await evaluate(
      'document.querySelector(".map-explorer").style.left+":"+document.querySelector(".map-explorer").style.top',
    ),
    arrivedPoint,
  );
  for (const region of ['science', 'civic', 'harbor']) {
    await tap('[data-action=map-region][data-region=' + region + ']');
    await exists('.walking-map.' + region);
    await shot('map-' + region + '-390');
  }

  report.completed.push(
    'walking map → full-screen hint, passive return preserves focus/scroll, free reveal → original map with tab bar',
  );
  report.completed.push(
    'learning offline and delayed answers show feedback without consuming extra lives',
  );
  await screen(320, 740, true);
  await shot('10-map-320');
  await screen(1280, 800, false);
  await shot('11-map-1280');
  await tap('.sidebar .nav-item[data-view=home]', false);
  await exists('.village-hero');
  await shot('12-home-1280');
  assert(await evaluate('!!document.querySelector(".today-memory")'));
  await screen(390, 844, true);
  await command('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await tap('[data-action=preferences]');
  await exists('#detail[open] .preferences-sheet');
  const beforeOffline = game.player(a.player).points;
  await tap('[data-action=difficulty][data-difficulty=silver]');
  await until(
    () => evaluate('!document.querySelector("#detail-status").hidden'),
    'offline feedback',
  );
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'offline request released',
  );
  assert.equal(game.settings(a.player).difficulty, 'bronze');
  assert.equal(game.player(a.player).points, beforeOffline);
  await command('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'online reconciliation',
  );
  slowRequests = true;
  await command('Fetch.enable', {
    patterns: [{ urlPattern: base + '/api/explore/settings', requestStage: 'Request' }],
  });
  await tap('[data-action=difficulty][data-difficulty=silver]');
  await until(
    () => evaluate('!document.querySelector("#detail-status").hidden'),
    'visible slow connection status',
  );
  await shot('15-slow-connection-390');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'slow request finished',
  );
  assert.equal(game.settings(a.player).difficulty, 'silver');
  assert(
    await evaluate(
      'document.querySelector(".today-heading .grade-badge").textContent.includes("브론즈")',
    ),
    'fixed daily grade stays bronze after next-day preference changes',
  );
  assert.equal(game.player(a.player).points, beforeOffline);
  slowRequests = false;
  await command('Fetch.disable');
  report.completed.push(
    'offline failure releases controls; slow request shows status; reconnect uses server state without extra reward',
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await until(
    () =>
      evaluate(
        '!document.querySelector("#detail").open && !history.state?.modal && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'settings closed',
  );
  await tap('.sidebar .nav-item[data-view=wardrobe]');
  await tap('[data-action=profile-tab][data-tab=wardrobe]');
  await exists('.wardrobe-layout');
  await tap('[data-action=preview][data-item=star-badge]');
  await exists('#detail [data-action=purchase]');
  const purchaseBalance = game.player(a.player).points;
  dropResponse = true;
  await command('Fetch.enable', {
    patterns: [{ urlPattern: base + '/api/purchases', requestStage: 'Response' }],
  });
  await tap('#detail [data-action=purchase]');
  await until(
    () =>
      evaluate(
        '!!document.querySelector("#detail [data-action=equip]") && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'committed purchase after lost response',
  );
  assert.equal(game.player(a.player).points, purchaseBalance - 30);
  assert.equal(
    game.all("SELECT * FROM ledger WHERE player_id=? AND event_key='purchase:star-badge'", a.player)
      .length,
    1,
  );
  await shot('23-purchase-reconciled-390');
  await command('Fetch.disable');
  await tap('#detail [data-action=equip]');
  await exists('#detail .owned-label');
  assert.equal(game.player(a.player).accessory, 'star-badge');
  assert.equal(game.player(a.player).points, purchaseBalance - 30);
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
    nativeVirtualKeyCode: 27,
  });
  await until(
    () =>
      evaluate(
        '!history.state?.modal && !document.querySelector("#detail").open && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'reconciled preview closed',
  );
  await tap('.sidebar .nav-item[data-view=home]');
  await exists('.village-hero');
  report.completed.push(
    'lost purchase response reconciles committed inventory and permits equip without duplicate point debit',
  );
  await screen(1280, 800, false);
  for (const card of game.explorationCatalog.archived.slice(0, 240))
    game.run(
      'INSERT OR IGNORE INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      a.player,
      card.id,
      Date.now() - card.number,
    );
  await command('Page.reload');
  await exists('.village-hero');
  assert.equal(game.all('SELECT * FROM explore_cards WHERE player_id=?', a.player).length, 241);
  await tap('.sidebar .nav-item[data-view=cards]', false);
  await exists('.collection-heading');
  await tap('[data-action=collection-scope][data-filter=archive]', false);
  assert.equal(await evaluate('document.querySelectorAll(".card-button").length'), 24);
  await tap('[data-action=collection-page][data-page="1"]', false);
  assert(
    (await evaluate('document.querySelector("#collection-results").textContent')).includes('25~48'),
  );
  report.completed.push('240 archived owned cards remain separate and paginated at 24 per page');
  const abandonedDaily = game.openDaily(b.player);
  game.abandonEncounter(b.player, abandonedDaily.id);
  for (let i = 0; i < 3; i++) {
    let failure = game.openNode(b.player, 'harbor', 'bronze', 0);
    const failureQ = JSON.parse(game.encounter(b.player, failure.id).question_json);
    failure = game.answerEncounter(b.player, failure.id, 0, (failureQ.correct + 1) % 4);
    if (i < 2) game.revealEncounter(b.player, failure.id);
  }
  assert.equal(game.lives(b.player).available, 0);
  await switchUser(b);
  await screen(320, 740, true);
  await command('Page.navigate', { url: base + '/#home' });
  await exists('.village-hero [data-action=resume]');
  await tap('[data-action=resume]');
  await exists('#feedback-heading');
  const zeroE = game.currentEncounter(b.player),
    zeroQ = JSON.parse(zeroE.question_json);
  await tap('.choice[data-choice="' + zeroQ.correct + '"]');
  await exists('.single-result');
  assert.equal(game.lives(b.player).available, 0);
  await screen(844, 390, true);
  await shot('17-landscape-result');
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 844);
  report.completed.push(
    '844×390 landscape result stays scrollable without a sticky action panel covering the viewport',
  );
  await screen(320, 740, true);
  await tap('[data-action=finish][data-next=islands]');
  await exists('.walking-map');
  assert.equal(
    await evaluate('document.querySelectorAll(".question-node:not(:disabled)").length'),
    0,
  );
  await shot('14-zero-lives-320');
  report.completed.push(
    'zero lives still permits protected hint/card and blocks all new map encounters',
  );
  await tap('.sidebar .nav-item[data-view=home]');
  await exists('.village-hero');
  assert.equal(
    await evaluate('document.querySelector(".village-hero [data-action=daily]").disabled'),
    true,
  );
  await tap('.sidebar .nav-item[data-view=cards]');
  await exists('.collection-heading');
  await screen(390, 844, true);
  await evaluate(`(() => {
    const sizes=[...document.querySelectorAll('#app *')].map(element=>({element,size:parseFloat(getComputedStyle(element).fontSize),line:parseFloat(getComputedStyle(element).lineHeight)}));
    for(const {element,size,line} of sizes){element.style.fontSize=(size*2)+'px';if(Number.isFinite(line))element.style.lineHeight=(line*2)+'px';}
  })()`);
  await shot('16-text-200-390');
  report.largeText = await evaluate(
    '({width:innerWidth,document:document.documentElement.scrollWidth,clipped:[...document.querySelectorAll(".button,.nav-item,.filter,.topbar,.collectible-top,.card-button")].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+2).map(e=>({class:e.className,text:e.textContent.trim().slice(0,40),overflow:e.scrollWidth-e.clientWidth})),outside:[...document.querySelectorAll(".topbar > *")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<0||r.right>innerWidth)}).map(e=>e.className)})',
  );
  assert(
    report.largeText.document <= 390,
    'large text horizontal overflow: ' + JSON.stringify(report.largeText),
  );
  assert.equal(report.largeText.clipped.length, 0, 'large text clipping');
  assert.equal(report.largeText.outside.length, 0, 'large text header bounds');
  report.completed.push('200% text simulation: reflowed header/menu/cards, no horizontal clipping');
  const completeToken = randomBytes(32).toString('hex'),
    completePlayer = game.identify(completeToken);
  game.setAvatar(completePlayer, 'male', 'harbor');
  const bronze = game.explorationCatalog.active.filter((card) => card.difficulty === 'bronze');
  for (const card of bronze)
    game.run(
      'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      completePlayer,
      card.id,
      Date.now(),
    );
  await switchUser({ token: completeToken });
  await screen(390, 844, true);
  await command('Page.navigate', { url: base + '/?qa=complete#home' });
  await until(
    () =>
      evaluate('document.querySelector(".today-panel h1")?.textContent.includes("모두 모았어요")'),
    'difficulty completed home',
  );
  assert.equal(await evaluate('document.querySelector(".today-primary").dataset.view'), 'cards');
  await shot('20-difficulty-complete-390');
  await tap('[data-action=preferences]');
  await tap('[data-action=difficulty][data-difficulty=silver]');
  await until(
    () => evaluate('!!document.querySelector(".village-hero [data-action=daily]:not(:disabled)")'),
    'other difficulty still available',
  );
  assert.equal(game.settings(completePlayer).difficulty, 'silver');
  report.completed.push(
    'completed difficulty gives a truthful home CTA and keeps other grades selectable',
  );
  const recoverToken = randomBytes(32).toString('hex'),
    recoverPlayer = game.identify(recoverToken);
  game.setAvatar(recoverPlayer, 'female', 'harbor');
  for (const card of bronze.slice(1))
    game.run(
      'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      recoverPlayer,
      card.id,
      Date.now(),
    );
  let pending = game.openNode(recoverPlayer, 'harbor', 'bronze', 0);
  const pendingQ = JSON.parse(game.encounter(recoverPlayer, pending.id).question_json);
  pending = game.answerEncounter(recoverPlayer, pending.id, 0, (pendingQ.correct + 1) % 4);
  game.revealEncounter(recoverPlayer, pending.id);
  // Only this in-memory UI fixture shortens the timestamp; core tests enforce the full 10 minutes.
  game.run('UPDATE explore_encounters SET retry_at=? WHERE id=?', Date.now() + 3500, pending.id);
  await switchUser({ token: recoverToken });
  await command('Page.navigate', { url: base + '/?qa=recovery#home' });
  await until(
    () => evaluate('document.querySelector(".today-panel h1")?.textContent.includes("기다리는")'),
    'recovery waiting home',
  );
  await shot('21-recovery-wait-390');
  await until(
    () => evaluate('!!document.querySelector(".village-hero [data-action=daily]:not(:disabled)")'),
    'recovery boundary refresh',
  );
  await shot('22-recovery-ready-390');
  report.completed.push(
    'home re-reads server state once recovery becomes ready; complete and waiting states stay distinct',
  );
  await switchUser(a);
  await command('Page.navigate', { url: base + '/?qa=record-key#wardrobe' });
  await exists('.sidebar .nav-item[data-view=cards]');
  await tap('.sidebar .nav-item[data-view=cards]');
  const privateHistory = await command('Page.getNavigationHistory');
  const privateEntryId = privateHistory.entries[privateHistory.currentIndex].id;
  await tap('.card-button[data-card="' + q.id + '"]');
  await exists('#card-note-input');
  await tap('#card-note-input');
  const privateDraft = '이전 기록에서 쓰던 비공개 초안';
  await command('Input.insertText', { text: privateDraft });
  const initialScope = await evaluate('history.state.recordScope');
  game.run(
    'INSERT OR IGNORE INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
    b.player,
    q.id,
    Date.now(),
  );
  game.updateJournal(b.player, q.id, { note: '다른 기록의 메모', revision: 0 });
  await switchUser(b);
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await until(
    () =>
      evaluate(
        '!document.querySelector("#detail").open && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'changed identity drops stale detail',
  );
  assert.notEqual(await evaluate('history.state.recordScope'), initialScope);
  assert.equal(
    await evaluate('document.body.textContent.includes(' + JSON.stringify(privateDraft) + ')'),
    false,
  );
  await tap('.sidebar .nav-item[data-view=cards]');
  await tap('.card-button[data-card="' + q.id + '"]');
  await exists('#card-note-input');
  assert.equal(
    await evaluate('document.querySelector("#card-note-input").value'),
    '다른 기록의 메모',
    'old draft never enters another player with the same card',
  );
  await tap('#detail > form button');
  await until(() => evaluate('!history.state?.modal'), 'other record reader closed');
  await command('Page.navigateToHistoryEntry', { entryId: privateEntryId });
  await until(
    () =>
      evaluate(
        'location.hash==="#home" && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'history from previous record is discarded',
  );
  assert.equal(
    await evaluate('document.body.textContent.includes(' + JSON.stringify(privateDraft) + ')'),
    false,
  );
  await command('Page.navigate', { url: base + '/?qa=stale#encounter/' + e.id });
  await exists('.village-hero');
  assert.equal(
    await evaluate('location.hash'),
    '#home',
    'stale private encounter route recovers to home',
  );
  await switchUser(a);
  await command('Page.navigate', { url: base + '/?qa=record-key#wardrobe' });
  report.completed.push(
    'shared-browser record changes discard former private drafts, isolate the same owned card and recover stale private routes without exposing old content',
  );
  await exists('.record-settings [data-action=service-info]');
  await tap('.record-settings [data-action=service-info]');
  await exists('.service-information');
  assert(
    (await evaluate('document.querySelector(".service-information").textContent')).includes(
      '인증하는 등급은 아니에요',
    ),
  );
  await shot('28-service-guide-390');
  await tap('#detail > form button');
  await until(() => evaluate('!history.state?.modal'), 'guide closed');
  const featureSnapshot = {
    player: game.player(a.player),
    lives: game.lives(a.player),
    ledger: game.all('SELECT * FROM ledger WHERE player_id=?', a.player),
    encounters: game.all('SELECT * FROM explore_encounters WHERE player_id=?', a.player),
  };
  await tap('.sidebar .nav-item[data-view=home]');
  await exists('.trail-home [data-action=trail-open]');
  await shot('40-home-journey-390');
  await tap('.trail-home [data-action=trail-open]');
  await exists('.trail-detail');
  const chosenTrail = await evaluate('history.state.modal.trailId');
  await tap('[data-action=trail-select]');
  await until(
    () =>
      evaluate(
        'document.querySelector("[data-action=trail-select]")?.getAttribute("aria-pressed")==="true" && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'personal trail saved',
  );
  assert.equal(game.explorationState(a.player).trailPreference, chosenTrail);
  await reloadPage();
  await exists('.trail-detail [data-action=trail-select][aria-pressed=true]');
  await tap('[data-action=trail-select]');
  await until(
    () =>
      evaluate(
        'document.querySelector("[data-action=trail-select]")?.getAttribute("aria-pressed")==="false" && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'personal trail cleared',
  );
  assert.equal(game.explorationState(a.player).trailPreference, null);
  await tap('[data-action=trail-select]');
  await until(
    () =>
      evaluate(
        'document.querySelector("[data-action=trail-select]")?.getAttribute("aria-pressed")==="true" && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'personal trail selected again',
  );
  assert.equal(
    await evaluate('document.querySelector(".trail-home [data-action=trail-open]").dataset.trail'),
    chosenTrail,
  );
  const trailIcons = await evaluate(
    '[...document.querySelectorAll(".trail-owned-card > .icon")].map(i=>({width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height}))',
  );
  assert(
    trailIcons.every((i) => i.width <= 22 && i.height <= 22),
    'trail arrows retain icon dimensions',
  );
  await shot('41-trail-detail-390');
  await screen(320, 740, true);
  await shot('42-trail-detail-320');
  await screen(390, 844, true);
  await tap('[data-action=trail-map]');
  await until(
    () =>
      evaluate(
        '!document.querySelector("#detail").open && !!document.querySelector(".walking-map") && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'trail leads to a map, not a new question',
  );
  assert.equal(await evaluate('document.activeElement?.dataset.action'), 'node');
  await tap('.sidebar .nav-item[data-view=cards]');
  await exists('.collection-trail-link');
  await tap('[data-action=trails-open]');
  await exists('.trail-library-grid');
  assert.equal(
    await evaluate('document.querySelectorAll(".trail-tile").length'),
    game.explorationState(a.player).trails.length,
  );
  await shot('43-all-trails-390');
  await tap('.trail-tile[data-action=trail-open]');
  await exists('.trail-detail');
  await command('Runtime.evaluate', { expression: 'history.back()' });
  await exists('.trail-library-grid');
  await tap('#detail > form button');
  await until(
    () =>
      evaluate(
        '!history.state?.modal && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'trail library closed',
  );
  await tap('[data-action=ownership-filter][data-filter=noted]');
  await exists('.collection-quick-filters [aria-pressed=true]');
  assert(await evaluate('document.querySelectorAll(".card-button").length > 0'));
  await tap('[data-action=explore-card][data-card="' + q.id + '"]');
  await exists('#card-note-input');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'reader tools ready',
  );
  await tap('.reading-preferences > summary');
  await tap('[data-action=reading-size][data-size=larger]');
  assert.equal(await evaluate('document.documentElement.dataset.readingSize'), 'larger');
  assert(
    (await evaluate(
      'parseFloat(getComputedStyle(document.querySelector(".reader-definition")).fontSize)',
    )) >= 22,
  );
  assert(
    await evaluate(
      'document.querySelector("#detail > form").getBoundingClientRect().width > document.querySelector("#detail").clientWidth * .8',
    ),
    'close toolbar spans the reader instead of floating over one line',
  );
  await shot('44-reader-large-text-390');
  await reloadPage();
  await exists('.knowledge-reader');
  assert.equal(await evaluate('document.documentElement.dataset.readingSize'), 'larger');
  await tap('.reading-preferences > summary');
  await tap('[data-action=reading-size][data-size=standard]');
  await tap('#card-note-input');
  await command('Input.insertText', { text: ' 공유하지 않을 도구 초안' });
  const toolDraft = await evaluate('document.querySelector("#card-note-input").value');
  await tap('[data-action=card-compare]');
  await exists('.ct-picker');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'comparison picker ready',
  );
  await shot('45-compare-picker-390');
  await tap('[data-action=compare-with]');
  await exists('.ct-comparison');
  assert(
    await evaluate(
      '[...document.querySelectorAll(".ct-pair-heads img")].every(i=>i.getBoundingClientRect().height<=110)',
    ),
    'comparison keeps illustrations secondary to definitions',
  );
  await shot('46-card-comparison-390');
  assert.equal(
    await evaluate(
      'document.querySelector(".ct-comparison").textContent.includes(' +
        JSON.stringify(toolDraft) +
        ')',
    ),
    false,
    'comparison does not contain personal notes',
  );
  await screen(320, 740, true);
  await shot('47-card-comparison-320');
  await screen(390, 844, true);
  await command('Runtime.evaluate', { expression: 'history.back()' });
  await exists('.ct-picker');
  await command('Runtime.evaluate', { expression: 'history.back()' });
  await exists('.knowledge-reader');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'reader restored from comparison',
  );
  assert.equal(await evaluate('document.querySelector("#card-note-input").value'), toolDraft);
  await tap('[data-action=card-postcard]');
  await exists('.ct-postcard');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'postcard view ready',
  );
  await tap('[data-action=postcard-generate]');
  await until(
    () => evaluate('document.querySelector(".ct-generated-postcard")?.naturalWidth === 1080'),
    'real generated PNG preview loads with CSP',
  );
  assert.equal(
    await evaluate('document.querySelector(".ct-generated-postcard").naturalHeight'),
    1440,
  );
  assert.equal(
    await evaluate(
      'document.querySelector(".ct-postcard").textContent.includes(' +
        JSON.stringify(toolDraft) +
        ')',
    ),
    false,
  );
  await shot('48-postcard-ready-390');
  await screen(320, 740, true);
  await shot('49-postcard-ready-320');
  await screen(390, 844, true);
  const downloadFolder = await mkdtemp(join(out, 'downloads-'));
  await command(
    'Browser.setDownloadBehavior',
    { behavior: 'allow', downloadPath: downloadFolder, eventsEnabled: true },
    false,
  );
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'postcard is ready for an explicit download click',
  );
  const dialogsBeforeDownload = (report.javascriptDialogs ?? []).length;
  await evaluate(`document.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action) window.__qaExportClick = { action, trusted: event.isTrusted, busy: document.querySelector('#app').hasAttribute('aria-busy') };
  }, { capture: true, once: true });`);
  await tap('[data-action=postcard-download]');
  report.exportClick = await evaluate('window.__qaExportClick ?? null');
  assert.equal(
    report.exportClick?.action,
    'postcard-download',
    'the rendered export control receives the tap',
  );
  await until(() => report.postcardDownload === 'completed', 'PNG download completes');
  assert.equal(
    (report.javascriptDialogs ?? []).length,
    dialogsBeforeDownload,
    'image export does not ask to leave the unsaved note',
  );
  const pngFile = (await readdir(downloadFolder)).find((name) => name.endsWith('.png'));
  assert(pngFile, 'PNG file exists');
  const png = await readFile(join(downloadFolder, pngFile));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1440);
  report.postcardImage = { width: 1080, height: 1440, bytes: png.length };
  await tap('#detail [data-action=explore-card][data-card="' + q.id + '"]');
  await exists('.knowledge-reader');
  assert.equal(await evaluate('document.querySelector("#card-note-input").value'), toolDraft);
  await tap('[data-action=discard-note]');
  assert.equal(await evaluate('document.querySelector("#card-note-input").value'), draft);
  assert.deepEqual(
    {
      player: game.player(a.player),
      lives: game.lives(a.player),
      ledger: game.all('SELECT * FROM ledger WHERE player_id=?', a.player),
      encounters: game.all('SELECT * FROM explore_encounters WHERE player_id=?', a.player),
    },
    featureSnapshot,
    'trails, reading, comparison and postcard never grant rewards or consume lives',
  );
  report.completed.push(
    'knowledge trails: home, current editorial collections, hidden slots, mobile detail, browser back and region/difficulty map handoff without new encounter',
  );
  report.completed.push(
    'personal knowledge goal selects, clears, survives reload and stays owner-scoped without changing daily assignment or rewards',
  );
  report.completed.push(
    'personal-note filter and remembered reading size: large text renders, reload preserves size and draft, standard size restores',
  );
  report.completed.push(
    'owned two-card comparison: 390/320px, browser back to picker/reader, private notes omitted and no reward/life changes',
  );
  report.completed.push(
    'knowledge postcard: real 1080x1440 canvas PNG preview and completed file download, 390/320px, no private notes or reward changes',
  );
  // A separate synthetic owner holds two editorial neighbors and private notes.
  const notesToken = randomBytes(32).toString('hex');
  const notesPlayer = game.identify(notesToken);
  game.setAvatar(notesPlayer, 'female', 'harbor');
  const linked = ['단위가격', '슈링크플레이션'].map((title) =>
    game.explorationCatalog.active.find((c) => c.title === title),
  );
  for (const card of linked)
    game.run(
      'INSERT INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      notesPlayer,
      card.id,
      game.now(),
    );
  const privateNote = '노트에만 남기는 장보기 생각 <img src=x onerror=alert(1)>';
  game.updateJournal(notesPlayer, linked[0].id, { note: privateNote, revision: 0 });
  game.updateJournal(notesPlayer, linked[1].id, { note: '포장과 양을 함께 살펴보기', revision: 0 });
  const noteEconomy = {
    player: game.player(notesPlayer),
    ledger: game.all('SELECT * FROM ledger WHERE player_id=?', notesPlayer),
    lives: game.lives(notesPlayer),
  };
  await switchUser({ token: notesToken });
  await command('Page.navigate', { url: base + '/?qa=notebook#cards' });
  await exists('[data-action=collection-sort]');
  await tap('[data-action=collection-sort]');
  assert.equal(await evaluate('history.state.collectionSort'), 'name');
  await reloadPage();
  await exists('[data-action=collection-sort][data-sort=recent]');
  await shot('50-library-name-order-390');
  await tap('[data-action=explore-card][data-card="' + linked[0].id + '"]');
  await exists('.knowledge-connections .kc-card');
  await evaluate(
    'document.querySelector(".knowledge-connections").scrollIntoView({block: "center"})',
  );
  await shot('51-related-knowledge-390');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'related reader settled',
  );
  await tap('.knowledge-connections [data-action=compare-with]');
  await exists('.ct-comparison');
  assert(
    await evaluate(
      'document.querySelector(".ct-comparison").textContent.includes("슈링크플레이션")',
    ),
  );
  await tap('#detail > form button');
  await until(
    () =>
      evaluate(
        '!history.state?.modal && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'comparison closed',
  );
  await tap('[data-action=notebook-open]');
  await exists('.kn-notebook');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'notebook loaded',
  );
  assert.equal(await evaluate('document.querySelectorAll(".kn-entry").length'), 2);
  assert.equal(await evaluate('document.querySelector(".kn-notebook img[src=x]")'), null);
  await shot('52-private-notebook-390');
  await tap('#knowledge-note-query');
  await command('Input.insertText', { text: '노트에만' });
  await tap('[data-notebook-search] button[type=submit]');
  await until(
    () =>
      evaluate(
        'document.querySelectorAll(".kn-entry").length===1 && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'private note search filters',
  );
  assert.equal(await evaluate('JSON.stringify(history.state).includes("노트에만")'), false);
  await screen(320, 740, true);
  await shot('53-private-notebook-320');
  await screen(390, 844, true);
  await tap('.kn-card-link');
  await exists('.knowledge-reader');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'notebook card ready',
  );
  await command('Runtime.evaluate', { expression: 'history.back()' });
  await exists('.kn-notebook');
  await until(
    () =>
      evaluate(
        'document.querySelectorAll(".kn-entry").length===1 && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'notebook query restored only from memory',
  );
  assert.equal(await evaluate('document.querySelector("#knowledge-note-query").value'), '노트에만');
  report.postcardDownload = null;
  await tap('[data-action=notebook-download]');
  await until(() => report.postcardDownload === 'completed', 'private TXT download completes');
  const txtFile = (await readdir(downloadFolder)).find((name) => name.endsWith('.txt'));
  assert(txtFile);
  const notebookText = await readFile(join(downloadFolder, txtFile), 'utf8');
  assert(notebookText.includes(privateNote));
  assert(!notebookText.includes('포장과 양을 함께 살펴보기'));
  assert(!notebookText.includes(notesPlayer));
  report.notebookExport = {
    filteredEntries: 1,
    completed: true,
    containsOnlySyntheticPrivateNotes: true,
  };
  assert.deepEqual(
    {
      player: game.player(notesPlayer),
      ledger: game.all('SELECT * FROM ledger WHERE player_id=?', notesPlayer),
      lives: game.lives(notesPlayer),
    },
    noteEconomy,
  );
  // Edit the current filtered note without navigating through its card first.
  await tap('[data-action=notebook-edit][data-card="' + linked[0].id + '"]');
  await exists('[data-notebook-note-input]');
  const revisedNote = '노트에만 남긴 생각을 바로 수정했어요.';
  await tap('[data-notebook-note-input]');
  await evaluate('document.querySelector("[data-notebook-note-input]").select()');
  await command('Input.insertText', { text: revisedNote });
  await tap('[data-notebook-note] button[type=submit]');
  await until(
    () =>
      evaluate(
        'history.state?.modal?.kind==="notebook" && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'inline note save returns to one existing list',
  );
  assert.equal(game.collectedDetail(notesPlayer, linked[0].id).journal.note, revisedNote);
  assert.equal(await evaluate('document.querySelector("#knowledge-note-query").value'), '노트에만');
  await shot('64-inline-note-saved-390');
  await tap('#detail > form button');
  await until(
    () => evaluate('!history.state?.modal && !document.querySelector("#detail").open'),
    'one close leaves saved notebook',
  );
  await tap('[data-action=notebook-open]');
  await exists('.kn-entry');
  await tap('[data-action=notebook-edit][data-card="' + linked[0].id + '"]');
  await exists('[data-notebook-note-input]');
  const conflictDraft = '가상 노트 수정 충돌 초안. 노트에만 남겨요.';
  await tap('[data-notebook-note-input]');
  await evaluate('document.querySelector("[data-notebook-note-input]").select()');
  await command('Input.insertText', { text: conflictDraft });
  const currentInline = game.collectedDetail(notesPlayer, linked[0].id).journal;
  game.updateJournal(notesPlayer, linked[0].id, {
    note: '다른 가상 기기의 최신 메모',
    revision: currentInline.revision,
  });
  await tap('[data-notebook-note] button[type=submit]');
  await exists('.kn-conflict');
  assert.equal(
    await evaluate('document.querySelector("[data-notebook-note-input]").value'),
    conflictDraft,
  );
  assert.equal(
    game.collectedDetail(notesPlayer, linked[0].id).journal.note,
    '다른 가상 기기의 최신 메모',
  );
  await evaluate('document.querySelector(".kn-conflict").scrollIntoView({block:"center"})');
  await shot('65-inline-note-conflict-390');
  await tap('[data-action=notebook-accept-latest]');
  await tap('[data-notebook-note] button[type=submit]');
  await until(
    () =>
      evaluate(
        'history.state?.modal?.kind==="notebook" && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'explicitly reviewed inline conflict saved',
  );
  assert.equal(game.collectedDetail(notesPlayer, linked[0].id).journal.note, conflictDraft);
  await tap('[data-action=notebook-edit][data-card="' + linked[0].id + '"]');
  await exists('[data-notebook-note-input]');
  const protectedDraft = '이 초안은 다른 연결에 쓰이면 안 돼요.';
  await tap('[data-notebook-note-input]');
  await evaluate('document.querySelector("[data-notebook-note-input]").select()');
  await command('Input.insertText', { text: protectedDraft });
  game.run(
    'INSERT OR IGNORE INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
    b.player,
    linked[0].id,
    game.now(),
  );
  const bInline = game.collectedDetail(b.player, linked[0].id).journal;
  game.updateJournal(b.player, linked[0].id, {
    note: '다른 소유자의 보호된 합성 메모',
    revision: bInline.revision,
  });
  const bProtected = game.collectedDetail(b.player, linked[0].id).journal;
  const rejectedBefore = journalResponses.filter((item) => item.status === 409).length;
  await switchUser(b);
  await tap('[data-notebook-note] button[type=submit]');
  await until(
    () => journalResponses.filter((item) => item.status === 409).length === rejectedBefore + 1,
    'changed cookie rejects old-scope write with 409',
  );
  await exists('.village-hero');
  assert.deepEqual(game.collectedDetail(b.player, linked[0].id).journal, bProtected);
  assert.equal(
    await evaluate('document.body.textContent.includes(' + JSON.stringify(protectedDraft) + ')'),
    false,
  );
  assert(journalResponses.at(-1).scopeHeaderPresent);
  report.recordWriteBoundary = {
    oldScopeWriteStatus: 409,
    ownerBUnchanged: true,
    scopeHeaderPresent: true,
  };
  report.completed.push(
    'inline notebook: filtered edit saves, single close returns, revision conflict preserves draft, explicit review and changed-cookie 409 prevent cross-record writes',
  );
  await switchUser(b);
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await exists('.village-hero');
  assert.equal(
    await evaluate('document.body.textContent.includes("노트에만")'),
    false,
    'another record clears old private notebook',
  );
  await tap('.sidebar .nav-item[data-view=cards]');
  await tap('[data-action=notebook-open]');
  await exists('.kn-notebook');
  assert.equal(
    await evaluate('document.querySelectorAll(".kn-entry").length'),
    game.notebook(b.player).entries.length,
  );
  assert.equal(
    await evaluate('document.querySelector(".kn-notebook").textContent.includes("노트에만")'),
    false,
  );
  const emptyNotebookToken = randomBytes(32).toString('hex');
  const emptyNotebookPlayer = game.identify(emptyNotebookToken);
  game.setAvatar(emptyNotebookPlayer, 'male', 'civic');
  await switchUser({ token: emptyNotebookToken });
  await command('Page.navigate', { url: base + '/?qa=empty-notebook#cards' });
  await exists('[data-action=notebook-open]');
  await tap('[data-action=notebook-open]');
  await exists('.kn-empty');
  assert.equal(await evaluate('document.querySelectorAll(".kn-entry").length'), 0);
  report.completed.push(
    'library ordering: Korean name toggle, owned-first default, history/reload preserve chosen order',
  );
  report.completed.push(
    'owned knowledge connections lead directly to a meaningful two-card comparison without rewards',
  );
  report.completed.push(
    'private notebook: escaped notes, search never enters history, reader Back preserves search, filtered TXT download and account change isolation',
  );
  // New historical discovery uses a fresh synthetic record and the actual node/answer UI.
  const historyToken = randomBytes(32).toString('hex');
  const historyPlayer = game.identify(historyToken);
  game.setAvatar(historyPlayer, 'female', 'history');
  await switchUser({ token: historyToken });
  await command('Page.navigate', { url: base + '/?qa=joseon#islands' });
  await exists('.walking-map.history');
  assert.equal(await evaluate('document.querySelectorAll(".island-tabs button").length'), 4);
  await screen(320, 740, true);
  await shot('66-joseon-map-320');
  const islandTabs = await evaluate(
    '[...document.querySelectorAll(".island-tabs button")].map(button=>{const r=button.getBoundingClientRect();return {width:r.width,height:r.height,top:r.top}})',
  );
  assert(islandTabs.every((rect) => rect.width >= 44 && rect.height >= 44));
  assert.equal(
    new Set(islandTabs.map((rect) => rect.top)).size,
    2,
    'four islands form two readable rows',
  );
  await screen(390, 844, true);
  await tap('.question-node[data-region=history][data-node="0"]');
  await exists('.question-panel .choice');
  const historicalEncounter = game.currentEncounter(historyPlayer);
  const historicalQuestion = JSON.parse(historicalEncounter.question_json);
  assert.equal(historicalQuestion.regionId, 'history');
  await shot('67-joseon-question-390');
  await tap('.choice[data-choice="' + historicalQuestion.correct + '"]');
  await exists('.single-result');
  assert.equal(game.player(historyPlayer).points, 25);
  assert.equal(game.lives(historyPlayer).available, 3);
  assert(game.ownedCard(historyPlayer, historicalQuestion.id));
  await shot('68-joseon-card-390');
  await tap('[data-action=finish][data-next=cards]');
  await exists('.card-button[data-card="' + historicalQuestion.id + '"]');
  report.completed.push(
    'Joseon: four readable island choices, history node walk, themed question, one earned card and unchanged 25P/3-life rule',
  );

  // Directly-owned fixture cards unlock completed-sheet states. These 30 cards are seeded,
  // not earned through gameplay, and every memo below is synthetic.
  const sheetCards = game.explorationCatalog.active.filter((card) => card.regionId === 'harbor');
  const sheetPrivateNote = 'PRIVATE_CANVAS_NOTE_가상개인메모';
  for (const card of sheetCards)
    game.run(
      'INSERT OR IGNORE INTO explore_cards(player_id,card_id,acquired_at,assisted) VALUES(?,?,?,0)',
      historyPlayer,
      card.id,
      game.now() - 3 * 86_400_000,
    );
  game.updateJournal(historyPlayer, sheetCards[0].id, { note: sheetPrivateNote, revision: 0 });
  const sheetSnapshot = {
    player: game.player(historyPlayer),
    lives: game.lives(historyPlayer),
    ledger: game.all('SELECT * FROM ledger WHERE player_id=?', historyPlayer),
    encounters: game.all('SELECT * FROM explore_encounters WHERE player_id=?', historyPlayer),
  };
  report.syntheticFixtures = {
    directlySeededSheetCards: sheetCards.length,
    seededPrivateNotes: 1,
    historicalCardsEarnedThroughUi: 1,
    actualUserDatabase: false,
  };
  await command('Page.navigate', { url: base + '/?qa=sheets#cards' });
  await exists('[data-action=qa-curation-open]');
  await evaluate(`(()=>{
    window.__qaSheetText=[]; window.__qaSheetUrls={created:[],revoked:[]};
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__qaSheetText.push(String(text));return fill.call(this,text,...args);};
    const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
    URL.createObjectURL=blob=>{const value=create(blob);window.__qaSheetUrls.created.push(value);return value;};
    URL.revokeObjectURL=value=>{window.__qaSheetUrls.revoked.push(value);return revoke(value);};
  })()`);
  await tap('[data-action=qa-curation-open]');
  await exists('.qa-curation-card');
  for (let index = 0; index < 3; index++) {
    const cardId = await evaluate(
      'document.querySelectorAll(".qa-curation-card")[' + index + '].dataset.card',
    );
    await tap('.qa-curation-card[data-card="' + cardId + '"]');
  }
  await tap('[data-action=qa-image-generate]');
  await until(
    () => evaluate('document.querySelector(".qa-sheet-preview img")?.naturalWidth===1080'),
    'curation real PNG preview',
  );
  assert.equal(
    await evaluate('document.querySelector(".qa-sheet-preview img").naturalHeight'),
    1440,
  );
  await evaluate('document.querySelector(".qa-sheet-preview").scrollIntoView({block:"center"})');
  await shot('69-curation-png-390');
  const filesBeforeThree = new Set(await readdir(downloadFolder));
  report.postcardDownload = null;
  await tap('[data-action=qa-image-download]');
  await until(() => report.postcardDownload === 'completed', 'three-card PNG download');
  const threeFile = (await readdir(downloadFolder)).find(
    (file) => file.endsWith('.png') && !filesBeforeThree.has(file),
  );
  assert(threeFile);
  const threePng = await readFile(join(downloadFolder, threeFile));
  assert.equal(threePng.readUInt32BE(16), 1080);
  assert.equal(threePng.readUInt32BE(20), 1440);
  await writeFile(join(out, 'curation-public-1080x1440.png'), threePng);
  const threePreview = await evaluate('document.querySelector(".qa-sheet-preview img").src');
  await tap('#detail > form button');
  await until(() => evaluate('!history.state?.modal'), 'curation closed');
  assert(
    await evaluate('window.__qaSheetUrls.revoked.includes(' + JSON.stringify(threePreview) + ')'),
  );

  const completeTrail = game
    .explorationState(historyPlayer)
    .trails.find((trail) => trail.status === 'complete');
  assert(completeTrail && completeTrail.cards.length === 6);
  await tap('[data-action=trails-open]');
  await exists('.trail-library-grid');
  await tap('.trail-tile[data-trail="' + completeTrail.id + '"]');
  await exists('[data-action=qa-trail-postcard]');
  await tap('[data-action=qa-trail-postcard]');
  await exists('.qa-sheet');
  await tap('[data-action=qa-image-generate]');
  await until(
    () => evaluate('document.querySelector(".qa-sheet-preview img")?.naturalHeight===1920'),
    'completed-trail real PNG preview',
  );
  await shot('70-completed-trail-png-390');
  const filesBeforeSix = new Set(await readdir(downloadFolder));
  report.postcardDownload = null;
  await tap('[data-action=qa-image-download]');
  await until(() => report.postcardDownload === 'completed', 'six-card PNG download');
  const sixFile = (await readdir(downloadFolder)).find(
    (file) => file.endsWith('.png') && !filesBeforeSix.has(file),
  );
  assert(sixFile);
  const sixPng = await readFile(join(downloadFolder, sixFile));
  assert.equal(sixPng.readUInt32BE(16), 1080);
  assert.equal(sixPng.readUInt32BE(20), 1920);
  await writeFile(join(out, 'complete-trail-public-1080x1920.png'), sixPng);
  assert.equal(
    await evaluate(
      'window.__qaSheetText.some(text=>text.includes(' + JSON.stringify(sheetPrivateNote) + '))',
    ),
    false,
  );
  assert.equal(
    await evaluate(
      'document.querySelector(".qa-sheet").textContent.includes(' +
        JSON.stringify(sheetPrivateNote) +
        ')',
    ),
    false,
  );
  const sixPreview = await evaluate('document.querySelector(".qa-sheet-preview img").src');
  await tap('#detail > form button');
  await exists('.trail-detail');
  assert(
    await evaluate('window.__qaSheetUrls.revoked.includes(' + JSON.stringify(sixPreview) + ')'),
  );
  await tap('#detail > form button');
  await exists('.trail-library-grid');
  await tap('#detail > form button');
  await until(() => evaluate('!history.state?.modal'), 'completed trail hierarchy closed');
  report.knowledgeSheets = {
    threeCards: {
      width: 1080,
      height: 1440,
      bytes: threePng.length,
      file: 'curation-public-1080x1440.png',
    },
    completedSixCards: {
      width: 1080,
      height: 1920,
      bytes: sixPng.length,
      file: 'complete-trail-public-1080x1920.png',
    },
    privateMemoDrawn: false,
    previewsRevokedOnClose: true,
  };
  await tap('.card-button[data-card="' + historicalQuestion.id + '"]');
  await exists('.knowledge-reader');
  await evaluate(
    'Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:()=>Promise.reject(new DOMException("Synthetic permission denial","NotAllowedError"))}})',
  );
  await tap('[data-action=qa-definition-copy]');
  await exists('#qa-definition-copy');
  assert(
    (await evaluate('document.querySelector("#qa-definition-copy").value')).includes(
      historicalQuestion.title,
    ),
  );
  assert.equal(
    await evaluate(
      'document.querySelector("#qa-definition-copy").value.includes(' +
        JSON.stringify(sheetPrivateNote) +
        ')',
    ),
    false,
  );
  await shot('71-copy-fallback-390');
  await tap('#detail > form button');
  await exists('.knowledge-reader');
  assert.equal(await evaluate('history.state.modal.cardId'), historicalQuestion.id);
  await tap('#detail > form button');
  await until(
    () => evaluate('!history.state?.modal'),
    'copy fallback returns to original reader then collection',
  );
  await tap('.sidebar .nav-item[data-view=home]');
  await exists('.knowledge-rediscovery');
  await evaluate(
    'document.querySelector(".knowledge-rediscovery").scrollIntoView({block:"center"})',
  );
  await shot('72-owned-rediscovery-390');
  await tap('[data-action=dismiss-rediscovery]');
  assert.equal(await evaluate('document.querySelector(".knowledge-rediscovery")'), null);
  assert.deepEqual(
    {
      player: game.player(historyPlayer),
      lives: game.lives(historyPlayer),
      ledger: game.all('SELECT * FROM ledger WHERE player_id=?', historyPlayer),
      encounters: game.all('SELECT * FROM explore_encounters WHERE player_id=?', historyPlayer),
    },
    sheetSnapshot,
  );
  report.completed.push(
    'real three-card and completed-six-card PNG files have correct dimensions, no private memo draw calls, revoked previews and no life/reward/attempt changes',
  );
  report.completed.push(
    'synthetic clipboard denial offers public-text fallback and Back returns to the original reader; old owned-card rediscovery is optional and unscored',
  );
  await switchUser(a);
  await command('Page.navigate', { url: base + '/?qa=features-finished#wardrobe' });
  await exists('.record-settings [data-action=about]');
  await tap('.record-settings [data-action=about]');
  await tap('[data-action=recovery-issue]');
  await tap('[data-action=confirm-recovery-issue]');
  await exists('[data-recovery-value]');
  const recordKey = await evaluate('document.querySelector("[data-recovery-value]").value');
  assert.match(recordKey, /^VRM1-[A-Za-z0-9_-]{43}$/);
  assert.equal(
    await evaluate(
      'JSON.stringify(history.state).includes(document.querySelector("[data-recovery-value]").value)',
    ),
    false,
    'recovery key never enters history',
  );
  await tap('[data-action=recovery-kept]');
  await until(
    () =>
      evaluate(
        '!document.querySelector("#detail").open && !history.state?.modal && !document.querySelector("#app").hasAttribute("aria-busy")',
      ),
    'key view and its history closed',
  );
  assert.equal(
    await evaluate('document.body.textContent.includes(' + JSON.stringify(recordKey) + ')'),
    false,
    'key removed from document after close',
  );
  await switchUser(b);
  await command('Page.navigate', { url: base + '/?qa=restore#wardrobe' });
  await exists('.record-settings [data-action=about]');
  await tap('.record-settings [data-action=about]');
  await tap('[data-action=restore-records]');
  await tap('#record-recovery-key');
  await command('Input.insertText', { text: recordKey });
  await tap('[data-record-recovery] input[name=confirm]');
  const protectedPoints = game.player(a.player).points;
  dropResponse = true;
  await command('Fetch.enable', {
    patterns: [{ urlPattern: base + '/api/records/recover', requestStage: 'Response' }],
  });
  await tap('[data-record-recovery] button[type=submit]');
  await until(
    () => evaluate('!document.querySelector("#app").hasAttribute("aria-busy")'),
    'lost recovery response settled',
  );
  await command('Fetch.disable');
  if (await evaluate('!!document.querySelector("[data-record-recovery]")'))
    await tap('[data-record-recovery] button[type=submit]');
  await exists('.village-hero');
  const cookies = await command('Network.getCookies', { urls: [base] });
  const recoveredCookie = cookies.cookies.find((cookie) => cookie.name === 'aneun_guest');
  assert.equal(
    game.identify(recoveredCookie.value, { create: false }),
    a.player,
    'same player restored after lost response',
  );
  assert.equal(
    game.identify(a.token, { create: false }),
    null,
    'old connection revoked only after proven new cookie',
  );
  assert.equal(game.player(a.player).points, protectedPoints);
  assert.equal(game.collectedDetail(a.player, q.id).journal.note, draft);
  await tap('.sidebar .nav-item[data-view=wardrobe]');
  await exists('.library-passport');
  await shot('26-records-restored-390');
  report.completed.push(
    'one-time key created without history leakage; lost restore response can reconcile or retry; same notes, cards and points; prior cookie revoked',
  );

  await until(
    () => evaluate('!!navigator.serviceWorker.controller'),
    'offline notice service worker controls page',
  );
  const cached = await evaluate(
    '(async()=>{const result={};for(const name of await caches.keys()){const cache=await caches.open(name);result[name]=(await cache.keys()).map(r=>new URL(r.url).pathname).sort();}return result;})()',
  );
  assert.deepEqual(Object.values(cached).flat().sort(), [
    '/assets/illustrated/app-icon-192.png',
    '/offline.css',
    '/offline.html',
    '/offline.js',
  ]);
  const normalHandlers = server.listeners('request');
  server.removeAllListeners('request');
  const disconnected = (_request, response) => response.destroy();
  server.on('request', disconnected);
  try {
    await command('Page.navigate', { url: base + '/?qa=offline#home' });
    await exists('#offline-reconnect');
    assert.equal(
      await evaluate('document.querySelector("h1").textContent'),
      '지금은 연결이 없어요',
    );
    await shot('27-offline-fallback-390', { app: false });
    assert.equal(game.player(a.player).points, protectedPoints);
  } finally {
    server.removeListener('request', disconnected);
    for (const handler of normalHandlers) server.on('request', handler);
  }
  await tap('#offline-reconnect');
  await exists('.village-hero');
  assert.equal(game.player(a.player).points, protectedPoints);
  assert.equal(game.collectedDetail(a.player, q.id).journal.note, draft);
  report.completed.push(
    'real network failure shows public-only offline notice; cache contains no API or learning records; reconnect preserves identity and rewards',
  );
  assert.equal(report.jsErrors.length, 0);
  for (const [name, audit] of Object.entries(report.accessibility)) {
    assert.deepEqual(audit.targets, [], name + ' custom controls at least 44 by 44');
    assert.deepEqual(audit.contrast, [], name + ' solid text contrast');
    assert.deepEqual(audit.unnamedControls, [], name + ' accessible control names');
  }
  assert.equal(report.unexpectedRequests.length, 0);
  assert.deepEqual(report.failedAssets, [], 'all requested local design assets load');
  report.status = 'PASS';
  console.log(JSON.stringify(report));
} catch (error) {
  report.status = 'FAIL';
  report.error = error.message;
  try {
    report.failureState = await evaluate(
      '({hash:location.hash,modal:history.state?.modal,active:document.activeElement?.outerHTML?.slice(0,300),dialogOpen:document.querySelector("#detail").open})',
    );
    await shot('failure');
  } catch {}
  throw error;
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(join(out, 'browser-result.json'), JSON.stringify(report, null, 2) + '\n');
  ws?.close();
  browser.kill();
  await new Promise((done) => {
    server.close(done);
    server.closeAllConnections();
  });
}
