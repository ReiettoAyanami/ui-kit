/*
 * Written by hand (no schematic makes a module of functions). Reading a picture (drawing it small on a canvas, looking at
 * its pixels) holds the page: a row of covers that came in together while the page scrolled read themselves one after
 * the other in one frame, 56 ms (2026-12-21, "lagga troppo"). Here they take turns: each when the browser has time left,
 * as many as fit in it.
 */

/** The longest a picture waits for the browser to have time, ms: a cover shows once it is read. */
const LATEST = 200;
/** The least time left for another one in the same turn, ms. */
const ROOM = 4;

const waiting: (() => void)[] = [];
let asked = false;

/** Reads a picture (`read`) at its turn, soon. */
export function lenziPictureTurn(read: () => void): void {
  waiting.push(read);
  ask();
}

function ask(): void {
  if (asked || !waiting.length) return;
  asked = true;
  if (typeof requestIdleCallback === 'function') requestIdleCallback((left) => turn(() => left.timeRemaining()), { timeout: LATEST });
  else setTimeout(() => turn(() => 0));
}

function turn(left: () => number): void {
  asked = false;
  try {
    do waiting.shift()?.();
    while (waiting.length && left() > ROOM);
  } finally {
    ask();
  }
}

/** A picture's pixels made ready off the page's thread, where the browser can: drawing it then does not decode it. */
export function lenziDecoded(image: HTMLImageElement): Promise<void> {
  return typeof image.decode === 'function' ? image.decode().catch(() => undefined) : Promise.resolve();
}
