import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziFigure, LenziPillOption, LenziPillToggle } from '@lenzi/ui-kit';
import { LenziGlassKnob, LenziGlassSlider } from '@lenzi/ui-kit/backgrounds';
import { LenziPlayerBar, LenziSoundWave } from '@lenzi/ui-kit/media';

/** One way of laying the player bar out. */
export interface PlayerLayout {
  id: 'a' | 'b' | 'c';
  letter: string;
  name: string;
  /** What it is, in a line. */
  note: string;
  /** Where its measures come from. */
  source: string;
  /** Its measures, as its CSS sets them (the figures under it say what the browser made of them). */
  spec: string[];
}

/**
 * Three ways of laying the bar out, each its own idea (lenzi, 2026-12-05: "Una variazione alla mia non é una proposta a
 * se"), all on one rule: every edge the same distance from what it holds (12 px), the corners inside following the
 * capsule's (Apple's concentric corners), sizes on Material's 4 px grid.
 */
export const PLAYER_LAYOUTS: PlayerLayout[] = [
  {
    id: 'a',
    letter: 'A',
    name: 'Two rows, centred',
    note: 'As now, but the controls and the wave a block in the middle of the height: as far from the top as from the foot.',
    source: "Spotify's desktop bar: controls over the progress, the two as one block.",
    spec: ['88 tall, 760 wide', '12 in on every side', 'Cover 64, corner 32 (the capsule’s 44 less 12)', 'Controls 36, then 4, then the wave 24', 'Columns 1fr, 360, 1fr, 24 apart', 'End 24: the volume’s rail, so its knob at full volume stays 15 in'],
  },
  {
    id: 'b',
    letter: 'B',
    name: 'One row',
    note: 'Everything on one line, the bar lower: what plays, the controls, the wave with its times, the volume.',
    source: "YouTube Music's and Apple Music's bars: one line, the progress the widest thing in it.",
    spec: ['64 tall, 880 wide', '12 in on every side', 'Cover 40, corner 20 (32 less 12)', 'Play 40, the rest 32', 'Groups 16 apart, inside 4', 'Play not in the middle: the controls follow what plays', 'End 24: the volume’s rail, so its knob at full volume stays 15 in'],
  },
  {
    id: 'c',
    letter: 'C',
    name: 'Wave under, wide',
    note: 'The cover as tall as both rows; over the wave the words, the controls and the volume; the wave as wide as the rest.',
    source: "SoundCloud's bar and its waveform: the track the widest thing, under everything else.",
    spec: ['96 tall, 760 wide', '12 in on every side', 'Cover 72, corner 36 (48 less 12)', 'Top row 40, then 8, then the wave 24', 'Cover to the rest 16', 'A column as wide as the cover at the end, so the controls stand in the middle of the bar'],
  },
];

/** What the browser made of a bar: how far its nearest things are from each edge, and its play button from its middle. */
export interface Measures {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** The play button's middle less the bar's, px (0: in the middle). */
  centre: number;
}

/** What is seen in a bar: the edges are measured to these (a knob's seen part, not its box, which has room around it). */
const SEEN = '.cover, .title, .by, .icon, .play, .time, lenzi-sound-wave, .rail, lenzi-glass-knob .solid';

/** How far a bar's seen things are from its edges. */
export function measure(bar: HTMLElement): Measures | null {
  const box = bar.getBoundingClientRect();
  const seen = [...bar.querySelectorAll<HTMLElement>(SEEN)].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
  if (!seen.length || box.width === 0) return null;
  const round = (n: number) => Math.round(n * 10) / 10;
  const play = bar.querySelector('.play')?.getBoundingClientRect();
  return {
    top: round(Math.min(...seen.map((b) => b.top - box.top))),
    bottom: round(Math.min(...seen.map((b) => box.bottom - b.bottom))),
    left: round(Math.min(...seen.map((b) => b.left - box.left))),
    right: round(Math.min(...seen.map((b) => box.right - b.right))),
    centre: play ? round(play.left + play.width / 2 - (box.left + box.width / 2)) : 0,
  };
}

/** A made-up cover: the mocks' gradient, as a picture for the kit's bar. */
const COVER =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7a"/><stop offset=".55" stop-color="#536"/><stop offset="1" stop-color="#213"/></linearGradient></defs><rect width="10" height="10" fill="url(#g)"/></svg>',
  );

/** A made-up track's loudness: parts that come and go, a beat. */
const PEAKS = Array.from({ length: 240 }, (_, i) => {
  const part = 0.5 + 0.35 * Math.sin(i / 18) * Math.sin(i / 7.3);
  return Math.min(1, Math.max(0.05, part + (i % 4 === 0 ? 0.2 : 0) + 0.1 * Math.sin(i * 12.9898)));
});

/**
 * Spowk's player bar laid out and spaced in several ways (lenzi, 2026-12-10: "lo spacing di sta barra é strano, fammi una
 * pagina di mockups per l'impaginazione, controlla bene padding e margini"): the kit's bar as it is, then three
 * proposals, each with the distances the browser measures from its edges.
 */
@Component({
  selector: 'app-player-layouts-page',
  imports: [LenziFigure, LenziGlassKnob, LenziGlassSlider, LenziPillToggle, LenziPlayerBar, LenziSoundWave, MatIconModule],
  templateUrl: './player-layouts-page.html',
  styleUrl: './player-layouts-page.css',
})
export class PlayerLayoutsPage {
  protected readonly layouts = PLAYER_LAYOUTS;
  protected readonly peaks = PEAKS;
  protected readonly item = { title: 'Night Glass', by: 'Lowk, Mira Sol', cover: COVER };
  protected readonly boxes = signal(false);
  protected readonly boxOptions: LenziPillOption<boolean>[] = [
    { value: false, label: 'Boxes hidden' },
    { value: true, label: 'Boxes shown' },
  ];
  /** Each bar's measures, by its id ("now", "a", "b", "c"). */
  protected readonly measures = signal<Record<string, Measures | null>>({});

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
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

  protected px(value: number | undefined): string {
    return value === undefined ? '—' : `${value} px`;
  }
}
