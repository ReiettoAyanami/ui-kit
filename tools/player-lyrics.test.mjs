// The lyrics' page of the player bar in a real browser (2026-12-22: "il kit chiude la pagina al cambio brano e ripete
// scrollTo anche quando la riga resta invariata"): scrolling is layout, which the unit tests (jsdom) cannot see. Needs the
// catalog running (npm start, port 4300, or CATALOG_URL) and Chrome (CHROME, or its usual place); skipped without them.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';

const CATALOG = process.env.CATALOG_URL ?? 'http://localhost:4300';
const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path));
const PORT = 10300 + Math.floor(Math.random() * 400);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let skip = !CHROME ? 'no Chrome' : false;
if (!skip) {
  try {
    await fetch(`${CATALOG}/frame/player-bar`);
  } catch {
    skip = `the catalog is not running at ${CATALOG}`;
  }
}

let chrome;
let profile;
let send;
let socket;

before(async () => {
  if (skip) return;
  profile = mkdtempSync(join(tmpdir(), 'player-lyrics-'));
  chrome = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let pages;
  for (let i = 0; i < 50 && !pages; i++) {
    await sleep(200);
    pages = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json(), () => null);
  }
  socket = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  let id = 0;
  const waiting = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    waiting.get(message.id)?.(message);
  });
  send = (method, params = {}) =>
    new Promise((resolve) => {
      const n = ++id;
      waiting.set(n, resolve);
      socket.send(JSON.stringify({ id: n, method, params }));
    });
});

after(async () => {
  // Asked to close, Chrome ends its helpers too; killed, they may hold the profile a while longer (Windows)
  if (chrome && chrome.exitCode === null) {
    const ended = new Promise((resolve) => chrome.once('exit', resolve));
    if (socket?.readyState === 1) socket.send(JSON.stringify({ id: 0, method: 'Browser.close' }));
    else chrome.kill();
    const late = setTimeout(() => chrome.kill(), 5000);
    await ended;
    clearTimeout(late);
  }
  socket?.close();
  // A temporary folder still held says nothing about the pieces: it is left to the system
  for (let i = 0; profile && i < 40; i++) {
    try {
      rmSync(profile, { recursive: true, force: true });
      break;
    } catch {
      await sleep(250);
    }
  }
});

const evaluate = async (fn) => {
  const result = await send('Runtime.evaluate', { expression: `(${fn})()`, returnByValue: true, awaitPromise: true });
  if (result.result.exceptionDetails) throw new Error(result.result.exceptionDetails.exception?.description ?? 'evaluate failed');
  return result.result.result.value;
};
const LINE = 'document.querySelector(".verse.sung-now")?.textContent.trim() ?? null';
const press = (label) => evaluate(`() => document.querySelector('lenzi-player-bar button[aria-label="${label}"]').click()`);
const state = () =>
  evaluate(`() => {
    const layer = document.querySelector('.layer');
    const list = layer?.querySelector('.all');
    const page = layer?.querySelector('.page');
    const line = layer?.querySelector('.verse.sung-now');
    return {
      open: !!layer?.classList.contains('open'), width: page?.getBoundingClientRect().width ?? 0, seen: !!page && getComputedStyle(page).visibility === 'visible',
      verses: [...(layer?.querySelectorAll('.verse') ?? [])].map((v) => v.textContent.trim()), sung: ${LINE}, top: list?.scrollTop ?? null,
      quiet: layer?.querySelector('.verse.quiet') ? +getComputedStyle(layer.querySelector('.verse.quiet')).opacity : null,
      place: line ? (line.getBoundingClientRect().top + line.offsetHeight / 2) / innerHeight : null,
      blur: page ? getComputedStyle(page).backdropFilter : null, scrolls: window.scrolls.length, same: list === window.list,
    };
  }`);

// the ground, the fade and the icon as they were until 2026-12-23, when each cost the first opening a shader
const BEFORE = `
  lenzi-player-bar .page { background-color: color-mix(in srgb, var(--lenzi-player-tint-shown) 45%, transparent) !important;
    backdrop-filter: blur(var(--lenzi-player-lyrics-blur)) brightness(0.6) !important; }
  lenzi-player-bar .all { mask-size: auto !important; mask-image: linear-gradient(transparent, #000 72px,
    #000 calc(100% - var(--lenzi-dock-height, 100px) - 100px), transparent calc(100% - 48px)) !important; }
  lenzi-player-bar .page .ghost { color: white !important; opacity: var(--ghost-shown) !important; }`;
const shot = async () => (await send('Page.captureScreenshot', { format: 'png' })).result.data;
/** The most a pixel's channel differs between two pictures, and how much there is to see in the first (its lightest less its darkest). */
const compare = (a, b) =>
  evaluate(`async () => {
    const [a, b] = await Promise.all(${JSON.stringify([a, b])}.map(async (one) => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + one)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
      canvas.drawImage(image, 0, 0);
      return canvas.getImageData(0, 0, image.width, image.height).data;
    }));
    let most = a.length === b.length ? 0 : 255, low = 255, high = 0;
    for (let i = 0; i < a.length; i++) {
      if (i % 4 === 3) continue;
      most = Math.max(most, Math.abs(a[i] - b[i]));
      low = Math.min(low, a[i]);
      high = Math.max(high, a[i]);
    }
    return { most, seen: high - low };
  }`);

for (const width of [1000, 2560]) {
  test(`the lyrics' page looks as it did with the dearer ground, fade and icon, at ${width}`, { skip }, async () => {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.enable');
    await send('Page.navigate', { url: `${CATALOG}/frame/player-bar` });
    for (let i = 0; i < 80 && !(await evaluate(() => !!document.querySelector('lenzi-player-bar button[aria-label="Lyrics"]')).catch(() => false)); i++) await sleep(250);
    await press('Pause');
    await press('Lyrics');
    await sleep(2500);
    // nothing moves while the two are taken: no transition, and the bar (its wave, its glass) out of the picture
    await evaluate(`() => {
      const still = document.head.appendChild(document.createElement('style'));
      still.textContent = 'lenzi-player-bar * { transition: none !important; animation: none !important } lenzi-player-bar .bar { visibility: hidden !important }';
      window.before = document.head.appendChild(document.createElement('style'));
      before.media = 'not all';
      before.textContent = ${JSON.stringify(BEFORE)};
    }`);
    const both = async () => {
      const pictures = [];
      for (const media of ['not all', 'all']) {
        await evaluate(`() => new Promise((done) => { before.media = '${media}'; requestAnimationFrame(() => requestAnimationFrame(done)); })`);
        await sleep(300);
        pictures.push(await shot());
        // the first as the kit draws it, the second as it was
        assert.equal(await evaluate(() => getComputedStyle(document.querySelector('.layer .page')).backdropFilter), media === 'all' ? 'blur(40px) brightness(0.6)' : 'blur(40px)');
      }
      return compare(...pictures);
    };
    const open = await both();
    assert.ok(open.seen > 100 && open.most <= 2, `open: ${JSON.stringify(open)}`);
    // on its way: the icon half gone, what the page holds not yet there
    await evaluate(() => {
      document.querySelector('.page .ghost').style.setProperty('--ghost-shown', '0.5');
      document.querySelector('.page .content').style.opacity = '0';
    });
    const icon = await both();
    assert.ok(icon.most <= 2, `the icon: ${JSON.stringify(icon)}`);
    // the comparison sees a change: the icon whole
    const half = await shot();
    await evaluate(() => document.querySelector('.page .ghost').style.setProperty('--ghost-shown', '1'));
    await sleep(300);
    assert.ok((await compare(half, await shot())).most > 20);
  });
}

// each scroll of the lyrics' page, with the line sung then
test('the lyrics\' page: one scroll a line, none on the same line; a new song keeps it open, with its words or none', { skip }, async () => {
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.scrolls = [];
      const scrollTo = Element.prototype.scrollTo;
      Element.prototype.scrollTo = function (...args) {
        if (this.classList.contains('all')) scrolls.push([${LINE}, args[0]?.behavior]);
        return scrollTo.apply(this, args);
      };`,
  });
  await send('Page.navigate', { url: `${CATALOG}/frame/player-bar` });
  for (let i = 0; i < 80 && !(await evaluate(() => !!document.querySelector('lenzi-player-bar button[aria-label="Lyrics"]')).catch(() => false)); i++) await sleep(250);

  // the demo's clock: a second a step from 1:23; its lines at 1:24, 1:31, 1:38
  await press('Lyrics');
  await sleep(1200);
  await evaluate(() => {
    window.list = document.querySelector('.all');
    window.scrolls.length = 0;
    window.lines = new Set();
    window.steps = new Set();
    window.first = document.querySelector('.verse.sung-now').textContent.trim();
    window.watch = setInterval(() => {
      lines.add(document.querySelector('.verse.sung-now').textContent.trim());
      steps.add(document.querySelector('.time.start').textContent.trim());
    }, 50);
  });
  await sleep(9000);
  const played = await evaluate(() => {
    clearInterval(window.watch);
    return { scrolls: window.scrolls, changes: window.lines.size - 1, steps: window.steps.size };
  });
  assert.ok(played.steps >= 8, `only ${played.steps} steps of the clock`);
  assert.ok(played.changes >= 1, 'no line changed');
  assert.equal(played.scrolls.length, played.changes, JSON.stringify(played));
  assert.ok(played.scrolls.every(([, behavior]) => behavior === 'smooth'));
  const before = await state();
  assert.ok(before.top > 100 && Math.abs(before.place - 0.35) < 0.12, JSON.stringify(before));
  assert.equal(before.blur, 'blur(40px)');

  // the next song: its own words, from the top, the page never gone
  await press('Next');
  await sleep(300);
  const next = await state();
  assert.deepEqual([next.open, next.seen, next.same, next.top, next.verses.length, next.sung], [true, true, true, 0, 5, null], JSON.stringify(next));
  assert.equal(Math.round(next.width), 1280);
  assert.equal(next.verses[0], 'A pane of violet');

  // one without words: still open, said after a moment; back to one with words, and closed
  await press('Next');
  await sleep(300);
  const none = await state();
  assert.deepEqual([none.open, none.seen, none.verses, none.quiet], [true, true, ['No words for this one'], 0], JSON.stringify(none));
  // its fade to its end: a busy machine is late
  for (let i = 0; i < 50 && (await state()).quiet !== 1; i++) await sleep(100);
  assert.equal((await state()).quiet, 1);
  await press('Close lyrics');
  // back in its button, however late a busy machine is
  for (let i = 0; i < 60 && (await evaluate(() => !!document.querySelector('.layer'))); i++) await sleep(100);
  assert.deepEqual(await evaluate(() => [!!document.querySelector('.layer'), !!document.querySelector('button[aria-label="Lyrics"]')]), [false, false]);
  await press('Next');
  await sleep(300);
  assert.deepEqual(await evaluate(() => [!!document.querySelector('.layer.open'), !!document.querySelector('button[aria-label="Lyrics"]')]), [false, true]);
});
