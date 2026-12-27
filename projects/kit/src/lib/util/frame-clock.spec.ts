import { lenziNextFrame, lenziSteps, lenziTick } from './frame-clock';

describe('the frame clock', () => {
  it('its next moment: the same for all that ask between two', () => {
    expect(lenziTick(0, 50)).toBe(20);
    expect(lenziTick(1, 50)).toBe(20);
    expect(lenziTick(19.9, 50)).toBe(20);
    expect(lenziTick(20, 50)).toBe(40);
    // the slower one's moments are the faster one's too
    expect(lenziTick(40, 30)).toBeCloseTo(lenziTick(60, 60));
  });

  /** A screen of 200 Hz whose time the test moves. */
  function screen() {
    let now = 1000;
    let frames: ((at: number) => void)[] = [];
    let asked = 0;
    const view = {
      performance: { now: () => now },
      requestAnimationFrame: (callback: (at: number) => void) => (asked++, frames.push(callback)),
      cancelAnimationFrame: () => (frames = []),
    } as unknown as Window;
    const run = (ms: number) => {
      for (const end = now + ms; now < end; ) {
        now += 5;
        vi.advanceTimersByTime(5);
        const due = frames;
        frames = [];
        due.forEach((frame) => frame(now));
      }
    };
    return { view, run, asked: () => asked };
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('two things that move draw in the same frames, 60 a second on a faster screen, one frame asked for each', () => {
    const { view, run, asked } = screen();
    const at: number[][] = [[], []];
    const move = (one: number) => (now: number) => {
      at[one]!.push(now);
      lenziNextFrame(view, move(one));
    };
    lenziNextFrame(view, move(0));
    run(5);
    lenziNextFrame(view, move(1));
    run(1000);
    expect(at[0]!.length).toBeGreaterThan(55);
    expect(at[0]!.length).toBeLessThanOrEqual(61);
    expect(at[1]!.filter((now) => !at[0]!.includes(now))).toEqual([]);
    // one for both, not one each, and none for nothing
    expect(asked()).toBeLessThanOrEqual(at[0]!.length + 1);
  });

  it('nothing waits: no frame asked for, no timer left', () => {
    const { view, run, asked } = screen();
    lenziNextFrame(view, () => undefined);
    run(100);
    const before = asked();
    run(2000);
    expect(asked()).toBe(before);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('one that fails does not stop the others', () => {
    const { view, run } = screen();
    const draw = vi.fn();
    lenziNextFrame(view, () => {
      throw new Error('broken');
    });
    lenziNextFrame(view, draw);
    expect(() => run(20)).toThrow('broken');
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('a move in steps: every place in its time, then done; stopped, no more frames', () => {
    const { view, run, asked } = screen();
    const places: number[] = [];
    const done = vi.fn();
    lenziSteps(view, 12, (place) => places.push(place), done);
    run(100);
    expect(done).not.toHaveBeenCalled();
    expect(places.at(-1)).toBeGreaterThanOrEqual(4);
    expect(places.at(-1)).toBeLessThanOrEqual(6);
    run(150);
    expect(places).toEqual(Array.from({ length: 13 }, (_, i) => i));
    expect(done).toHaveBeenCalledTimes(1);
    const stop = lenziSteps(view, Infinity, () => undefined, undefined, 30);
    run(200);
    stop();
    const before = asked();
    run(500);
    expect(asked()).toBe(before);
  });

  it('cancelled, it does not draw', () => {
    const { view, run } = screen();
    const draw = vi.fn();
    lenziNextFrame(view, draw)();
    run(100);
    expect(draw).not.toHaveBeenCalled();
  });
});
