import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziFigure, LenziPillOption, LenziPillToggle } from '@lenzi/ui-kit';
import { KNOB_STRONG_LENS, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass } from '@lenzi/ui-kit/backgrounds';
import { LenziSoundWave } from '@lenzi/ui-kit/media';

import { Measures, measure } from '../player-layouts-page/player-layouts-page';

/** One way of making the player bar of glass. */
export interface PlayerGlass {
  id: 'd' | 'e' | 'f' | 'g';
  letter: string;
  name: string;
  /** What it is, in a line. */
  note: string;
  /** Where the idea comes from. */
  source: string;
  /** Its measures, as its CSS sets them (the figures under it say what the browser made of them). */
  spec: string[];
}

/**
 * Four bars of Liquid Glass, each its own idea (lenzi, 2026-12-05: "Una variazione alla mia non é una proposta a se"),
 * all on what lenzi asked (2026-12-11: "Fammi solo proposte liquid glass, riduci un po' la tinta viola dev'essere
 * sottile come cosa, renderei la barra un po' squadratina per far vedere meglio l'immagine dell'album che deve anch'essa
 * rimanere quadrata"; "sposta shuffle/replay from start sulla destra"; "rendi l'icona piú grande"; the volume "con una
 * barra sempre orizzontale, popup, tipo windows").
 */
export const PLAYER_GLASSES: PlayerGlass[] = [
  {
    id: 'd',
    letter: 'D',
    name: 'Centre stage',
    note: 'Two rows in the middle: the controls over the wave. The cover as tall as the bar holds; shuffle, repeat and the volume at the end.',
    source: "Spotify's desktop bar, squared: its cover larger, its extras at the end.",
    spec: ['96 tall, 800 wide, corners 24', '12 in on every side', 'Cover 72, square, corner 12 (24 less 12)', 'Controls 44, then 4, then the wave 24', 'Play 44 (icon 28), the rest 40 (icon 24)', 'Columns 1fr, 360, 1fr, 24 apart: play in the middle'],
  },
  {
    id: 'e',
    letter: 'E',
    name: 'The cover is the end',
    note: 'One row; the cover is the bar’s start, as tall as the bar, its outer corners the bar’s. The wave the widest thing in the row.',
    source: "Apple Music's mini player and iOS widgets: the art fills its side to the edge.",
    spec: ['72 tall, 880 wide, corners 20', 'Cover 72, flush with the start, top and foot: Start, Top and Foot 0 on that side by design', 'Everything else 12 in', 'Play 44 (icon 28), the rest 40 (icon 24)', 'Groups 16 apart'],
  },
  {
    id: 'f',
    letter: 'F',
    name: 'Cover out of the bar',
    note: 'A low bar; the cover larger than it, standing up out of its start like a record on a shelf.',
    source: "A record sleeve on a shelf; Apple Music's Now Playing art lifting off its bar.",
    spec: ['64 tall, 860 wide, corners 20', 'Cover 88, square, corner 12, its foot 12 over the bar’s: 36 out over the top (not in the figures: they measure the bar, so its Start is the words’, past the cover)', 'Everything else 12 in', 'Play 40 (icon 28), the rest 40 (icon 24)', 'Groups 16 apart'],
  },
  {
    id: 'g',
    letter: 'G',
    name: 'Glass islands',
    note: 'The cover a square tile of glass of its own; beside it the bar: what plays and the controls over the wave, the extras at the end.',
    source: "Liquid Glass's groups: controls that belong together in one piece of glass, the rest apart (iOS 26's toolbars).",
    spec: ['Tile 96 square, corners 24; the cover 72 in it, corner 12', '8 between the tile and the bar', 'Bar 96 tall, 720 wide, corners 24, 12 in on every side', 'Controls 44, then 4, then the wave 24 across the whole bar'],
  },
];

/** A made-up track's loudness: parts that come and go, a beat (the Player layouts page's). */
const PEAKS = Array.from({ length: 240 }, (_, i) => {
  const part = 0.5 + 0.35 * Math.sin(i / 18) * Math.sin(i / 7.3);
  return Math.min(1, Math.max(0.05, part + (i % 4 === 0 ? 0.2 : 0) + 0.1 * Math.sin(i * 12.9898)));
});

/**
 * Spowk's player bar made of Liquid Glass (lenzi, 2026-12-11, after the Player layouts page: "Fammi altri mockup
 * rispettando questa richiesta o migliorandola. Cerca di seguire la direzione dove stiamo andando"): four bars, the volume
 * in a glass popup over its button, and the knob's light.
 */
@Component({
  selector: 'app-player-glass-page',
  imports: [LenziFigure, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass, LenziPillToggle, LenziSoundWave, MatIconModule],
  templateUrl: './player-glass-page.html',
  styleUrl: './player-glass-page.css',
})
export class PlayerGlassPage {
  protected readonly bars = PLAYER_GLASSES;
  protected readonly peaks = PEAKS;
  /** The music's knob a little larger, 8 × 28 (the kit's bar is 6 × 22), its lens strong (lenzi, 2026-12-11: "fai la
   * manopola della musica leggermente piú grande e rendi l'effetto lente molto forte"): the glass's effects, not its
   * lens's size ("Non cosí grande ... blurra leggermente"). */
  protected readonly strongLens = KNOB_STRONG_LENS;
  protected readonly item = { title: 'Night Glass', by: 'Lowk, Mira Sol' };

  /** How much violet the glass has (lenzi: "riduci un po' la tinta viola dev'essere sottile"; the kit's bar has 50 %). */
  protected readonly tint = signal(12);
  protected readonly tintOptions: LenziPillOption<number>[] = [
    { value: 6, label: 'Tint 6 %' },
    { value: 12, label: 'Tint 12 %' },
    { value: 20, label: 'Tint 20 %' },
  ];
  protected readonly boxes = signal(false);
  protected readonly boxOptions: LenziPillOption<boolean>[] = [
    { value: false, label: 'Boxes hidden' },
    { value: true, label: 'Boxes shown' },
  ];

  /** Which bar's volume is open (D's at first, so it is seen). */
  protected readonly open = signal<string | null>('d');
  protected readonly volume = signal(70);
  protected readonly shuffle = signal(true);
  private volumeBefore = 70;

  /** The two knobs shown held, larger. */
  private readonly heldNow = viewChild<LenziGlassKnob>('heldNow');
  private readonly heldProposed = viewChild<LenziGlassKnob>('heldProposed');

  /** Each bar's measures, by its id. */
  protected readonly measures = signal<Record<string, Measures | null>>({});

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // held as a finger holds them, for good: their glass shown
      this.heldNow()?.held.set(true);
      this.heldProposed()?.held.set(true);
      const update = () => {
        const next: Record<string, Measures | null> = {};
        for (const bar of host.querySelectorAll<HTMLElement>('[data-bar]')) next[bar.dataset['bar']!] = measure(bar);
        this.measures.set(next);
      };
      // the knobs and the wave settle a frame or two after the first render
      const timer = setTimeout(update, 300);
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
      host.querySelectorAll('[data-bar]').forEach((bar) => observer?.observe(bar));
      destroyRef.onDestroy(() => {
        clearTimeout(timer);
        observer?.disconnect();
      });
    });
  }

  protected toggleVolume(id: string): void {
    this.open.update((open) => (open === id ? null : id));
  }

  protected toggleMute(): void {
    if (this.volume() > 0) {
      this.volumeBefore = this.volume();
      this.volume.set(0);
    } else {
      this.volume.set(this.volumeBefore || 70);
    }
  }

  protected volumeIcon(): string {
    const volume = this.volume();
    return volume === 0 ? 'volume_off' : volume < 50 ? 'volume_down' : 'volume_up';
  }

  protected px(value: number | undefined): string {
    return value === undefined ? '—' : `${value} px`;
  }
}
