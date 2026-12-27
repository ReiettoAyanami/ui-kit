import { LENZI_REVEAL_FADE_MS, LENZI_REVEAL_FPS, LENZI_REVEAL_MS, LENZI_REVEAL_SHAPE_MS, lenziRevealCover, lenziRevealFrames, lenziRevealFrom, lenziRevealMask, lenziRevealStain, lenziRevealWhole } from './palette-reveal';

/** A sheet as the browser's (jsdom has no constructable ones): its rules' styles kept as maps. */
class FakeSheet {
  cssRules: { selectorText: string; style: { values: Map<string, string>; setProperty(n: string, v: string): void; removeProperty(n: string): void; getPropertyValue(n: string): string } }[] = [];
  replaceSync(text: string): void {
    this.cssRules = text
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const values = new Map<string, string>();
        return {
          selectorText: line.slice(0, line.indexOf('{')).trim(),
          style: {
            values,
            setProperty: (n: string, v: string) => values.set(n, v),
            removeProperty: (n: string) => values.delete(n),
            getPropertyValue: (n: string) => values.get(n) ?? '',
          },
        };
      });
  }
}

interface Options {
  reduced?: boolean | null;
  sheets?: boolean;
  screen?: { width: number; height: number };
}

/** A document with view transitions (or none: reduced null), its motion reduced or not; what it animated and masked. */
function documentWith({ reduced = false, sheets = false, screen }: Options = {}) {
  const animations: { keyframes: Record<string, string[] | number[]>; options: KeyframeAnimationOptions }[] = [];
  const masks: string[] = [];
  const during: { revealing: boolean }[] = [];
  const fake = Object.create(document) as Document;
  let adopted: FakeSheet[] = [];
  Object.defineProperty(fake, 'defaultView', {
    value: {
      matchMedia: () => ({ matches: reduced === true }),
      CSSStyleSheet: sheets ? FakeSheet : undefined,
      innerWidth: screen?.width,
      innerHeight: screen?.height,
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => undefined,
    },
  });
  if (sheets) {
    Object.defineProperty(fake, 'adoptedStyleSheets', { get: () => adopted, set: (value: FakeSheet[]) => (adopted = value) });
  }
  Object.defineProperty(fake, 'documentElement', {
    value: {
      animate: (keyframes: Record<string, string[]>, options: KeyframeAnimationOptions) => {
        animations.push({ keyframes, options });
        return { currentTime: 0, playState: 'running', cancel: () => undefined };
      },
    },
  });
  // the real ones refuse a document that only inherits from it
  Object.defineProperty(fake, 'addEventListener', { value: () => undefined });
  Object.defineProperty(fake, 'removeEventListener', { value: () => undefined });
  let target: HTMLElement | null = null;
  if (reduced !== null) {
    (fake as unknown as Record<string, unknown>)['startViewTransition'] = (update: () => void) => {
      update();
      const ready = Promise.resolve().then(() => {
        const rule = adopted[0]?.cssRules.at(-1);
        if (rule) masks.push(rule.style.getPropertyValue('mask-image'));
      });
      const finished = ready.then(() => new Promise((done) => setTimeout(done, 0))).then(() => {
        const rule = adopted[0]?.cssRules.at(-1);
        if (rule) masks.push(rule.style.getPropertyValue('mask-image'));
        during.push({ revealing: target?.hasAttribute('data-lenzi-revealing') ?? false });
      });
      return { ready, finished };
    };
  }
  const watch = (element: HTMLElement) => (target = element);
  return { fake, animations, masks, during, watch, sheet: () => adopted[0] };
}

/** Each disc of a mask: its middle, its solid radius and its whole radius. */
function discs(mask: string) {
  return [...mask.matchAll(/at ([\d.-]+)px ([\d.-]+)px, #000 ([\d.]+)px, transparent ([\d.]+)px/g)].map((m) => ({ x: +m[1]!, y: +m[2]!, solid: +m[3]!, r: +m[4]! }));
}

interface Boxed {
  offset: number;
  easing: string;
  maskImage: string;
  maskPosition: string;
  maskSize: string;
  maskRepeat: string;
}

/** A frame's discs where they are in the element, and their boxes' size. */
function at(frame: Boxed) {
  const places = frame.maskPosition.split(', ').map((place) => place.split(' ').map(parseFloat));
  const sizes = frame.maskSize.split(', ').map(parseFloat);
  return discs(frame.maskImage).map((one, i) => ({ ...one, x: one.x + places[i]![0]!, y: one.y + places[i]![1]!, size: sizes[i]! }));
}

function element(): HTMLElement {
  const box = document.createElement('div');
  box.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 300, right: 500, bottom: 350, x: 100, y: 50, toJSON: () => ({}) });
  return box;
}

describe('lenziRevealFrom', () => {
  it('as a circle, grows the new look from the point pressed, about 700 ms', async () => {
    const { fake, animations } = documentWith();
    let updated = false;
    const box = element();
    await lenziRevealFrom(box, { x: 140, y: 90 }, () => (updated = true), fake, { shape: 'circle' });
    expect(updated).toBe(true);
    expect(animations.length).toBe(1);
    const clip = animations[0]!.keyframes['clipPath'] as string[];
    expect(clip[0]).toBe('circle(0px at 40px 40px)');
    // to the farthest corner: (400 - 40, 300 - 40)
    expect(clip[1]).toBe(`circle(${Math.hypot(360, 260)}px at 40px 40px)`);
    expect(animations[0]!.options.duration).toBe(LENZI_REVEAL_MS);
    expect(animations[0]!.options.pseudoElement).toBe('::view-transition-new(lenzi-reveal)');
    expect(box.style.getPropertyValue('view-transition-name')).toBe('');
  });

  it('by default spreads as an oil stain from the point: soft discs round it, an animation of its mask', async () => {
    const { fake, animations, masks, sheet } = documentWith({ sheets: true });
    await lenziRevealFrom(element(), { x: 140, y: 90 }, () => undefined, fake, { seed: 7 });
    expect(animations.length).toBe(1);
    // over as soon as it covers all that shows, never later than its time
    expect(animations[0]!.options.duration).toBeLessThanOrEqual(LENZI_REVEAL_SHAPE_MS.oil);
    expect(animations[0]!.options.duration).toBeGreaterThan(LENZI_REVEAL_SHAPE_MS.oil / 4);
    expect(animations[0]!.options.pseudoElement).toBe('::view-transition-new(lenzi-reveal)');
    // one picture a frame at 60 Hz, from nothing at the point to the whole, its core at the point
    const frames = animations[0]!.keyframes as unknown as Boxed[];
    expect(frames.length).toBe(Math.round(((animations[0]!.options.duration as number) / 1000) * LENZI_REVEAL_FPS) + 2);
    expect(frames[0]!.offset).toBe(0);
    expect(frames.at(-1)!.offset).toBe(1);
    expect(at(frames[5]!)[0]).toMatchObject({ x: 40, y: 40 });
    // before it starts nothing of the new look; the sheet's rule is never written again, before, while it runs or after (a
    // whole page's style worked out again each time: lenzi, 2026-12-19, "lagga tutto"; 2026-12-21)
    expect(sheet()!.cssRules.at(-1)!.selectorText).toBe('::view-transition-new(lenzi-reveal)');
    expect(sheet()!.cssRules.at(-1)!.style.values.size).toBe(0);
    expect(masks.every((mask) => mask === '')).toBe(true);
    // nothing in it matches everything inside the element
    expect(sheet()!.cssRules.some((rule) => rule.selectorText.includes('*'))).toBe(false);
  });

  it('its frames: the discs of the mask at each moment, each painted in a box of its own', () => {
    const stain = lenziRevealStain('oil', 7);
    const frames = lenziRevealFrames(stain, 40, 40, 400, 950) as unknown as Boxed[];
    // each held until the next, the last one to the end
    expect(frames.length).toBe(59);
    expect(frames.every((frame) => frame.easing === 'steps(1, end)' && frame.maskRepeat === 'no-repeat')).toBe(true);
    const whole = discs(lenziRevealMask(stain, 29 / 57, 40, 40, 400));
    const boxed = at(frames[29]!);
    expect(boxed.length).toBeLessThanOrEqual(whole.length);
    for (const one of boxed) {
      const same = whole.find((disc) => Math.abs(disc.x - one.x) < 0.11 && Math.abs(disc.y - one.y) < 0.11 && disc.r === one.r && disc.solid === one.solid);
      expect(same).toBeDefined();
      expect(one.size).toBeGreaterThanOrEqual(2 * one.r);
    }
    // what is left out is under the core's solid part
    const core = whole[0]!;
    for (const disc of whole.filter((one) => !boxed.some((kept) => kept.r === one.r))) expect(Math.hypot(disc.x - core.x, disc.y - core.y) + disc.r).toBeLessThanOrEqual(core.solid + 0.2);
  });

  it('whole once nothing of what shows is left, and not before', () => {
    const stain = lenziRevealStain('oil', 7);
    const shown = { left: 0, top: 0, right: 400, bottom: 300 };
    const until = lenziRevealWhole(stain, 40, 40, 450, 950, shown);
    expect(until).toBeLessThan(1);
    const left = (t: number) => {
      const all = discs(lenziRevealMask(stain, t, 40, 40, 450));
      let bare = 0;
      for (let x = 0; x <= 400; x += 10) for (let y = 0; y <= 300; y += 10) if (!all.some((one) => Math.hypot(one.x - x, one.y - y) <= one.solid)) bare++;
      return bare;
    };
    expect(left(until)).toBe(0);
    expect(left(until / 2)).toBeGreaterThan(0);
  });

  it('from an element, from its middle once the new look is there (a card grown, a page scrolled)', async () => {
    const { fake, animations } = documentWith();
    const play = document.createElement('button');
    document.body.append(play);
    let box = { left: 120, top: 60, width: 40, height: 40 };
    play.getBoundingClientRect = () => ({ ...box, right: box.left + box.width, bottom: box.top + box.height, x: box.left, y: box.top, toJSON: () => ({}) });
    await lenziRevealFrom(element(), play, () => (box = { left: 300, top: 200, width: 40, height: 40 }), fake, { shape: 'circle' });
    // its middle after the change: (320, 220), in the box (100, 50)
    expect((animations[0]!.keyframes['clipPath'] as string[])[0]).toBe('circle(0px at 220px 170px)');
    play.remove();
  });

  it('from an element the change took away, from where it was', async () => {
    const { fake, animations } = documentWith();
    const play = document.createElement('button');
    play.getBoundingClientRect = () => ({ left: 120, top: 60, width: 40, height: 40, right: 160, bottom: 100, x: 120, y: 60, toJSON: () => ({}) });
    await lenziRevealFrom(element(), play, () => undefined, fake, { shape: 'circle' });
    expect((animations[0]!.keyframes['clipPath'] as string[])[0]).toBe('circle(0px at 40px 30px)');
  });

  it('takes what has a transition name of its own inside it under the stain, while it lasts', async () => {
    const { fake, during, watch } = documentWith({ sheets: true });
    const box = watch(element());
    await lenziRevealFrom(box, null, () => undefined, fake);
    expect(during[0]!.revealing).toBe(true);
    expect(box.hasAttribute('data-lenzi-revealing')).toBe(false);
  });

  it('takes the transition names inside it, the change’s too, and gives them back as they were', async () => {
    const { fake } = documentWith({ sheets: true });
    const box = element();
    const cell = document.createElement('div');
    cell.style.setProperty('view-transition-name', 'cell-1');
    const plain = document.createElement('div');
    box.append(cell, plain);
    document.body.append(box);
    const inside: string[] = [];
    const late = document.createElement('div');
    const done = lenziRevealFrom(box, null, () => {
      inside.push(cell.style.getPropertyValue('view-transition-name'));
      late.style.setProperty('view-transition-name', 'cell-2');
      box.append(late);
    }, fake);
    expect(inside).toEqual(['none']);
    expect(late.style.getPropertyValue('view-transition-name')).toBe('none');
    // only what had one is written
    expect(plain.getAttribute('style')).toBeNull();
    await done;
    expect(cell.style.getPropertyValue('view-transition-name')).toBe('cell-1');
    expect(cell.style.getPropertyPriority('view-transition-name')).toBe('');
    expect(late.style.getPropertyValue('view-transition-name')).toBe('cell-2');
    box.remove();
  });

  it('with reduced motion, only a fade, whatever the shape', async () => {
    const { fake, animations } = documentWith({ reduced: true, sheets: true });
    await lenziRevealFrom(element(), { x: 140, y: 90 }, () => undefined, fake, { shape: 'oil' });
    expect(animations.length).toBe(1);
    expect(animations[0]!.keyframes['opacity']).toEqual([0, 1]);
    expect(animations[0]!.keyframes['clipPath']).toBeUndefined();
    expect(animations[0]!.options.duration).toBe(LENZI_REVEAL_FADE_MS);
  });

  /** A document whose transitions last until ended or skipped, as the browser's: what began, how many at once. */
  function living() {
    const fake = Object.create(document) as Document;
    const log = { begun: 0, now: 0, most: 0, skipped: 0, cancelled: 0 };
    const listeners = new Map<string, Set<(event: Event) => void>>();
    let end: (() => void) | null = null;
    const define = (name: string, value: unknown) => Object.defineProperty(fake, name, { value, configurable: true, writable: true });
    const root = document.createElement('html');
    root.animate = () => ({ cancel: () => log.cancelled++ }) as unknown as Animation;
    define('defaultView', { matchMedia: () => ({ matches: false }) });
    define('documentElement', root);
    define('addEventListener', (type: string, listener: (event: Event) => void) => (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(listener));
    define('removeEventListener', (type: string, listener: (event: Event) => void) => listeners.get(type)?.delete(listener));
    define('activeViewTransition', null);
    define('startViewTransition', (update: () => void) => {
      log.begun++;
      log.most = Math.max(log.most, ++log.now);
      update();
      let done!: () => void;
      const finished = new Promise<void>((resolve) => (done = resolve));
      end = () => {
        if (!end) return;
        end = null;
        log.now--;
        define('activeViewTransition', null);
        done();
      };
      const transition = { ready: Promise.resolve(), finished, skipTransition: () => (log.skipped++, end?.()) };
      define('activeViewTransition', transition);
      return transition;
    });
    const settle = () => new Promise((resolve) => setTimeout(resolve));
    const fire = (type: string, event: object) => [...(listeners.get(type) ?? [])].forEach((listener) => listener(event as Event));
    return { fake, log, root, listeners, settle, fire, end: () => end?.() };
  }

  it('asked again and again in a hurry: one stain at a time, every change made in order, nothing left behind', async () => {
    const { fake, log, settle, end } = living();
    const box = element();
    const made: number[] = [];
    const all = [1, 2, 3].map((n) => lenziRevealFrom(box, null, () => made.push(n), fake, { shape: 'circle' }));
    await settle();
    // the first ended at once; the second and the third are one
    expect(made).toEqual([1, 2, 3]);
    expect(log.begun).toBe(2);
    expect(log.most).toBe(1);
    expect(box.style.getPropertyValue('view-transition-name')).toBe('lenzi-reveal');
    end();
    await Promise.all(all);
    expect(box.style.getPropertyValue('view-transition-name')).toBe('');
    expect(box.hasAttribute('data-lenzi-revealing')).toBe(false);
    // each stain's animation taken away: none kept over the next one
    expect(log.cancelled).toBe(log.begun);
    // and it works again after
    const again = lenziRevealFrom(box, null, () => made.push(4), fake, { shape: 'circle' });
    end();
    await again;
    expect(made).toEqual([1, 2, 3, 4]);
    expect(box.style.getPropertyValue('view-transition-name')).toBe('');
  });

  it('never takes a press: the stain ends at once, what is under it gets the press and its click, once', async () => {
    const { fake, log, root, listeners, settle, fire } = living();
    const pause = document.createElement('button');
    const got: string[] = [];
    pause.addEventListener('pointerdown', () => got.push('pointerdown'));
    pause.addEventListener('click', () => got.push('click'));
    Object.defineProperty(fake, 'elementFromPoint', { value: () => pause });
    const stain = lenziRevealFrom(element(), null, () => undefined, fake, { shape: 'circle' });
    await settle();
    const event = { isTrusted: true, target: root, clientX: 5, clientY: 5, stopImmediatePropagation: () => undefined, preventDefault: () => undefined };
    fire('pointerdown', event);
    expect(log.skipped).toBe(1);
    await stain;
    // the click comes when the stain is over
    fire('pointerup', event);
    fire('click', event);
    fire('click', event);
    expect(got).toEqual(['pointerdown', 'click']);
    expect(listeners.get('pointerdown')!.size).toBe(0);
    expect(listeners.get('click')!.size).toBe(0);
  });

  it('without view transitions, the change at once', async () => {
    const { fake, animations } = documentWith({ reduced: null });
    let updated = false;
    await lenziRevealFrom(element(), null, () => (updated = true), fake);
    expect(updated).toBe(true);
    expect(animations.length).toBe(0);
  });
});

describe('lenziRevealCover', () => {
  it('reaches the farthest corner of the element', () => {
    expect(lenziRevealCover(40, 40, { left: 0, top: 0, width: 400, height: 300 }, null)).toBe(Math.hypot(360, 260));
  });

  it('of an element taller than the screen, the farthest corner on the screen', () => {
    // a page 3000 px tall scrolled 1000 px: on a 800 × 600 screen its rows 1000 to 1600
    expect(lenziRevealCover(100, 1100, { left: 0, top: -1000, width: 800, height: 3000 }, { width: 800, height: 600 })).toBe(Math.hypot(700, 500));
  });
});

describe('lenziRevealMask', () => {
  for (const shape of ['oil', 'drops', 'seep'] as const) {
    it(`${shape}: at its end the core alone covers what it must, solid`, () => {
      const [core] = discs(lenziRevealMask(lenziRevealStain(shape, 3), 1, 50, 60, 500));
      expect(core!.x).toBe(50);
      expect(core!.solid).toBeGreaterThanOrEqual(500);
    });

    it(`${shape}: starts as nothing at the point, and grows`, () => {
      const stain = lenziRevealStain(shape, 3);
      const sizes = [0, 0.25, 0.5, 0.75].map((t) => discs(lenziRevealMask(stain, t, 0, 0, 500))[0]!.r);
      expect(sizes[0]).toBe(0);
      for (let i = 1; i < sizes.length; i++) expect(sizes[i]!).toBeGreaterThan(sizes[i - 1]!);
    });

    it(`${shape}: its edge soft, not a sharp line`, () => {
      const [core] = discs(lenziRevealMask(lenziRevealStain(shape, 3), 0.5, 0, 0, 500));
      expect(core!.r - core!.solid).toBeGreaterThan(4);
    });
  }

  it('oil: irregular, its lobes reaching out unevenly', () => {
    const lobes = discs(lenziRevealMask(lenziRevealStain('oil', 11), 0.6, 0, 0, 500)).slice(1);
    const reach = lobes.map((d) => Math.hypot(d.x, d.y) + d.r);
    expect(lobes.length).toBe(7);
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(10);
  });

  it('the same seed, the same stain; another seed, another', () => {
    const at = (seed: number) => lenziRevealMask(lenziRevealStain('oil', seed), 0.5, 10, 10, 400);
    expect(at(5)).toBe(at(5));
    expect(at(5)).not.toBe(at(6));
  });

  it('drops: a few small drops thrown ahead of the stain early on', () => {
    const all = discs(lenziRevealMask(lenziRevealStain('drops', 2), 0.2, 0, 0, 500));
    const core = all[0]!;
    const ahead = all.filter((d) => Math.hypot(d.x, d.y) > core.r && d.r < core.r / 3);
    expect(ahead.length).toBeGreaterThanOrEqual(3);
  });
});
