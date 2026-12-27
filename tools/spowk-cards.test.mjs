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
const open = async (path, width) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height: 2000, deviceScaleFactor: 1, mobile: width < 600 });
  await send('Page.navigate', { url: `${CATALOG}/${path}` });
  // ready when its cards and their pictures are there (the catalog may be rebuilding: up to 20 s), then a moment more
  for (let waited = 0; waited < 20000; waited += 250) {
    await sleep(250);
    const ready = await evaluate(`() => document.readyState === 'complete' && document.querySelectorAll('lenzi-media-card').length > 0 && [...document.querySelectorAll('lenzi-media-card img')].every((img) => img.complete)`).catch(() => false);
    if (ready) break;
  }
  await sleep(1500);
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
  // the hero is the last collection put in play (lenzi, 2026-12-19: "qui last played (collection ecc)"): City walks now, in its own grey
  assert.equal(after.hero, before.play);
  assert.equal(after.other, before.other);
});

test('/spowk-app: Pause pressed while the stain spreads pauses; Plays in a hurry end in the last one\'s colours, nothing left', { skip }, async () => {
  await open('spowk-app', 1280);
  const press = async (at) => {
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
  };
  const middle = (selector) => evaluate(`() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }`);
  const state = () =>
    evaluate(() => {
      const home = document.querySelector('.whole .window');
      return {
        spreading: home.hasAttribute('data-lenzi-revealing'),
        name: home.style.getPropertyValue('view-transition-name'),
        left: document.getAnimations().filter((a) => a.effect?.pseudoElement?.includes('lenzi-reveal')).length,
        hero: document.querySelector('.hero-title').textContent.trim(),
        button: document.querySelector('.hero-actions button').textContent.replace('play_arrow', '').replace('pause', '').trim(),
        accent: getComputedStyle(home).getPropertyValue('--mat-sys-primary').trim(),
      };
    });
  const spreading = async () => {
    for (let i = 0; i < 100; i++) {
      if ((await state()).spreading) return true;
      await sleep(20);
    }
    return false;
  };
  assert.ok(await click('.hero-actions button'));
  assert.ok(await spreading(), 'no stain');
  await sleep(150);
  assert.equal((await state()).button, 'Pause');
  assert.ok((await state()).spreading, 'the stain was over before the press');
  await press(await middle('.hero-actions button'));
  await sleep(300);
  assert.equal((await state()).button, 'Play', 'Pause was lost under the stain');

  // four cards one after the other, 120 ms apart: with the mouse, every one a stain cut short by the next
  await evaluate(() => document.querySelector('.strip-block').scrollIntoView({ block: 'center' }));
  await sleep(300);
  const titles = ['Coding at night', 'Sunday coffee', 'Treno', 'Coding at night', 'Sunday coffee'];
  for (const title of titles) {
    await press(await middle(`.strip-block lenzi-media-card[aria-label="${title}"] button.play`));
    await sleep(120);
  }
  await sleep(2500);
  const end = await state();
  const own = await evaluate(() => getComputedStyle(document.querySelector('.strip-block lenzi-media-card[aria-label="Sunday coffee"]')).getPropertyValue('--lenzi-album-primary').trim());
  assert.equal(end.hero, 'Sunday coffee');
  assert.equal(end.accent, own);
  assert.deepEqual([end.spreading, end.name, end.left], [false, '', 0]);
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
  assert.ok(await click('lenzi-media-strip .arrow.on'));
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

// lenzi, 2026-12-19: "ancora bug sulle foto" (his phone's picture: the strip's cards cut at both its edges, the white
// ">" over Night Fleet). A 790 px page in a 623 px strip, snapping a page at a time: its right column never shown whole.
for (const width of [...WIDTHS, 560]) {
  test(`/spowk-app at ${width} px: every card of the strip is whole at some stop of its ">", no sliver of a page at its end`, { skip }, async () => {
    await open('spowk-app', width);
    const result = await evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const host = document.querySelector('.whole lenzi-media-strip');
      const strip = host.querySelector('.strip');
      host.scrollIntoView({ block: 'center' });
      const cards = [...strip.querySelectorAll('lenzi-media-card')];
      const seen = new Set();
      for (let i = 0; i < 12; i++) {
        await wait(900);
        const s = host.getBoundingClientRect();
        cards.forEach((card) => {
          const b = card.getBoundingClientRect();
          if (b.left >= s.left - 1 && b.right <= s.right + 1) seen.add(card.getAttribute('aria-label'));
        });
        const on = host.querySelector('.arrow.on');
        if (!on) break;
        on.click();
      }
      const s = strip.getBoundingClientRect(); // all it shows, its room too
      const sliver = [...strip.querySelectorAll('.strip-page')].some((page) => {
        const b = page.getBoundingClientRect();
        return b.right > s.left + 0.5 && b.right - s.left < 40;
      });
      return { missing: cards.map((card) => card.getAttribute('aria-label')).filter((title) => !seen.has(title)), sliver, atEnd: strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 1 };
    });
    assert.deepEqual(result.missing, [], `never whole: ${result.missing.join(', ')}`);
    assert.equal(result.atEnd, true, 'the ">" stopped short of the end');
    assert.equal(result.sliver, false, 'a sliver of the page before at the end');
  });
}

// lenzi, 2026-12-19: "anche le > devono cambiare colore con ui": the theme's cyan, then the playing album's palette
test('/spowk-app: the strip\'s arrows in the interface\'s colours, cyan before a Play, the playing album\'s after', { skip }, async () => {
  await open('spowk-app', 1280);
  const colour = () =>
    evaluate(() => {
      const arrow = document.querySelector('.whole lenzi-media-strip .arrow');
      const probe = document.createElement('span');
      probe.style.color = getComputedStyle(document.querySelector('.whole .window')).getPropertyValue('--lenzi-album-primary') || 'rgb(0, 0, 0)';
      document.body.append(probe);
      const window = getComputedStyle(probe).color;
      probe.remove();
      return { arrow: getComputedStyle(arrow).backgroundColor, window };
    });
  const before = await colour();
  assert.equal(before.arrow, 'rgb(0, 221, 221)', 'not the theme\'s cyan before a Play');
  assert.ok(await click('.whole lenzi-media-strip lenzi-media-card .play'));
  // the palette is read and grows from the Play (a view transition): up to 10 s on a busy machine
  let after = await colour();
  for (let waited = 0; waited < 10000 && after.arrow === before.arrow; waited += 250) {
    await sleep(250);
    after = await colour();
  }
  await sleep(500);
  after = await colour();
  assert.notEqual(after.arrow, before.arrow, 'the arrows kept the cyan');
  assert.equal(after.arrow, after.window, 'the arrows are not in the playing album\'s colours');
  await click('.whole lenzi-media-strip lenzi-media-card .play');
});

// 2026-12-19: over the row the arrows sometimes covered a cut card by its Play. The proposals of /spowk-arrows: A beside
// the section's title, B on the row's edges, C only when pointed at; never over a card's Play, wherever the strip is.
for (const width of WIDTHS) {
  test(`/spowk-arrows at ${width} px: A above the row beside the title, B half outside, C hidden until pointed; none over a Play`, { skip }, async () => {
    await open('spowk-arrows', width);
    const places = await evaluate(async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const out = {};
      for (const host of document.querySelectorAll('lenzi-media-strip')) {
        const mode = host.getAttribute('data-arrows');
        const strip = host.querySelector('.strip');
        const title = host.closest('app-spowk-mosaic').querySelector('.section-title');
        const words = document.createRange();
        words.selectNodeContents(title);
        const text = [...words.getClientRects()];
        const found = [];
        for (const left of [0, 300, strip.scrollWidth]) {
          strip.scrollTo({ left });
          await wait(600);
          const s = host.getBoundingClientRect();
          for (const arrow of host.querySelectorAll('.arrow')) {
            const b = arrow.getBoundingClientRect();
            const overlaps = (q) => q.right > b.left + 1 && q.left < b.right - 1 && q.bottom > b.top + 1 && q.top < b.bottom - 1;
            found.push({
              overPlay: [...strip.querySelectorAll('lenzi-media-card .play')].some((play) => overlaps(play.getBoundingClientRect())),
              overTitle: text.some(overlaps),
              above: b.bottom <= s.top,
              outside: Math.round(Math.max(b.right - s.right, s.left - b.left)),
              opacity: getComputedStyle(arrow).opacity,
            });
          }
        }
        out[mode] = found;
      }
      return out;
    });
    for (const mode of ['title', 'edge', 'hover']) {
      assert.ok(places[mode]?.length > 0, `${mode}: no arrows`);
      if (mode !== 'hover') assert.ok(places[mode].every((arrow) => !arrow.overPlay), `${mode}: an arrow over a card's Play`);
    }
    assert.ok(places.over.length > 0, 'Now: no arrows');
    assert.ok(places.title.every((arrow) => arrow.above && !arrow.overTitle), 'A: not above the row, or over the title');
    assert.ok(places.edge.every((arrow) => arrow.outside === 18), 'B: not half outside the row');
    assert.ok(places.hover.every((arrow) => arrow.opacity === '0'), 'C: shown before it is pointed at');
  });
}

test('/spowk-arrows: C shows its arrows while the strip is pointed at (a computer)', { skip }, async () => {
  await open('spowk-arrows', 1280);
  const at = await evaluate(() => {
    const host = document.querySelector('lenzi-media-strip[data-arrows="hover"]');
    host.scrollIntoView({ block: 'center' });
    const b = host.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await sleep(600);
  // from outside the page onto the strip, then up to 3 s for the fade (the catalog may be rebuilding)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await sleep(200);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
  let opacity = '0';
  for (let waited = 0; waited < 3000 && opacity !== '1'; waited += 250) {
    await sleep(250);
    opacity = await evaluate(() => getComputedStyle(document.querySelector('lenzi-media-strip[data-arrows="hover"] .arrow')).opacity);
  }
  assert.equal(opacity, '1');
});

test('/spowk-app: a card blurs its cover once, nothing live on it, the frost on it whole', { skip }, async () => {
  await open('spowk-app', 1280);
  const frosts = await evaluate(() =>
    [...document.querySelectorAll('.strip lenzi-media-card')].slice(0, 6).map((card) => {
      const frost = [...card.querySelectorAll('lenzi-frost')].find((one) => getComputedStyle(one).display !== 'none' && one.offsetWidth);
      const canvas = frost.querySelector('canvas.layer-still');
      const middle = canvas?.getContext('2d').getImageData(canvas.width >> 1, canvas.height - 1, 1, 1).data[3];
      return { live: [...card.querySelectorAll('*')].filter((one) => getComputedStyle(one).backdropFilter !== 'none').length, width: canvas?.width ?? 0, shown: frost.offsetWidth, middle };
    }),
  );
  assert.ok(frosts.length > 0);
  for (const frost of frosts) {
    assert.equal(frost.live, 0);
    assert.ok(frost.width > 1 && frost.width < frost.shown, `small: ${frost.width} for ${frost.shown} px`);
    assert.equal(frost.middle, 255);
  }
});

// 2026-12-22: "a pagina ferma il kit chiede ancora un frame a ogni aggiornamento dello schermo"
test('/spowk-app at rest, nothing playing: one frame for each moment of the clock, none for nothing; with nothing that moves, none', { skip }, async () => {
  await open('spowk-app', 1280);
  await evaluate(() => {
    const original = window.requestAnimationFrame.bind(window);
    window.asked = 0;
    window.requestAnimationFrame = (callback) => (window.asked++, original(callback));
  });
  const count = async (ms) => {
    const before = await evaluate(() => ({ asked: window.asked, at: performance.now() }));
    await sleep(ms);
    const after = await evaluate(() => ({ asked: window.asked, at: performance.now(), left: document.getAnimations().filter((one) => one.playState === 'running').map((one) => one.transitionProperty ?? one.animationName ?? 'a slide') }));
    return { each: ((after.asked - before.asked) * 1000) / (after.at - before.at), left: after.left };
  };
  // titles that slide and blobs that float, together: 60 a second, and a few of Angular's
  const moving = await count(3000);
  assert.ok(moving.each <= 70, `${moving.each} frames asked a second`);
  // nothing moved by the browser itself, which would work at every frame of the screen (a fade just begun: one at most)
  assert.ok(moving.left.length <= 1, moving.left.join(', '));
  // nothing that moves is seen: not one frame
  await evaluate(() => document.head.appendChild(Object.assign(document.createElement('style'), { textContent: 'lenzi-marquee, .lenzi-glow-background { display: none !important; }' })));
  await sleep(1000);
  const still = await count(2000);
  assert.equal(still.each, 0);
  assert.deepEqual(still.left, []);
});

// lenzi, 2026-12-22: "le card si tagliano a fine animazione perché escono dal border": the strip cut the top of a card
// lifted while pointed at, and would cut its shadow. Whatever the card, lifted or not, its box and its shadow stay
// inside what the strip shows, and the room for it moves nothing: the first card starts where the strip does.
for (const width of [390, 1280, 2560]) {
  test(`/spowk-app at ${width} px: a card of the strip, lifted, is never cut by it, nor its shadow; the row where it was`, { skip }, async () => {
    await open('spowk-app', width);
    const row = await evaluate(async () => {
      const host = document.querySelector('.whole lenzi-media-strip');
      host.scrollIntoView({ block: 'center' });
      await new Promise((resolve) => setTimeout(resolve, 600));
      const h = host.getBoundingClientRect();
      const page = host.querySelector('.strip-page').getBoundingClientRect();
      const cards = [...host.querySelectorAll('lenzi-media-card')].map((card, i) => ({ i, box: card.getBoundingClientRect() }));
      return {
        start: page.left - h.left,
        top: page.top - h.top,
        height: h.height - page.height,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        // those whole in the strip now: a point of the cover, away from the arrows
        seen: cards.filter(({ box }) => box.left >= h.left - 1 && box.right <= h.right + 1).map(({ i, box }) => ({ i, x: box.left + box.width / 2, y: box.top + 14 })),
      };
    });
    assert.deepEqual([row.start, row.top, row.height].map(Math.round), [0, 0, 0], 'the row moved');
    assert.ok(row.overflow <= 0, `the page scrolls sideways by ${row.overflow} px`);
    assert.ok(row.seen.length > 1, 'no card whole in the strip');
    for (const { i, x, y } of row.seen) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      // up to its end: a wide page is slow to draw without a graphics card
      for (let waited = 0; waited < 3000; waited += 100) {
        await sleep(100);
        if (await evaluate(`() => getComputedStyle(document.querySelectorAll('.whole lenzi-media-strip lenzi-media-card')[${i}]).translate === '0px -3px'`)) break;
      }
      const out = await evaluate(`() => {
        const card = document.querySelectorAll('.whole lenzi-media-strip lenzi-media-card')[${i}];
        const clip = card.closest('.strip').getBoundingClientRect();
        const b = card.getBoundingClientRect();
        const style = getComputedStyle(card);
        const [dx, dy, blur, spread] = (style.boxShadow.replace(/rgba?\\([^)]*\\)|color\\([^)]*\\)/g, '').match(/-?[\\d.]+px/g) ?? []).map(parseFloat);
        const reach = (blur ?? 0) + (spread ?? 0);
        return { name: card.getAttribute('aria-label'), lifted: style.translate, shadow: style.boxShadow,
          top: b.top + (dy ?? 0) - reach - clip.top, left: b.left + (dx ?? 0) - reach - clip.left,
          right: clip.right - b.right - (dx ?? 0) - reach, bottom: clip.bottom - b.bottom - (dy ?? 0) - reach };
      }`);
      assert.equal(out.lifted, '0px -3px', `${out.name} not lifted`);
      assert.notEqual(out.shadow, 'none', `${out.name} without its shadow`);
      for (const side of ['top', 'left', 'right', 'bottom']) assert.ok(out[side] >= -0.5, `${out.name} cut at its ${side} by ${-out[side]} px`);
    }
  });
}
