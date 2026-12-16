import { LENZI_REVEAL_FADE_MS, LENZI_REVEAL_MS, lenziRevealFrom } from './palette-reveal';

/** A document with view transitions, its motion reduced or not; what it animated. */
function documentWith(reduced: boolean | null) {
  const animations: { keyframes: Record<string, string[] | number[]>; options: KeyframeAnimationOptions }[] = [];
  const fake = Object.create(document) as Document;
  Object.defineProperty(fake, 'defaultView', {
    value: { matchMedia: () => ({ matches: reduced === true }), CSSStyleSheet: undefined },
  });
  Object.defineProperty(fake, 'documentElement', {
    value: { animate: (keyframes: Record<string, string[]>, options: KeyframeAnimationOptions) => animations.push({ keyframes, options }) },
  });
  if (reduced !== null) {
    (fake as unknown as Record<string, unknown>)['startViewTransition'] = (update: () => void) => {
      update();
      return { ready: Promise.resolve(), finished: Promise.resolve() };
    };
  }
  return { fake, animations };
}

function element(): HTMLElement {
  const box = document.createElement('div');
  box.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 300, right: 500, bottom: 350, x: 100, y: 50, toJSON: () => ({}) });
  return box;
}

describe('lenziRevealFrom', () => {
  it('grows the new look as a circle from the point pressed, about 700 ms', async () => {
    const { fake, animations } = documentWith(false);
    let updated = false;
    const box = element();
    await lenziRevealFrom(box, { x: 140, y: 90 }, () => (updated = true), fake);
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

  it('with reduced motion, only a fade', async () => {
    const { fake, animations } = documentWith(true);
    await lenziRevealFrom(element(), { x: 140, y: 90 }, () => undefined, fake);
    expect(animations[0]!.keyframes['opacity']).toEqual([0, 1]);
    expect(animations[0]!.keyframes['clipPath']).toBeUndefined();
    expect(animations[0]!.options.duration).toBe(LENZI_REVEAL_FADE_MS);
  });

  it('without view transitions, the change at once', async () => {
    const { fake, animations } = documentWith(null);
    let updated = false;
    await lenziRevealFrom(element(), null, () => (updated = true), fake);
    expect(updated).toBe(true);
    expect(animations.length).toBe(0);
  });
});
