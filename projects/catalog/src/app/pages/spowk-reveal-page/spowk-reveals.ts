import { LenziRevealShape } from '@lenzi/ui-kit/media';

/**
 * How the album's colours spread over Spowk's home from the Play pressed (lenzi, 2026-12-19: "fate in modo che
 * l'animazione parta macchia d'olio a partire dal play della card"): the proposals of /spowk-reveal, the kit's
 * `lenziRevealFrom` shapes. Now first, to compare. Kept apart from the page so the whole home reads them too.
 */
export interface SpowkReveal {
  key: LenziRevealShape;
  name: string;
  note: string;
}

export const REVEALS: readonly SpowkReveal[] = [
  {
    key: 'circle',
    name: 'Now · A circle',
    note: 'As it was: a sharp circle from the Play, 700 ms. To compare.',
  },
  {
    key: 'oil',
    name: 'A · Oil stain',
    note: 'A soft edge with seven lobes that grow at their own pace and breathe a little: never a perfect circle, a different stain each time. Fast out of the Play, slow at its end, 950 ms.',
  },
  {
    key: 'drops',
    name: 'B · Stain and drops',
    note: 'The stain throws a few small drops ahead of it, as a drop of oil falling, and swallows them as it spreads. A tighter edge, 900 ms.',
  },
  {
    key: 'seep',
    name: 'C · Seeping',
    note: 'A very soft, wide edge, like a dye soaking through cloth: slow to start, then it floods. The fewest lobes, the gentlest, 1.1 s.',
  },
];

/** The one on the whole home until lenzi chooses: the oil stain he asked for. */
export const SPOWK_BEST_REVEAL: LenziRevealShape = 'oil';
