import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziFigure, LenziPillOption, LenziPillToggle } from '@lenzi/ui-kit';
import { KNOB_STRONG_LENS, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass } from '@lenzi/ui-kit/backgrounds';
import { LenziSoundWave } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';

/** A bar on the page: its layout. Every bar plays, seeks and has the lyrics' button: its window on the pointer, its menu pressed. */
export interface SpacingMock {
  key: string;
  layout: 'now' | 'h' | 'h2' | 'i' | 'j';
  name: string;
  note: string;
  spec: string[];
}

/**
 * The bar as it is, three ways of spacing it up and down, each its own idea (lenzi, 2026-12-05: "Una variazione alla
 * mia non é una proposta a se"), and the lyrics' window (lenzi, 2026-12-11: "abbiamo sempre problemi di spacing in
 * verticale ora, fammi dei nuovi mockup"; "voglio implementare un effetto hover che apre una finestrella con la linea
 * corrente di testo per le lyrics").
 */
export const SPACING_MOCKS: SpacingMock[] = [
  {
    key: 'now',
    layout: 'now',
    name: 'Now · Menu open’s bar',
    note: 'Three lines: the controls’ middles 34 from the top, the words’ and the end’s 48, the wave’s 72; nothing at the end lines up with the controls beside it. Between play and the wave 4; the knob, 28 in a row of 24, 2 under play and 10 over the foot.',
    spec: [],
  },
  {
    key: 'h',
    layout: 'h',
    name: 'H · Two lines',
    note: 'Everything on two lines. On the first the title and the artist, the controls and the end’s buttons, all their middles at 32; on the second the wave, as wide as all of it, and its times. The cover as tall as both.',
    spec: ['100 tall, 880 wide, corners 24', 'Top 12, the first line 40, 12, the wave 24, foot 12', 'Cover 76, square, corner 12', 'The words a block of 36 in the first line', 'Play 40 (icon 24), the rest 40 (icon 24)', 'The knob 28 on the wave: 10 from play, 10 from the foot'],
  },
  {
    key: 'i',
    layout: 'i',
    name: 'I · One line',
    note: 'Everything on one line, its middle the bar’s: the cover, the words, the controls, the wave between its times, the end’s buttons.',
    spec: ['72 tall, 960 wide, corners 20', '12 over and under everything', 'Cover 48, corner 8', 'Play 44, the rest 40', 'The wave 24 between its times, the knob 28 on it: 10 from the top and the foot'],
  },
  {
    key: 'j',
    layout: 'j',
    name: 'J · The wave on the edge',
    note: 'The wave is the bar’s top edge, half over it; under it everything on one line. Where it is never crowds the controls; its times left out (where it is, said only to a screen reader).',
    spec: ['84 tall, 880 wide, corners 20', 'The wave 24 on the top edge, its middle on it', '12 under the wave’s half, then the line 48, 12 over the foot', 'Cover 48, corner 8', 'Play 44, the rest 40'],
  },
];

/**
 * The Player H page (lenzi, 2026-12-11: "the h let's make me a page", after "Continuiamo da ieri dall H ... facciamo
 * modo di perfezionare il design"): H as it was chosen on Player spacing, and H perfected, each measured the same way.
 */
export const H_MOCKS: SpacingMock[] = [
  {
    key: 'h',
    layout: 'h',
    name: 'H · Two lines',
    note: 'Everything on two lines. On the first the title and the artist, the controls and the end’s buttons, all their middles at 32; on the second the wave, as wide as all of it, and its times. The cover as tall as both.',
    spec: ['100 tall, 880 wide, corners 24', 'Top 12, the first line 40, 12, the wave 24, foot 12', 'Cover 76, square, corner 12', 'The words a block of 36 in the first line', 'Play 40 (icon 24), the rest 40 (icon 24)', 'The knob 28 on the wave: 10 from play, 10 from the foot'],
  },
  // H perfected, not a proposal of its own (lenzi, 2026-12-11: "Continuiamo da ieri dall H ... facciamo modo di
  // perfezionare il design"): what the measures found wrong in it, put right
  {
    key: 'h2',
    layout: 'h2',
    name: 'H refined',
    note: 'H with what its measures found wrong put right: as much room under everything as over it, the end as far in as the cover, one rhythm between all the buttons.',
    spec: [
      '102 tall (was 100): the knob, 28 on a wave of 24, stuck out 2 into the foot; now 12 over everything and 12 under it',
      'Cover 78 (was 76), still as tall as both lines',
      'The ⋯ stood 20 from the end, the cover 12 from the start: the end’s buttons go 8 into the padding, as the 3:47 under them',
      'The end’s buttons 8 apart (were 4), as previous, play and next',
      'Kept: the first line 40 with every middle at 32, 10 from play to the knob, play in the middle of the bar',
    ],
  },
];

/** A made-up song's lines, from the second each starts, the whole song long (not a real song's). */
export const LYRICS: readonly (readonly [number, string])[] = [
  [10, 'Lights on the water, no one awake'],
  [17, 'I keep the night in a glass for your sake'],
  [24, 'Every reflection a door left ajar'],
  [31, 'Every door leading back where you are'],
  [38, 'Hold it up, hold it up to the light'],
  [45, 'Everything bends when it’s held just right'],
  [52, 'Night glass, night glass'],
  [57, 'Show me the shape of what didn’t last'],
  [63, 'Night glass, night glass'],
  [68, 'Turning the future back into the past'],
  [75, '♪'],
  [84, 'Cold on my fingers, warm in my hand'],
  [91, 'A whole little sky I can understand'],
  [98, 'Hold it up, hold it up to the light'],
  [105, 'Everything bends when it’s held just right'],
  [112, 'Night glass, night glass'],
  [117, 'Show me the shape of what didn’t last'],
  [123, 'Night glass, night glass'],
  [128, 'Turning the future back into the past'],
  [135, '♪'],
  [150, 'Somebody somewhere is turning a key'],
  [157, 'Somebody somewhere is looking for me'],
  [164, 'I’ll leave the glass on the sill by the door'],
  [171, 'Full of the night that we came here for'],
  [180, 'Night glass, night glass'],
  [185, 'Show me the shape of what didn’t last'],
  [191, 'Night glass, night glass'],
  [196, 'Turning the future back into the past'],
  [204, '♪'],
];

/** The line sung at a second, and its place; before the first, none. */
export function lineAt(seconds: number): { index: number; text: string } | null {
  let index = -1;
  for (let i = 0; i < LYRICS.length; i++) if (LYRICS[i]![0] <= seconds) index = i;
  return index < 0 ? null : { index, text: LYRICS[index]![1] };
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** What the browser made of a bar up and down: the lines its things stand on, and the room round them. */
export interface Vertical {
  /** The middles things stand on, px from the bar's top (within a px, one). */
  lines: number[];
  /** From the bar's top to the highest thing, and from the lowest to its foot. */
  top: number;
  foot: number;
  /** From play's foot to the wave's knob, px (none when they are side by side). */
  gap: number | null;
}

/** What stands on a line (the cover is as tall as the rows: it stands on none, but has room round it). */
const ON_LINES = '.words, .controls .icon mat-icon, .play, .time, lenzi-sound-wave, .side .icon mat-icon';
const SEEN = `.cover, ${ON_LINES}`;

export function vertical(bar: HTMLElement): Vertical | null {
  const box = bar.getBoundingClientRect();
  const rects = (selector: string) => [...bar.querySelectorAll<HTMLElement>(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
  const seen = rects(SEEN);
  if (!seen.length || box.height === 0) return null;
  const round = (n: number) => Math.round(n * 2) / 2;
  const lines: number[] = [];
  for (const middle of rects(ON_LINES).map((r) => round(r.top + r.height / 2 - box.top)).sort((a, b) => a - b)) {
    if (!lines.length || middle - lines[lines.length - 1]! > 1) lines.push(middle);
  }
  const knob = bar.querySelector('.seek lenzi-glass-knob .solid')?.getBoundingClientRect();
  const play = bar.querySelector('.play')?.getBoundingClientRect();
  const all = knob ? [...seen, knob] : seen;
  const gap = knob && play && knob.top >= play.bottom - 1 ? round(knob.top - play.bottom) : null;
  return {
    lines,
    top: round(Math.min(...all.map((r) => r.top - box.top))),
    foot: round(Math.min(...all.map((r) => box.bottom - r.bottom))),
    gap,
  };
}

/** A made-up track's loudness (the Player glass page's). */
const PEAKS = Array.from({ length: 240 }, (_, i) => {
  const part = 0.5 + 0.35 * Math.sin(i / 18) * Math.sin(i / 7.3);
  return Math.min(1, Math.max(0.05, part + (i % 4 === 0 ? 0.2 : 0) + 0.1 * Math.sin(i * 12.9898)));
});

const DURATION = 227;


@Component({
  selector: 'app-player-spacing-page',
  imports: [ChooseButton, LenziFigure, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass, LenziPillToggle, LenziSoundWave, MatIconModule],
  templateUrl: './player-spacing-page.html',
  styleUrl: './player-spacing-page.css',
  host: { '(document:keydown.escape)': 'closeLyrics()', '(document:pointerdown)': 'outside($event)' },
})
export class PlayerSpacingPage {
  /** Which page: Player spacing (the bar spaced three ways), or Player H (H perfected); from the route's data. */
  readonly variant = input<'spacing' | 'h'>('spacing');
  /** The page's key, for its "Choose this" (lenzi, 2026-12-11: "un tasto che automaticamente di conferma il design"). */
  protected readonly pageKey = computed(() => (this.variant() === 'h' ? 'player-h' : 'player-spacing'));
  protected readonly mocks = computed(() => (this.variant() === 'h' ? H_MOCKS : SPACING_MOCKS));
  protected readonly peaks = PEAKS;
  protected readonly duration = DURATION;
  protected readonly strongLens = KNOB_STRONG_LENS;
  protected readonly item = { title: 'Night Glass', by: 'Lowk, Mira Sol' };
  protected readonly clock = clock;

  protected readonly guides = signal(true);
  protected readonly guideOptions: LenziPillOption<boolean>[] = [
    { value: true, label: 'Lines shown' },
    { value: false, label: 'Lines hidden' },
  ];
  protected readonly measures = signal<Record<string, Vertical | null>>({});

  /** Where the song is, s; it plays from 1:24. */
  protected readonly position = signal(84);
  protected readonly playing = signal(true);
  /** The wave held: where it is follows the finger, not the clock. */
  protected readonly scrubbing = signal(false);
  protected readonly shuffle = signal(true);
  protected readonly repeat = signal<'off' | 'all' | 'one'>('off');
  protected readonly muted = signal(false);
  protected readonly current = computed(() => lineAt(this.position()));
  /** The line after the one sung now. */
  protected readonly nextLine = computed(() => {
    const index = (this.current()?.index ?? -1) + 1;
    return index < LYRICS.length ? LYRICS[index]![1] : null;
  });
  protected readonly lyrics = LYRICS;
  /**
   * The lyrics' button (lenzi, 2026-12-11: "intendevo una cosa fissa tipo sul tasto per il menu delle lyrics"): the
   * pointer on it, a little window with the line sung now (`peek`, the bar's key); pressed, the lyrics' menu, every
   * line, the one sung now lit (`open`).
   */
  protected readonly peek = signal<string | null>(null);
  protected readonly open = signal<string | null>(null);
  private closing: ReturnType<typeof setTimeout> | null = null;
  private opening: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    // it plays: a tenth of a second every tenth; at the end, again from the start (repeating) or stopped
    const playing = setInterval(() => {
      if (!this.playing() || this.scrubbing()) return;
      const next = this.position() + 0.1;
      if (next < DURATION) this.position.set(next);
      else if (this.repeat() === 'off') {
        this.position.set(0);
        this.playing.set(false);
      } else this.position.set(0);
    }, 100);
    const letGo = () => this.scrubbing.set(false);
    host.ownerDocument.addEventListener('pointerup', letGo);
    host.ownerDocument.addEventListener('pointercancel', letGo);
    afterNextRender(() => {
      const update = () => {
        const next: Record<string, Vertical | null> = {};
        for (const bar of host.querySelectorAll<HTMLElement>('[data-bar]')) next[bar.dataset['bar']!] = vertical(bar);
        this.measures.set(next);
      };
      const timer = setTimeout(update, 400);
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
      host.querySelectorAll('[data-bar]').forEach((bar) => observer?.observe(bar));
      destroyRef.onDestroy(() => {
        clearTimeout(timer);
        observer?.disconnect();
      });
    });
    // the menu keeps the line sung now in its middle as the song goes on
    effect(() => {
      const index = this.current()?.index;
      const open = this.open();
      untracked(() => {
        if (index === undefined || !open) return;
        // once it is drawn; only its list scrolls, never the page
        setTimeout(() => {
          const list = host.querySelector<HTMLElement>('.lyrics-menu .all');
          const line = list?.querySelector<HTMLElement>(`[data-line="${index}"]`);
          if (list && line) list.scrollTo?.({ top: line.offsetTop - list.clientHeight / 2 + line.offsetHeight / 2, behavior: 'smooth' });
        });
      });
    });
    destroyRef.onDestroy(() => {
      clearInterval(playing);
      host.ownerDocument.removeEventListener('pointerup', letGo);
      host.ownerDocument.removeEventListener('pointercancel', letGo);
      this.cancel();
    });
  }

  protected seek(seconds: number): void {
    this.position.set(Math.min(DURATION, Math.max(0, seconds)));
  }

  /** Previous: back to the start (a few seconds in, the start of this song; there is one song here). */
  protected previous(): void {
    this.seek(0);
  }

  /** Next: one song here, so from its start again, playing. */
  protected next(): void {
    this.seek(0);
    this.playing.set(true);
  }

  protected cycleRepeat(): void {
    this.repeat.update((r) => ({ off: 'all', all: 'one', one: 'off' } as const)[r]);
  }

  /** On the lyrics' button: the window after a moment (a pointer only passing by opens nothing); not over its menu. */
  protected peekLyrics(key: string): void {
    this.cancel();
    if (this.open() === key || this.peek() === key) return;
    this.opening = setTimeout(() => this.peek.set(key), 120);
  }

  /** Away from it: the window closes after a moment. */
  protected leave(): void {
    if (this.opening) clearTimeout(this.opening);
    this.opening = null;
    this.closing = setTimeout(() => this.peek.set(null), 160);
  }

  /** Pressed: its menu, or closed again; the window gives way to it. */
  protected toggleLyrics(key: string): void {
    this.cancel();
    this.peek.set(null);
    this.open.update((open) => (open === key ? null : key));
  }

  protected closeLyrics(): void {
    this.open.set(null);
  }

  /** A press outside the open menu and its button closes it. */
  protected outside(event: Event): void {
    const open = this.open();
    const target = event.target as Element | null;
    if (!open || !target?.closest) return;
    if (target.closest('.lyrics-menu') || target.closest('.lyrics-button')) return;
    this.open.set(null);
  }

  private cancel(): void {
    if (this.closing) clearTimeout(this.closing);
    if (this.opening) clearTimeout(this.opening);
    this.closing = this.opening = null;
  }

  protected px(value: number | null | undefined): string {
    return value === null || value === undefined ? '—' : `${value} px`;
  }
}
