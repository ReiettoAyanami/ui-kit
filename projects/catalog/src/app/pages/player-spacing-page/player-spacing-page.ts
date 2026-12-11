import { Component, DestroyRef, ElementRef, TemplateRef, ViewContainerRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgTemplateOutlet } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { LenziFigure, LenziPillOption, LenziPillToggle } from '@lenzi/ui-kit';
import { KNOB_STRONG_LENS, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass } from '@lenzi/ui-kit/backgrounds';
import { LenziSoundWave } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { Box, MorphMenus, MorphParts, SpringState, springStep } from '../../shared/spring';

/** The volume's menu out of its button (Menu open's, lenzi 2026-12-11: "implementa la finestra di ieri per il volume"). */
const VOLUME_MENU = { width: 288, height: 56, radius: 20 };

/** Where the volume's menu stands open: 8 over the bar's top, at its end (never past the frame's sides, 8 in). */
export function volumeBox(bar: Box, frame: Box): Box {
  const width = Math.min(VOLUME_MENU.width, frame.width - 16);
  const x = bar.x + bar.width - width;
  return { x: Math.max(8, Math.min(frame.width - 8 - width, x)), y: bar.y - 8 - VOLUME_MENU.height, width, height: VOLUME_MENU.height };
}

/**
 * The lyrics' page out of its button as iOS opens an app (lenzi, 2026-12-11: "clicking it will directly show the page,
 * no popup an actual page like spotify"): the whole window, its way longer than a menu's, so a little slower and
 * calmer.
 */
export const PAGE_SPRING = { responseMs: 460, bounce: 14 };

/**
 * The knob's way back to the start on a new song (lenzi, 2026-12-11: "fare l'effetto spring l'handle torna indietro
 * quando torna indietro al next song"): a spring a little slower than the menus' (the way is longer), with their bounce.
 */
export const HANDLE_SPRING = { responseMs: 420, bounce: 30 };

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
  imports: [ChooseButton, LenziFigure, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass, LenziPillToggle, LenziSoundWave, MatIconModule, NgTemplateOutlet],
  templateUrl: './player-spacing-page.html',
  styleUrl: './player-spacing-page.css',
  host: { '(document:keydown.escape)': 'escape()', '(document:pointerdown)': 'outside($event)', '(window:resize)': 'placeAll()' },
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
  /** The volume, 0 to 100; 0 muted (Menu open's: its menu holds the slider and the speaker that mutes). */
  protected readonly volume = signal(70);
  protected readonly muted = computed(() => this.volume() === 0);
  private volumeBefore = 70;
  protected readonly current = computed(() => lineAt(this.position()));
  protected readonly lyrics = LYRICS;

  /**
   * The knob on its way to where the song is after a jump (a new song, back to the start, a line of the lyrics), on a
   * spring, in seconds: past the start as it bounces (lenzi, 2026-12-11: "fare l'effetto spring l'handle torna
   * indietro quando torna indietro al next song"); null when it follows the song.
   */
  private readonly handle = signal<number | null>(null);
  /** Where the knob and the wave's played part are, s (within the song). */
  protected readonly shown = computed(() => Math.min(DURATION, Math.max(0, this.handle() ?? this.position())));
  /** How far past the start the knob bounces, px (the rail's px for each second, measured when it set off). */
  protected readonly past = computed(() => {
    const at = this.handle();
    return at !== null && at < 0 ? (at / DURATION) * this.railWidth : 0;
  });
  private railWidth = 0;
  private spring: SpringState | null = null;
  private springFrame: number | null = null;

  /**
   * The lyrics' button (lenzi, 2026-12-11: "intendevo una cosa fissa tipo sul tasto per il menu delle lyrics"): the
   * pointer on it, a little window with the line sung now, one line, the next coming up from under it (`peek`, the
   * bar's key; lenzi, 2026-12-11: "mostra solo una linea nel preview con animazione da giù a su"); pressed, the lyrics'
   * page over the whole window, as Spotify's, the bar H at its foot (lenzi: "an actual page like spotify", "with the new
   * bar of course").
   */
  protected readonly peek = signal<string | null>(null);
  /** The menu open, `<bar>:<kind>` (one at a time, on every bar). */
  protected readonly menu = signal<string | null>(null);
  private closing: ReturnType<typeof setTimeout> | null = null;
  private opening: ReturnType<typeof setTimeout> | null = null;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = this.host.ownerDocument.defaultView;
  private readonly still = !!this.view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  /** The menus out of their buttons, each on its spring (Menu open's). */
  protected readonly morphs = new MorphMenus(this.view, (key) => this.parts(key));

  /** The lyrics' page open, and the bar whose button opened it (it goes back into that button). */
  protected readonly lyricsOpen = signal(false);
  private lyricsFrom: string | null = null;
  private readonly pageMorph = new MorphMenus(this.view, () => this.pageParts(), PAGE_SPRING.responseMs, PAGE_SPRING.bounce);
  private readonly lyricsLayer = viewChild.required<TemplateRef<unknown>>('lyricsLayer');
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private layer: OverlayRef | null = null;
  private detaching: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const host = this.host;
    const destroyRef = inject(DestroyRef);
    // it plays: a tenth of a second every tenth; at the end, again from the start (repeating) or stopped
    const playing = setInterval(() => {
      if (!this.playing() || this.scrubbing()) return;
      const next = this.position() + 0.1;
      if (next < DURATION) this.position.set(next);
      else if (this.repeat() === 'off') {
        this.jump(0);
        this.playing.set(false);
      } else this.jump(0);
    }, 100);
    const letGo = () => this.scrubbing.set(false);
    host.ownerDocument.addEventListener('pointerup', letGo);
    host.ownerDocument.addEventListener('pointercancel', letGo);
    afterNextRender(() => {
      const update = () => {
        const next: Record<string, Vertical | null> = {};
        for (const bar of host.querySelectorAll<HTMLElement>('[data-bar]')) next[bar.dataset['bar']!] = vertical(bar);
        this.measures.set(next);
        this.morphs.placeAll();
      };
      const timer = setTimeout(update, 400);
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
      host.querySelectorAll('[data-bar]').forEach((bar) => observer?.observe(bar));
      destroyRef.onDestroy(() => {
        clearTimeout(timer);
        observer?.disconnect();
      });
    });
    // the menu open, out of its button; the others back into theirs
    effect(() => {
      const open = this.menu();
      const keys = [...this.mocks().map((mock) => `${mock.key}:volume`), 'page:volume'];
      untracked(() => this.morphs.show(open, keys));
    });
    // the lyrics' page keeps the line sung now a third of the way down as the song goes on (as Spotify's); opened, it
    // is there at once
    let wasOpen = false;
    effect(() => {
      const index = this.current()?.index;
      const open = this.lyricsOpen();
      untracked(() => {
        const opened = open && !wasOpen;
        wasOpen = open;
        if (index === undefined || !open) return;
        // once it is drawn; only its list scrolls, never the page
        setTimeout(() => {
          const list = host.ownerDocument.querySelector<HTMLElement>('.lyrics-page .all');
          const line = list?.querySelector<HTMLElement>(`[data-line="${index}"]`);
          if (!list || !line) return;
          const top = line.offsetTop - list.clientHeight * 0.35 + line.offsetHeight / 2;
          list.scrollTo?.({ top, behavior: opened || this.still ? 'auto' : 'smooth' });
        });
      });
    });
    destroyRef.onDestroy(() => {
      clearInterval(playing);
      host.ownerDocument.removeEventListener('pointerup', letGo);
      host.ownerDocument.removeEventListener('pointercancel', letGo);
      this.cancel();
      this.morphs.destroy();
      this.pageMorph.destroy();
      if (this.detaching) clearTimeout(this.detaching);
      this.layer?.dispose();
      if (this.springFrame !== null) this.view?.cancelAnimationFrame(this.springFrame);
    });
  }

  /** The wave dragged: the knob under the finger, no spring. */
  protected seek(seconds: number): void {
    this.stopSpring();
    this.position.set(Math.min(DURATION, Math.max(0, seconds)));
  }

  /** A jump (a new song, back to the start, a line of the lyrics): the song there at once, the knob after it on a spring. */
  protected jump(seconds: number): void {
    const from = this.handle() ?? this.position();
    const to = Math.min(DURATION, Math.max(0, seconds));
    this.position.set(to);
    if (this.still || !this.view?.requestAnimationFrame || Math.abs(from - to) < 0.5) return this.stopSpring();
    this.railWidth = this.host.querySelector('.seek')?.getBoundingClientRect().width ?? 0;
    this.spring = { x: from, v: this.spring?.v ?? 0, target: to };
    this.handle.set(from);
    if (this.springFrame !== null) return;
    let last = this.view.performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!this.spring) return;
      // it lands where the song is now (it goes on playing meanwhile); in seconds, so it rests within a twentieth
      this.spring = springStep({ ...this.spring, target: this.position() }, dt, HANDLE_SPRING.responseMs / 1000, 1 - HANDLE_SPRING.bounce / 100, 0.05);
      if (this.spring.x === this.spring.target && this.spring.v === 0) return this.stopSpring();
      this.handle.set(this.spring.x);
      this.springFrame = this.view!.requestAnimationFrame(tick);
    };
    this.springFrame = this.view.requestAnimationFrame(tick);
  }

  private stopSpring(): void {
    if (this.springFrame !== null) this.view?.cancelAnimationFrame(this.springFrame);
    this.springFrame = null;
    this.spring = null;
    this.handle.set(null);
  }

  /** Previous: back to the start (a few seconds in, the start of this song; there is one song here). */
  protected previous(): void {
    this.jump(0);
  }

  /** Next: one song here, so from its start again, playing. */
  protected next(): void {
    this.jump(0);
    this.playing.set(true);
  }

  protected cycleRepeat(): void {
    this.repeat.update((r) => ({ off: 'all', all: 'one', one: 'off' } as const)[r]);
  }

  protected toggleMute(): void {
    if (this.volume() > 0) {
      this.volumeBefore = this.volume();
      this.volume.set(0);
    } else this.volume.set(this.volumeBefore || 70);
  }

  protected isOpen(bar: string, kind: 'volume'): boolean {
    return this.menu() === `${bar}:${kind}`;
  }

  /** On the lyrics' button: the window after a moment (a pointer only passing by opens nothing); not over its menu. */
  protected peekLyrics(key: string): void {
    this.cancel();
    if (key === 'page' || this.lyricsOpen() || this.peek() === key) return;
    this.opening = setTimeout(() => this.peek.set(key), 120);
  }

  /** Away from it: the window closes after a moment. */
  protected leave(): void {
    if (this.opening) clearTimeout(this.opening);
    this.opening = null;
    this.closing = setTimeout(() => this.peek.set(null), 160);
  }

  /** A menu's button pressed: its menu out of it, or back into it; the lyrics' window gives way to it. */
  protected toggleMenu(bar: string, kind: 'volume'): void {
    this.cancel();
    this.peek.set(null);
    const key = `${bar}:${kind}`;
    this.menu.update((open) => (open === key ? null : key));
  }

  protected closeMenus(): void {
    this.menu.set(null);
  }

  /** Escape: the menu open first, then the lyrics' page. */
  protected escape(): void {
    if (this.menu()) this.menu.set(null);
    else if (this.lyricsOpen()) this.toggleLyricsPage(null);
  }

  /**
   * The lyrics' button pressed: the page out of it over the whole window (a layer of the CDK's, over the catalog), or,
   * open, back into the button it came out of. The layer goes once the page is back in (the page behind scrolls again).
   */
  protected toggleLyricsPage(bar: string | null): void {
    this.cancel();
    this.peek.set(null);
    this.menu.set(null);
    if (this.lyricsOpen()) {
      this.lyricsOpen.set(false);
      this.pageMorph.show(null, ['lyrics-page']);
      if (this.detaching) clearTimeout(this.detaching);
      this.detaching = setTimeout(() => {
        if (!this.lyricsOpen()) this.layer?.detach();
      }, 900);
      return;
    }
    if (bar && bar !== 'page') this.lyricsFrom = bar;
    if (this.detaching) clearTimeout(this.detaching);
    this.layer ??= this.overlay.create({ scrollStrategy: this.overlay.scrollStrategies.block() });
    if (!this.layer.hasAttached()) this.layer.attach(new TemplatePortal(this.lyricsLayer(), this.viewContainer));
    this.lyricsOpen.set(true);
    this.pageMorph.show('lyrics-page', ['lyrics-page']);
  }

  protected placeAll(): void {
    this.morphs.placeAll();
    this.pageMorph.placeAll();
  }

  /** A press outside the open menu and its button closes it. */
  protected outside(event: Event): void {
    const open = this.menu();
    const target = event.target as Element | null;
    if (!open || !target?.closest) return;
    if (target.closest(`[data-menu="${open}"]`) || target.closest(`[data-menu-button="${open}"]`)) return;
    this.menu.set(null);
  }

  /** The lyrics' page's parts: the layer the whole window, out of the button of the bar that opened it. */
  private pageParts(): MorphParts | null {
    const document = this.host.ownerDocument;
    const frame = document.querySelector<HTMLElement>('.lyrics-layer');
    const menu = frame?.querySelector<HTMLElement>('.lyrics-page');
    const button = document.querySelector<HTMLElement>(`[data-lyrics-button="${this.lyricsFrom ?? this.mocks()[0]!.key}"]`);
    if (!frame || !menu || !button) return null;
    return { frame, button, menu, to: (_button, whole) => whole, radius: 0 };
  }

  /** A menu's parts as they are now: its frame the bar's stage (or the lyrics' page), its box open from the bar's. */
  private parts(key: string): MorphParts | null {
    const [bar] = key.split(':') as [string, 'volume'];
    const document = this.host.ownerDocument;
    const barElement =
      bar === 'page' ? document.querySelector<HTMLElement>('.lyrics-layer .page-dock .bar') : this.host.querySelector<HTMLElement>(`[data-bar="${bar}"]`);
    const frame = barElement?.closest<HTMLElement>(bar === 'page' ? '.lyrics-layer' : '.stage');
    const button = document.querySelector<HTMLElement>(`[data-menu-button="${key}"]`);
    const menu = document.querySelector<HTMLElement>(`[data-menu="${key}"]`);
    if (!barElement || !frame || !button || !menu) return null;
    const origin = frame.getBoundingClientRect();
    const rect = barElement.getBoundingClientRect();
    const barBox: Box = { x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height };
    return {
      frame,
      button,
      menu,
      to: (_button, frameBox) => volumeBox(barBox, frameBox),
      radius: VOLUME_MENU.radius,
    };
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
