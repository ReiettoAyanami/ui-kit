/*
 * Written by hand (no schematic makes a module of functions): a change of colours that starts from where it was asked
 * (lenzi, 2026-12-15, Spowk: "una volta che usiamo il play tutto si colora da li partendo dal play"). A view transition
 * of one element: its new look grows as a circle from a point (the Play pressed) over the old one, about 700 ms on
 * Material's emphasized curve; with reduced motion it only fades in. Where there are no view transitions, the change
 * happens at once.
 */

/** A point on the screen (client coordinates), as a pointer event gives it. */
export interface LenziPoint {
  x: number;
  y: number;
}

/** How long the circle takes to cover the element, and the fade with reduced motion. */
export const LENZI_REVEAL_MS = 700;
export const LENZI_REVEAL_FADE_MS = 250;

/** The name the element takes while it changes (one change at a time on a page). */
const NAME = 'lenzi-reveal';

/** The old look stays as it is under the new one (no cross-fade, no adding of the two): once a document. */
const sheets = new WeakSet<Document>();
function prepare(document: Document): void {
  const view = document.defaultView;
  if (sheets.has(document) || !view?.CSSStyleSheet || !('adoptedStyleSheets' in document)) return;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(`::view-transition-old(${NAME}), ::view-transition-new(${NAME}) { animation: none; mix-blend-mode: normal; }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  sheets.add(document);
}

type Transition = { ready: Promise<void>; finished: Promise<void> };
type Transitions = Document & { startViewTransition?: (update: () => void | Promise<void>) => Transition; activeViewTransition?: Transition | null };

/**
 * Changes an element's look (`update` changes the DOM, at once), the new look growing over the old as a circle from
 * `from` (the element's middle without one). Resolves when it has finished. A view transition already running (a
 * mosaic's card growing) finishes first: a second would cut it short.
 */
export async function lenziRevealFrom(element: HTMLElement, from: LenziPoint | null, update: () => void, document: Document): Promise<void> {
  const running = (document as Transitions).activeViewTransition;
  if (running) await running.finished.catch(() => undefined);
  return reveal(element, from, update, document);
}

function reveal(element: HTMLElement, from: LenziPoint | null, update: () => void, document: Document): Promise<void> {
  const start = (document as Transitions).startViewTransition;
  if (!start) {
    update();
    return Promise.resolve();
  }
  prepare(document);
  const reduced = document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const previous = element.style.getPropertyValue('view-transition-name');
  element.style.setProperty('view-transition-name', NAME);
  const transition = start.call(document, update);
  void transition.ready
    .then(() => {
      const box = element.getBoundingClientRect();
      const x = (from?.x ?? box.left + box.width / 2) - box.left;
      const y = (from?.y ?? box.top + box.height / 2) - box.top;
      const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
      document.documentElement.animate(
        reduced ? { opacity: [0, 1] } : { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: reduced ? LENZI_REVEAL_FADE_MS : LENZI_REVEAL_MS,
          easing: 'cubic-bezier(0.2, 0, 0, 1)',
          pseudoElement: `::view-transition-new(${NAME})`,
        },
      );
    })
    .catch(() => undefined);
  return transition.finished
    .catch(() => undefined)
    .finally(() => {
      if (previous) element.style.setProperty('view-transition-name', previous);
      else element.style.removeProperty('view-transition-name');
    });
}
