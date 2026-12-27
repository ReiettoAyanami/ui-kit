// The page frost in a real browser (lenzi, 2026-12-21: "Il blur ci permette inoltre di ottimizzare ... quando copre lo
// schermo interamente"): it reaches the page's edges, says when it covers the window, and the scene behind rests then,
// reached by a jump too. Intersections, sizes and WebGL: the unit tests (jsdom) cannot see them. Needs the catalog
// running (npm start, port 4300, or CATALOG_URL) and Chrome (CHROME, or its usual place); skipped without them.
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
const PORT = 9800 + Math.floor(Math.random() * 400);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let skip = !CHROME ? 'no Chrome' : false;
if (!skip) {
  try {
    await fetch(`${CATALOG}/frame/page-frost`);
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
  profile = mkdtempSync(join(tmpdir(), 'page-frost-'));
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
const state = () =>
  evaluate(() => {
    const frost = document.querySelector('lenzi-page-frost');
    const box = frost.getBoundingClientRect();
    return {
      resting: frost.getAttribute('data-resting') === 'whole',
      settled: ['whole', null].includes(frost.getAttribute('data-resting')),
      live: getComputedStyle(frost.querySelector('.frost')).display !== 'none',
      dark: getComputedStyle(frost.querySelector('.tint')).backgroundImage,
      scene: document.querySelector('.lenzi-glow-background canvas').width,
      still: getComputedStyle(frost.querySelector('.rest')).display !== 'none',
      last: getComputedStyle(frost.querySelectorAll('canvas')[1]).display !== 'none',
      light: document.querySelector('.lenzi-glow-background canvas').width < document.documentElement.clientWidth * 0.75,
      words: document.querySelector('.state').textContent.trim(),
      left: box.left,
      right: document.documentElement.clientWidth - box.right,
      foot: document.documentElement.scrollHeight - (box.bottom + scrollY),
    };
  });
const until = async (wanted) => {
  let now;
  for (let i = 0; i < 40; i++) {
    now = await state();
    if (now.settled && now.resting === wanted && now.light === wanted && !now.last) break;
    await sleep(100);
  }
  return now;
};

test('the page frost: to every edge; past its top, by a jump, the scene rests; back, all is live', { skip }, async () => {
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 700, deviceScaleFactor: 1, mobile: false });
  // each picture of the scene: how wide, and what the frost showed over it then
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.pictures = [];
      const draw = WebGL2RenderingContext.prototype.drawArrays;
      WebGL2RenderingContext.prototype.drawArrays = function (...args) {
        const frost = document.querySelector('lenzi-page-frost');
        const last = frost?.querySelectorAll('canvas')[1];
        if (this.canvas.isConnected) pictures.push([this.canvas.width, frost?.getAttribute('data-resting') ?? null, !!last && getComputedStyle(last).display !== 'none']);
        return draw.apply(this, args);
      };`,
  });
  await send('Page.navigate', { url: `${CATALOG}/frame/page-frost` });
  for (let i = 0; i < 80 && !(await evaluate(() => !!document.querySelector('lenzi-page-frost') && !!document.querySelector('.lenzi-glow-background canvas')).catch(() => false)); i++) await sleep(250);
  const top = await until(false);
  assert.deepEqual([top.resting, top.live, top.still, top.words], [false, true, false, 'The blobs are seen']);
  assert.ok(Math.abs(top.left) < 1 && Math.abs(top.right) < 1 && Math.abs(top.foot) <= 1, JSON.stringify(top));

  // smoked glass by itself (lenzi, 2026-12-22: "tinta scura leggermente")
  assert.match(top.dark, /rgba\(0, 0, 0, 0\.16\)/);

  await evaluate(() => scrollTo({ top: 99999, behavior: 'instant' }));
  const down = await until(true);
  assert.deepEqual([down.resting, down.live, down.still, down.words], [true, false, true, 'The frost covers the window']);
  // less detail, not only fewer pictures: the scene's canvas half as wide
  assert.ok(Math.abs(down.scene - top.scene / 2) <= 1, `${down.scene} px of ${top.scene}`);

  // no jerk at the change (lenzi, 2026-12-22): drawn with less only once its picture hides the live blur, the first time
  // under its last whole one
  const less = (await evaluate(() => pictures)).filter(([width]) => width < top.scene * 0.75);
  assert.ok(less.length > 0);
  assert.deepEqual(less[0].slice(1), ['whole', true]);
  assert.ok(less.every(([, resting]) => resting === 'whole'), JSON.stringify(less.find(([, resting]) => resting !== 'whole')));

  // half over its band: never at rest
  await evaluate(() => scrollTo({ top: scrollY + document.querySelector('lenzi-page-frost').getBoundingClientRect().top + 50, behavior: 'instant' }));
  const back = await until(false);
  assert.deepEqual([back.resting, back.live, back.still, back.words], [false, true, false, 'The blobs are seen']);
  assert.equal(back.scene, top.scene);
});
