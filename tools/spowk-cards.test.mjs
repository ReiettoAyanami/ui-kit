// Spowk's cards in a real browser (lenzi, 2026-12-15: "le card si buggano e le foto si tagliano male. Fammi test"): the
// catalog's Spowk home at four widths, measured. Container queries, scroll snapping and covers' crops are layout, which
// the unit tests (jsdom) cannot see. Needs the catalog running (npm start, port 4300, or CATALOG_URL) and Chrome
// (CHROME, or its usual place); skipped without them.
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
const WIDTHS = [390, 768, 1280, 1920];
const PORT = 9400 + Math.floor(Math.random() * 400);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let skip = !CHROME ? 'no Chrome' : false;
if (!skip) {
  try {
    await fetch(`${CATALOG}/spowk-app`);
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
  profile = mkdtempSync(join(tmpdir(), 'spowk-cards-'));
  chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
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

after(() => {
  socket?.close();
  chrome?.kill();
  if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

const evaluate = async (fn) => {
  const result = await send('Runtime.evaluate', { expression: `(${fn})()`, returnByValue: true, awaitPromise: true });
  if (result.result.exceptionDetails) throw new Error(result.result.exceptionDetails.exception?.description ?? 'evaluate failed');
  return result.result.result.value;
};
const open = async (path, width) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height: 2000, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Page.navigate', { url: `${CATALOG}/${path}` });
  await sleep(4500);
};
const click = async (selector) => {
  const at = await evaluate(`() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }`);
  if (!at) return false;
  await sleep(300);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
  return true;
};

/** Every card seen: its box, its cell's, its cover's, its low look, its wave's box. */
const cards = () =>
  evaluate(() =>
    [...document.querySelectorAll('lenzi-media-card')]
      .filter((card) => card.getBoundingClientRect().width > 0)
      .map((card) => {
        const box = (e) => {
          if (!e) return null;
          const r = e.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
        };
        const img = card.querySelector('img.picture');
        return {
          title: card.querySelector('.title')?.textContent?.trim(),
          card: box(card),
          cell: box(card.parentElement),
          strip: box(card.closest('.strip')),
          img: box(img),
          fit: img ? getComputedStyle(img).objectFit : null,
          by: getComputedStyle(card.querySelector('.by')).display,
          wave: box(card.querySelector('.foot-wave')),
        };
      }),
  );

for (const width of WIDTHS) {
  test(`/spowk-app at ${width} px: the strip keeps mosaic A as lenzi chose it (its pattern, 790 px pages), B below`, { skip }, async () => {
    await open('spowk-app', width);
    const mosaics = await evaluate(() => ({
      strip: [...document.querySelectorAll('.strip-page')].map((page) => ({ areas: getComputedStyle(page).gridTemplateAreas, width: page.getBoundingClientRect().width, fit: page.classList.contains('fit') })),
      lower: document.querySelector('app-spowk-mosaic.lower')?.getAttribute('data-mosaic'),
    }));
    assert.ok(mosaics.strip.length > 0, 'no strip');
    for (const page of mosaics.strip) {
      assert.equal(page.fit, false, 'the strip fitted, not as chosen');
      if (width >= 600) {
        assert.equal(page.areas.replace(/\s+/g, ' '), '"a a b c c" "a a d e f" "g g d h h"', 'mosaic A flattened');
        assert.equal(Math.round(page.width), 790);
      }
    }
    assert.equal(mosaics.lower, 'playing', 'the sections below are not mosaic B');
  });

  test(`/spowk-app at ${width} px: each card fills its cell, its cover fills the card undeformed, its dots inside it`, { skip }, async () => {
    for (const c of await cards()) {
      if (c.cell.width > 0 && c.strip) {
        assert.ok(Math.abs(c.card.width - c.cell.width) <= 1 && Math.abs(c.card.height - c.cell.height) <= 1, `${c.title} ${c.card.width}x${c.card.height} in a ${c.cell.width}x${c.cell.height} cell`);
      }
      if (c.img) {
        assert.ok(Math.abs(c.img.width - c.card.width) <= 1 && Math.abs(c.img.height - c.card.height) <= 1, `${c.title}'s cover ${c.img.width}x${c.img.height} on a ${c.card.width}x${c.card.height} card`);
        assert.ok(['cover', 'contain'].includes(c.fit), `${c.title}'s cover is ${c.fit}: stretched`);
      }
      if (c.wave) assert.ok(c.wave.left >= c.card.left - 1 && c.wave.right <= c.card.right + 1, `${c.title}'s dots run out of it`);
    }
  });

  test(`/spowk-app at ${width} px: a card taller than 180 px is not low (keeps its "Album, …")`, { skip }, async () => {
    for (const c of await cards()) {
      if (c.card.height > 181) assert.notEqual(c.by, 'none', `${c.title} (${c.card.width}x${c.card.height}) turned low`);
    }
  });
}

test('/spowk-app: Play through the dots takes a grey cover to the scene and player while other cards keep their colours', { skip }, async () => {
  await open('spowk-app', 1280);
  const grey = '.lower lenzi-media-card[aria-label="City walks"]';
  await evaluate(`() => document.querySelector('${grey}').scrollIntoView({ block: 'center' })`);
  const colours = () => evaluate(() => {
    const colour = (selector, property) => getComputedStyle(document.querySelector(selector)).getPropertyValue(property).trim();
    const fallback = document.querySelector('.whole .scene .lenzi-background-still');
    return {
      grey: colour('.lower lenzi-media-card[aria-label="City walks"]', '--lenzi-album-primary'),
      other: colour('.lower lenzi-media-card[aria-label="Coding at night"] button.play', 'background-color'),
      hero: colour('.whole .hero-actions button', 'background-color'),
      accent: colour('.whole .window', '--mat-sys-primary'),
      glow: fallback && getComputedStyle(fallback).getPropertyValue('--lenzi-glow-accent').trim(),
      play: colour('.lower lenzi-media-card[aria-label="City walks"] button.play', 'background-color'),
      player: colour('.whole lenzi-player-bar .play', 'background-color'),
    };
  });
  await sleep(600);
  const before = await colours();
  assert.match(before.grey, /^#([0-9a-f]{2})\1\1$/i);
  assert.notEqual(before.other, before.play);
  assert.ok(await click(`${grey} button.play`));
  let after;
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    after = await colours();
    if (after.accent === before.grey && after.player === before.play) break;
  }
  assert.equal(after.accent, before.grey);
  if (after.glow !== null) assert.equal(after.glow, before.grey);
  assert.equal(after.player, before.play);
  assert.equal(after.hero, before.hero);
  assert.equal(after.other, before.other);
});

test('/spowk-app: no card changes size while Play starts or the strip moves on', { skip }, async () => {
  await open('spowk-app', 1280);
  const sizes = async () => new Map((await cards()).map((c) => [`${c.title}@${Math.round(c.cell.width)}x${Math.round(c.cell.height)}`, `${Math.round(c.card.width)}x${Math.round(c.card.height)}`]));
  const start = await sizes();
  assert.ok(await click('.strip lenzi-media-card .play'));
  for (let i = 0; i < 8; i++) {
    await sleep(120);
    for (const [key, size] of await sizes()) if (start.has(key)) assert.equal(size, start.get(key), `${key} while Play starts`);
  }
  assert.ok(await click('.arrow.on'));
  for (let i = 0; i < 8; i++) {
    await sleep(100);
    for (const [key, size] of await sizes()) if (start.has(key)) assert.equal(size, start.get(key), `${key} while the strip moves`);
  }
});

test('/spowk-crop: a cover "whole" is all there (contained) over its blurred copy; "focus" is moved off the middle', { skip }, async () => {
  await open('spowk-crop', 1280);
  const fits = await evaluate(() =>
    [...document.querySelectorAll('lenzi-cover-art[data-fit]')].map((art) => ({
      fit: art.getAttribute('data-fit'),
      object: getComputedStyle(art.querySelector('img.picture') ?? art).objectFit,
      behind: !!art.querySelector('img.behind'),
      position: art.querySelector('img.picture')?.style.objectPosition ?? '',
    })),
  );
  const whole = fits.filter((f) => f.fit === 'whole' && f.object !== 'fill');
  assert.ok(whole.length > 0 && whole.every((f) => f.object === 'contain' && f.behind));
  const focus = fits.filter((f) => f.fit === 'focus' && f.object === 'cover');
  assert.ok(focus.some((f) => f.position && f.position !== '50% 50%'), 'no focused cover moved off its middle');
});

test('/spowk-crop: "whole" blurs its copy past recognising (no piece twice); "focus" shows only once cut, never moving', { skip }, async () => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 2000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${CATALOG}/spowk-crop` });
  // every 50 ms from the start: a focused cover seen (opacity over 0) must already sit where it stays
  const seen = new Map();
  for (let i = 0; i < 60; i++) {
    await sleep(50);
    const now = await evaluate(() =>
      [...document.querySelectorAll('lenzi-cover-art[data-fit="focus"] img.picture')].map((img, i) => ({ i, opacity: +getComputedStyle(img).opacity, position: img.style.objectPosition })),
    );
    for (const f of now) if (f.opacity > 0 && !seen.has(f.i)) seen.set(f.i, f.position);
    for (const f of now) if (seen.has(f.i)) assert.equal(f.position, seen.get(f.i), `focused cover ${f.i} moved after it was shown`);
  }
  assert.ok(seen.size > 0, 'no focused cover ever shown');
  const blurs = await evaluate(() => [...document.querySelectorAll('img.behind')].map((img) => getComputedStyle(img).filter));
  assert.ok(blurs.length > 0);
  for (const blur of blurs) assert.ok(+/blur\((\d+)px\)/.exec(blur)[1] >= 40, `the copy behind only ${blur}: its pieces show twice`);
});

test('/spowk-mosaic: the cells of B grow on Play with their own transition, their pictures cut to the cell, not stretched', { skip }, async () => {
  await open('spowk-mosaic', 1280);
  const state = await evaluate(() => ({
    rules: [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText).filter((text) => text.includes('view-transition'));
      } catch {
        return [];
      }
    }),
    classes: [...document.querySelectorAll('[data-mosaic="playing"] .cell')].map((cell) => getComputedStyle(cell).viewTransitionClass),
  }));
  assert.ok(state.classes.length > 0 && state.classes.every((c) => c === 'spowk-cell'), 'B cells without their transition class');
  const group = state.rules.find((r) => r.startsWith('::view-transition-group(*.spowk-cell)'));
  assert.ok(group, 'the grow rule is scoped to the component, where it never applies');
  const pictures = state.rules.find((r) => r.includes('::view-transition-new(*.spowk-cell)'));
  assert.ok(pictures && /object-fit: cover/.test(pictures) && /height: 100%/.test(pictures), 'the growing pictures are not cut to the cell');
});

test('/spowk-app: every cover with a picture is seen, whatever fit was chosen (it may be read after the pictures load)', { skip }, async () => {
  await open('spowk-app', 1280);
  await sleep(1500);
  const hidden = await evaluate(() =>
    [...document.querySelectorAll('lenzi-media-card img.picture')]
      .filter((img) => img.complete && img.naturalWidth > 0 && +getComputedStyle(img).opacity < 1)
      .map((img) => img.closest('lenzi-media-card').querySelector('.title').textContent.trim()),
  );
  assert.deepEqual(hidden, [], `covers left hidden: ${hidden.join(', ')}`);
});
