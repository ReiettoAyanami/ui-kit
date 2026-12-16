import { Component, booleanAttribute, computed, input, numberAttribute, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziMarquee } from '@lenzi/ui-kit';
import { HOME_FROST, LenziFrost } from '@lenzi/ui-kit/backgrounds';

import { LenziAlbumPalette } from '../album-palette/album-palette';
import { LenziCoverArt, LenziCoverFit } from '../cover-art/cover-art';
import { LenziSoundWave } from '../sound-wave/sound-wave';

/**
 * What keeps the card's time (it fades in as the catalog's home's, lenzi 2026-12-15: "make it so the blur fades at the
 * end like the home"). On the frost's edge, stopped: a line lit as far as it got (`progress`), the track's wave still
 * (`wave`), or nothing (`soft`: only the fade); playing, the wave alive there. Then (lenzi, 2026-12-15: "al posto di
 * linea fammi mockup per outline che fa segnatempo e barra ... che torna ad essere puntini quando si ferma, fammi mockup
 * in basso e in alto"): `outline`, the card's own outline lit around it as far as it got; `dots`, the wave at the foot,
 * on Play's row, fading as it goes under Play, the title taller over it; `dots-top`, the wave on the frost's edge, always
 * (dots stopped, bars playing).
 */
export type LenziCardEdge = 'progress' | 'wave' | 'soft' | 'outline' | 'dots' | 'dots-top';

/**
 * What a low card does (180 px tall or less: a mosaic's wide, short cell), where its foot would hide most of the cover
 * (lenzi, 2026-12-15: "questi mostrano troppo poco l'immagine, cambiali, fammi dei mockup per una soluzione"): `frost`,
 * as a tall one; `side`, its words in a column of frost on its left, coming in from the right, the cover sharp beside;
 * `float`, no frost, its words over the sharp cover with a soft shade under them; `slim`, one line, the title beside
 * Play, the dots on the frost's edge, no "Album, …".
 */
export type LenziCardLow = 'frost' | 'side' | 'float' | 'slim';

/**
 * How its frost comes in (lenzi, 2026-12-15: "aumenta la sfumatura un pochino. é troppo netta così", then "il blur deve
 * sì arrivare alla stessa altezza, ma il blur deve essere meno netto"): `short`, the home's mask (as it was); `soft`,
 * the same height on an ease curve, no edge; `progressive`, the same height, the blur itself growing (lighter blurs
 * first). The same for a small square's frost round Play. `eased` (80 px) and `hero` (100 px, as the kit home's hero)
 * start higher than the others: not what was asked, kept for a card that wants it. Then (lenzi, 2026-12-15: "i blur sono
 * ancora dei muri") the deep ones, as high again, the blur growing from nothing at the frost's top over a much longer
 * way, six blurs, on an S curve (`LenziFrost`'s `deep`): `half`, whole at half the frost's height; `two-thirds`, at two
 * thirds; `late-tint`, at two thirds, its tint and grain coming in later still. Round Play the same, as far out. And
 * lighter (lenzi, 2026-12-15: "abbassa i blur per permetter che si veda l'immagine", "non esagerato troppo"): their blur
 * about a third less than the home's (medium), `two-thirds-light` a little less still; the tint and grain lighter too;
 * the words helped by a soft shadow, not by more blur.
 */
export type LenziCardFade = 'short' | 'soft' | 'progressive' | 'eased' | 'hero' | 'half' | 'two-thirds' | 'two-thirds-light' | 'late-tint';

/**
 * When its title, too long for its one line, slides (`LenziMarquee`; lenzi, 2026-12-15: "metti testo scorrevole su una
 * sola linea con fade ambo i lati se il titolo é troppo lungo"; the catalog's Title marquee mockup): `always`, while the
 * card is pointed at or focused (`hover`), or while it plays (`playing`). Still, it shows its start, faded on the right.
 */
export type LenziCardTitleMotion = 'always' | 'hover' | 'playing';

/** Each fade's band, px, its frost's curve and, a deep one, its reach, its tint's start and reach (shares). */
interface CardFade {
  band: number;
  curve: 'home' | 'eased' | 'progressive' | 'deep';
  reach?: number;
  tintFrom?: number;
  tintReach?: number;
  /** A deep fade's whole blur, px, and how much of its tint and grain (`LenziFrost`'s `veil`). */
  blur?: number;
  veil?: number;
}

/** The deep fades' blur: medium, about a third less than the home's 56 px, and light, a little less still. */
const DEEP_MEDIUM = { blur: 38, veil: 0.75 };
const DEEP_LIGHT = { blur: 32, veil: 0.65 };

const FADES: Record<LenziCardFade, CardFade> = {
  short: { band: 40, curve: 'home' },
  soft: { band: 40, curve: 'eased' },
  progressive: { band: 40, curve: 'progressive' },
  eased: { band: 80, curve: 'eased' },
  hero: { band: 100, curve: 'home' },
  half: { band: 40, curve: 'deep', reach: 0.5, tintFrom: 0, tintReach: 0.5, ...DEEP_MEDIUM },
  'two-thirds': { band: 40, curve: 'deep', reach: 0.67, tintFrom: 0, tintReach: 0.67, ...DEEP_MEDIUM },
  'two-thirds-light': { band: 40, curve: 'deep', reach: 0.67, tintFrom: 0, tintReach: 0.67, ...DEEP_LIGHT },
  'late-tint': { band: 40, curve: 'deep', reach: 0.67, tintFrom: 0.25, tintReach: 0.9, ...DEEP_MEDIUM },
};

/**
 * A playlist, an album, an artist as a card (lenzi, 2026-12-14, a drawing of Spowk's card: no sign in a corner, no
 * strip at the foot, the title large at the foot, "Album, The Authors" under it, and a line, "Line is blur"; 2026-12-15:
 * the line is the top edge of the frost, "Sopra la linea la copertina nitida, sotto il frost del kit con titolo e
 * 'Album, The Authors'"; and "mettici anche un tasto play; quando quella card sta suonando, mostra sulla card una
 * piccola barra dinamica"): its cover all over it, sharp; from the title down the home's frost (`LenziFrost`); Play;
 * while it plays the player bar's wave alive on the frost's edge. A tap opens it.
 */
@Component({
  selector: 'lenzi-media-card',
  imports: [LenziCoverArt, LenziFrost, LenziMarquee, LenziSoundWave, MatIconModule],
  // Play in its own album's colours, always (lenzi, 2026-12-15: "ogni card deve usare i suoi colori per il play"):
  // the card's cover read into its palette, on the card, when it comes near the screen
  hostDirectives: [{ directive: LenziAlbumPalette, inputs: ['lenziAlbumPalette: cover'] }],
  templateUrl: './media-card.html',
  styleUrl: './media-card.css',
  host: {
    role: 'group',
    tabindex: '0',
    '[attr.aria-label]': 'title()',
    '[class.on]': 'playing()',
    '[attr.data-edge]': 'edge()',
    '[attr.data-low]': 'low()',
    '[attr.data-fade]': 'fade()',
    '[attr.data-frost]': 'curve()',
    '[style.--lenzi-card-fade-above.px]': 'band() - 40',
    '[class.fill]': 'fill()',
    '(click)': 'opened.emit()',
    '(keydown.enter)': 'opened.emit()',
    '(pointerenter)': 'pointed.set(true)',
    '(pointerleave)': 'pointed.set(false)',
    '(focusin)': 'focused.set(true)',
    '(focusout)': 'focused.set(false)',
  },
})
export class LenziMediaCard {
  readonly title = input.required<string>();
  /** Its kind and who made it, one line, as the app writes it ("Album, The Authors"; never joined by "·"). */
  readonly by = input('');
  /** Its cover; none (or one that does not load): the Type cover. */
  readonly cover = input<string | null | undefined>(null);
  /** Its id, for the Type cover's colours. */
  readonly id = input<string | null>(null);
  /** What the frost's edge does while it does not play. */
  readonly edge = input<LenziCardEdge>('soft');
  /** How far it got, 0 to 1 (where it was left; while it plays, where it is). */
  readonly progress = input(0, { transform: numberAttribute });
  /** It plays now: Pause, and the wave alive on the edge. */
  readonly playing = input(false, { transform: booleanAttribute });
  /** What plays's loudness along it, and how loud it is now (the wave's). */
  readonly peaks = input<readonly number[]>([]);
  readonly level = input<number | null>(null);
  /** What it does when it is low (180 px tall or less). */
  readonly low = input<LenziCardLow>('frost');
  /** How its cover fills it when it is not square (a wide or tall cell): the kit cover art's `fit`. */
  readonly coverFit = input<LenziCoverFit>('center');
  /** How its frost comes in from the bottom. */
  readonly fade = input<LenziCardFade>('short');
  /** As large as its cell (a mosaic's), not 4 by 5: its title grows with it. */
  readonly fill = input(false, { transform: booleanAttribute });
  /** When its title, too long for its one line, slides. */
  readonly titleMotion = input<LenziCardTitleMotion>('always');

  /** Pointed at, or focused (a key moved onto it or onto its Play). */
  protected readonly pointed = signal(false);
  protected readonly focused = signal(false);
  /** Its title slides now, if it is too long. */
  protected readonly titleRunning = computed(() => {
    const motion = this.titleMotion();
    if (motion === 'hover') return this.pointed() || this.focused();
    if (motion === 'playing') return this.playing();
    return true;
  });

  /** The card tapped: open its page. */
  readonly opened = output<void>();
  /** Play or Pause pressed: the app knows which from `playing`. */
  readonly toggled = output<void>();

  /**
   * Its wave moves more gently than the player bar's (lenzi, 2026-12-15: "make the animation of the bar smoother"): the
   * sound's level eased over 0.3 s (the bar's 0.1), the dots growing into bars and back over 0.5 s (the bar's 0.18).
   */
  protected readonly waveEase = 0.3;
  protected readonly waveGrow = 0.5;

  /** The frost's fade, px: it comes in over it (the line and the wave lie on its last 40 px, at the title's top). */
  protected readonly band = computed(() => FADES[this.fade()].band);
  /** How its frost comes in over that band (and round Play). */
  protected readonly curve = computed(() => FADES[this.fade()].curve);
  /** A deep fade's reach and its tint's (`LenziFrost`'s inputs); the others' not used. */
  protected readonly deep = computed(() => {
    const fade = FADES[this.fade()];
    return {
      reach: fade.reach ?? 0.6,
      tintFrom: fade.tintFrom ?? 0,
      tintReach: fade.tintReach ?? fade.reach ?? 0.6,
      blur: fade.blur ?? HOME_FROST.blur,
      veil: fade.veil ?? 1,
    };
  });

  /** Where the wave lies: on the frost's edge, at the foot (on Play's row), or nowhere (the outline keeps time). */
  protected wavePlace(): 'edge' | 'foot' | null {
    const edge = this.edge();
    if (edge === 'dots') return 'foot';
    if (edge === 'outline') return null;
    return edge === 'dots-top' || edge === 'wave' || this.playing() ? 'edge' : null;
  }

  protected press(event: Event): void {
    event.stopPropagation();
    this.toggled.emit();
  }
}
