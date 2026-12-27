import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { lenziNextFrame } from '@lenzi/ui-kit';
import { BAR_GLASS, KNOB_STRONG_LENS, LenziGlassKnob, LenziGlassSlider, glassLens } from '@lenzi/ui-kit/backgrounds';

import { lenziCoverColor, lenziLyricAt, LenziLyricLine, LenziMediaItem, lenziPlayTime, LenziRepeat } from '../media';
import { LenziSoundWave } from '../sound-wave/sound-wave';
import { Box, MorphMenus, MorphParts, SpringState, springStep } from '../spring';

/** Whether the knob is on the song, seconds: under a third of one from it, at about its pace (it plays 1 a second). */
export const playerKnobLanded = ({ x, v, target }: SpringState) => Math.abs(x - target) < 0.3 && Math.abs(v) < 1.5;

/** The player bar's glass: the bar of pages', what is behind it blurred a little (lenzi, 2026-12-10). */
export const PLAYER_GLASS = { ...BAR_GLASS, blur: 3 };

/** The volume's menu, out of its button over the bar's end (the catalog's Menu open, lenzi 2026-12-11). */
const VOLUME_MENU = { width: 288, height: 56, radius: 20 };
/** The lyrics' line open: at most this wide, one line tall (12 round its 24), its corners. */
const LYRIC_BOX = { width: 420, height: 48, radius: 16 };

/** The menus' spring (Menu open's: 300 ms, bounce 30 %), the lyrics' page's (its way longer: slower, calmer), the knob's. */
const MENU_SPRING = { responseMs: 300, bounce: 30 };
export const PLAYER_PAGE_SPRING = { responseMs: 460, bounce: 14 };
export const PLAYER_KNOB_SPRING = { responseMs: 420, bounce: 30 };

/** Where the volume's menu stands open: 8 over the bar, at its end, never past the window's sides (8 in). */
export function playerVolumeBox(bar: Box, window: { width: number }): Box {
  const width = Math.min(VOLUME_MENU.width, window.width - 16);
  const x = Math.max(8 - bar.x, Math.min(window.width - 8 - width - bar.x, bar.width - width));
  return { x, y: -8 - VOLUME_MENU.height, width, height: VOLUME_MENU.height };
}

/**
 * Where the lyrics' line stands open: 8 over the bar, over its button (lenzi, 2026-12-11: "metti la preview sopra al
 * tasto"), its middle on the button's as far as the bar's sides let it; never wider than the bar.
 */
export function playerLyricBox(button: Box, bar: { width: number }): Box {
  const width = Math.min(LYRIC_BOX.width, bar.width);
  const x = Math.max(0, Math.min(bar.width - width, button.x + button.width / 2 - width / 2));
  return { x, y: -8 - LYRIC_BOX.height, width, height: LYRIC_BOX.height };
}

/**
 * What a wide bar does with the room it has (lenzi, 2026-12-20: "la prima pagina é ancora tutta impiccata nel centro":
 * the bar as wide as the page's content, no more 880 px; proposals on the catalog's Player wide page until lenzi
 * chooses): `grow`, H as it is, its wave as long as the bar (the simplest); `gathered`, the wave under the controls, 960
 * px at most, the title and the end's buttons out at the sides; `held`, all of it in the middle, 1280 px at most, the
 * glass as wide as the bar.
 */
export type LenziPlayerWide = 'grow' | 'gathered' | 'held';

/**
 * The bar of what plays, in the shell's dock (`lenziShellDock`): H, "Two lines" (lenzi, 2026-12-11, chosen on the
 * catalog's Player spacing and Player H pages: "Mi piace la H, tienila cosi com'é"). On the first line the cover's
 * neighbours, the title bold and who made it under it, previous, play and next in the middle, and shuffle, repeat, the
 * volume and the lyrics at the end; on the second the wave of where it is, as wide as the bar, with its times; the
 * cover as tall as both. The volume opens its menu out of its button as iOS opens an app; the lyrics, the line sung
 * now on the pointer, and pressed their own page over the window, as Spotify's, the bar at its foot. On a new song the
 * knob goes back on a spring. On a phone the cover, the words, play and next, and where it is as a line along its foot.
 */
@Component({
  selector: 'lenzi-player-bar',
  imports: [LenziGlassKnob, LenziGlassSlider, LenziSoundWave, MatIconModule, MatTooltipModule, NgTemplateOutlet],
  templateUrl: './player-bar.html',
  styleUrl: './player-bar.css',
  host: {
    role: 'region',
    '[attr.aria-label]': 'label()',
    // the cover's colour, for the lyrics' line and page
    '[style.--lenzi-player-tint]': 'coverColor()',
    '[class.idle]': '!item()',
    '[attr.data-wide]': 'wide()',
    '(document:keydown.escape)': 'escape()',
    '(document:pointerdown)': 'outside($event)',
    '(window:resize)': 'placeAll()',
  },
})
export class LenziPlayerBar {
  /** What plays; none: the bar says nothing plays, its controls off. */
  readonly item = input<LenziMediaItem | null>(null);
  readonly playing = input(false, { transform: booleanAttribute });
  /** Where it is and how long it lasts, in seconds. */
  readonly position = input(0, { transform: numberAttribute });
  readonly duration = input(0, { transform: numberAttribute });
  readonly shuffle = model(false);
  readonly repeat = model<LenziRepeat>('off');
  /** 0 to 100. */
  readonly volume = model(70);
  /**
   * How loud what plays is now, 0 to 1, a few times a second: the wave of where it is rises and falls with it (lenzi,
   * 2026-12-10: "facciamo che la barra è dinamica per il suono"). None: the wave as high as it goes while it plays.
   */
  readonly level = input<number | null>(null);
  /** What plays, its loudness along it (0 to 1 each, any number): the bars of where it is, as SoundCloud's. */
  readonly peaks = input<readonly number[]>([]);
  /**
   * Its words, synced (each line from the second it starts): the lyrics' button shows (lenzi, 2026-12-11). None: no
   * button (the app has no words for it).
   */
  readonly lyrics = input<readonly LenziLyricLine[] | null>(null);
  /** Its name for a screen reader. */
  readonly label = input('Player');
  /** What it does with the room when it is wide (a computer): `grow` when not said. A phone's bar is the same in all. */
  readonly wide = input<LenziPlayerWide>('grow');

  /** Play or pause pressed (the app decides which, from `playing`). */
  readonly toggled = output<void>();
  readonly previous = output<void>();
  readonly next = output<void>();
  /** A place in it chosen, in seconds (the wave, or a line of the lyrics). */
  readonly seek = output<number>();
  /** The cover or the words tapped: open what plays. */
  readonly opened = output<void>();

  protected readonly time = lenziPlayTime;
  protected readonly strongLens = KNOB_STRONG_LENS;
  protected readonly repeatIcon = computed(() => (this.repeat() === 'one' ? 'repeat_one' : 'repeat'));
  protected readonly repeatLabel = computed(() => ({ off: 'Repeat', all: 'Repeat one', one: 'Do not repeat' })[this.repeat()]);
  protected readonly muted = computed(() => this.volume() === 0);
  private volumeBefore = 70;

  /**
   * The knob on its way to where the song is after a jump (a new song, back to the start, a line of the lyrics, a far
   * place given), on a spring, in seconds, past the start as it bounces (lenzi, 2026-12-11: "fare l'effetto spring
   * l'handle torna indietro quando torna indietro al next song"); null when it follows the song.
   */
  private readonly handle = signal<number | null>(null);
  /** Where the knob and the wave's played part are, s. */
  protected readonly shown = computed(() => Math.min(this.duration(), Math.max(0, this.handle() ?? this.position())));
  protected readonly share = computed(() => (this.duration() > 0 ? Math.min(1, Math.max(0, this.shown() / this.duration())) : 0));
  /** How far past the start the knob bounces, px. */
  protected readonly past = computed(() => {
    const at = this.handle();
    return at !== null && at < 0 && this.duration() > 0 ? (at / this.duration()) * this.railWidth : 0;
  });
  /** The wave held: the knob under the finger, never on a spring. */
  protected readonly scrubbing = signal(false);
  private railWidth = 0;
  private spring: SpringState | null = null;
  /** What cancels the frame its spring waits for. */
  private springFrame: (() => void) | null = null;

  /** What plays, as a key: the same item given anew (an app's new object) is not a new song. */
  private readonly itemKey = computed(() => {
    const item = this.item();
    return item ? `${item.title}\u0000${item.by}\u0000${item.cover ?? ''}` : '';
  });

  /** The line sung now: the same one while it is sung, not a new one at every step of the clock. */
  protected readonly current = computed(() => lenziLyricAt(this.lyrics() ?? [], this.position()), {
    equal: (a, b) => a?.index === b?.index && a?.text === b?.text,
  });
  /** Which song's words these are: the same words given anew are not others. */
  private readonly words = computed(() => [this.itemKey(), ...(this.lyrics() ?? []).map((line) => `${line.at} ${line.text}`)].join('\n'));
  /**
   * The cover's colour (lenziCoverColor), the light tint of the lyrics' glass, their line's and page's (lenzi, 2026-12-11:
   * "fagli prendere il colore dell'album"; 2026-12-21: "leggermente blurrato"); null while it is read, or when it cannot be (the page's).
   */
  protected readonly coverColor = signal<string | null>(null);
  private readonly coverColors = new Map<string, Promise<string | null>>();
  /** The pointer on the lyrics' button: the line sung now, one line, the next coming up from under it. */
  protected readonly peek = signal(false);
  protected readonly volumeOpen = signal(false);
  /** The lyrics' page over the window (lenzi, 2026-12-11: "no popup an actual page like spotify", "with the new bar"). */
  protected readonly lyricsOpen = signal(false);
  /** Their page out, or on its way back into the button: both stay, words or not (a new song's may still be coming). */
  private readonly pageOut = signal(false);
  protected readonly withLyrics = computed(() => this.lyrics() !== null || this.pageOut());
  private opening: ReturnType<typeof setTimeout> | null = null;
  private closing: ReturnType<typeof setTimeout> | null = null;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = this.host.ownerDocument.defaultView;
  private readonly still = !!this.view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private readonly glass = viewChild.required<ElementRef<HTMLElement>>('glass');
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly volumeButton = viewChild<ElementRef<HTMLElement>>('volumeButton');
  private readonly volumeMenu = viewChild<ElementRef<HTMLElement>>('volumeMenu');
  private readonly lyricBox = viewChild<ElementRef<HTMLElement>>('lyricBox');
  private readonly lyricsButton = viewChild<ElementRef<HTMLElement>>('lyricsButton');
  private readonly layer = viewChild<ElementRef<HTMLElement>>('layer');
  private readonly page = viewChild<ElementRef<HTMLElement>>('page');
  private readonly menus = new MorphMenus(this.view, () => this.volumeParts(), MENU_SPRING.responseMs, MENU_SPRING.bounce);
  /** The lyrics' line out of their button on the menus' spring (lenzi, 2026-12-11: "rimetti l'animazione che parte da sopra il tasto"). */
  private readonly lineMorph = new MorphMenus(this.view, () => this.lineParts(), MENU_SPRING.responseMs, MENU_SPRING.bounce);
  /** Where their page grows from: the line's box when it was out (2026-12-11: "un'animazione che espande il box della preview"), else the button. */
  private pageFrom: DOMRect | null = null;
  private readonly pageMorph = new MorphMenus(this.view, () => this.pageParts(), PLAYER_PAGE_SPRING.responseMs, PLAYER_PAGE_SPRING.bounce, () => {
    if (!this.lyricsOpen()) this.pageOut.set(false);
  });

  constructor() {
    // Liquid Glass bending all of its bending, whatever the app (lenzi, 2026-12-10: "la barra falla di liquidglass tinta
    // viola"), what is behind blurred a little; where the browser does not bend, its CSS blurs
    glassLens(() => this.glass().nativeElement, PLAYER_GLASS, 1);
    const destroyRef = inject(DestroyRef);
    const document = inject(DOCUMENT);
    // each cover read once; the last asked wins
    effect(() => {
      const cover = this.item()?.cover ?? null;
      untracked(() => {
        if (!cover) return this.coverColor.set(null);
        let asked = this.coverColors.get(cover);
        if (!asked) {
          asked = lenziCoverColor(cover, document);
          this.coverColors.set(cover, asked);
        }
        void asked.then((colour) => {
          if ((this.item()?.cover ?? null) === cover) this.coverColor.set(colour);
        });
      });
    });
    // a jump of where it is (not a drag, not its clock's steps): the knob after it on a spring
    let last: number | null = null;
    let lastItem: string | null = null;
    effect(() => {
      const at = this.position();
      const item = this.itemKey();
      untracked(() => {
        const from = this.handle() ?? last;
        const newSong = lastItem !== null && item !== lastItem;
        last = at;
        lastItem = item;
        if (from === null || this.scrubbing()) return;
        if (newSong || Math.abs(at - from) > 1.5) this.springTo(from);
      });
    });
    const letGo = () => this.scrubbing.set(false);
    this.host.ownerDocument.addEventListener('pointerup', letGo);
    this.host.ownerDocument.addEventListener('pointercancel', letGo);
    // the lyrics' page keeps the line sung now a third of the way down (as Spotify's), moved only when that line changes
    // (2026-12-22: it was scrolled again at every step of the clock); opened, or on a new song's words, it is there at
    // once, at the top before the first line and with no words
    let wasOpen = false;
    let lastWords = '';
    effect(() => {
      const index = this.current()?.index;
      const words = this.words();
      const open = this.lyricsOpen();
      untracked(() => {
        const atOnce = !wasOpen || words !== lastWords;
        wasOpen = open;
        lastWords = words;
        if (!open) return;
        setTimeout(() => {
          const list = this.page()?.nativeElement.querySelector<HTMLElement>('.all');
          const line = index === undefined ? null : list?.querySelector<HTMLElement>(`[data-line="${index}"]`);
          if (!list || (index !== undefined && !line)) return;
          const top = line ? line.offsetTop - list.clientHeight * 0.35 + line.offsetHeight / 2 : 0;
          list.scrollTo?.({ top, behavior: atOnce || this.still ? 'auto' : 'smooth' });
        });
      });
    });
    // the line out of its button and back, on its spring
    effect(() => {
      const out = this.peek() && this.lyrics() !== null;
      untracked(() => this.lineMorph.show(out ? 'line' : null, ['line']));
    });
    // a new song keeps their page open, with its words or without (as Spotify's, 2026-12-22); nothing playing closes it
    effect(() => {
      if (!this.item()) untracked(() => this.lyricsOpen() && this.toggleLyrics());
    });
    afterNextRender(() => this.placeAll());
    destroyRef.onDestroy(() => {
      this.host.ownerDocument.removeEventListener('pointerup', letGo);
      this.host.ownerDocument.removeEventListener('pointercancel', letGo);
      this.springFrame?.();
      this.menus.destroy();
      this.pageMorph.destroy();
      this.lineMorph.destroy();
      this.cancel();
    });
  }

  protected cycleRepeat(): void {
    this.repeat.set(({ off: 'all', all: 'one', one: 'off' } as const)[this.repeat()]);
  }

  protected toggleMute(): void {
    if (this.volume() > 0) {
      this.volumeBefore = this.volume();
      this.volume.set(0);
    } else {
      this.volume.set(this.volumeBefore || 70);
    }
  }

  protected toggleVolume(): void {
    this.volumeOpen.update((open) => !open);
    this.menus.show(this.volumeOpen() ? 'volume' : null, ['volume']);
  }

  /** On the lyrics' button: the window after a moment (a pointer only passing by opens nothing); not over their page. */
  protected peekLyrics(): void {
    this.cancel();
    if (this.lyricsOpen()) return;
    this.opening = setTimeout(() => this.peek.set(true), 120);
  }

  protected leave(): void {
    if (this.opening) clearTimeout(this.opening);
    this.opening = null;
    this.closing = setTimeout(() => this.peek.set(false), 160);
  }

  /** The lyrics' button pressed: their page out of it over the window, or back into it. */
  protected toggleLyrics(): void {
    this.cancel();
    if (this.volumeOpen()) this.toggleVolume();
    const opening = !this.lyricsOpen();
    // opening with the line out: the page takes its box and grows from it, the line gone at once under it
    const line = this.lyricBox()?.nativeElement;
    const lineOut = opening && !!line && line.style.visibility === 'visible';
    this.pageFrom = lineOut ? line!.getBoundingClientRect() : null;
    this.peek.set(false);
    if (lineOut) this.lineMorph.snap(null, ['line']);
    this.lyricsOpen.set(opening);
    if (opening) this.pageOut.set(true);
    this.pageMorph.show(opening ? 'page' : null, ['page']);
  }

  protected escape(): void {
    if (this.volumeOpen()) this.toggleVolume();
    else if (this.lyricsOpen()) this.toggleLyrics();
  }

  /** A press outside the volume's menu and its button closes it. */
  protected outside(event: Event): void {
    if (!this.volumeOpen()) return;
    const target = event.target as Node | null;
    if (target && (this.volumeMenu()?.nativeElement.contains(target) || this.volumeButton()?.nativeElement.contains(target))) return;
    this.toggleVolume();
  }

  protected placeAll(): void {
    this.menus.placeAll();
    this.pageMorph.placeAll();
    this.lineMorph.placeAll();
  }

  /** The wave dragged or tapped: the knob there, no spring. */
  protected seekTo(seconds: number): void {
    this.stopSpring();
    this.seek.emit(seconds);
  }

  /** From where the knob was to where the song is, on a spring (it lands where the song is by then). */
  private springTo(from: number): void {
    if (this.still || !this.view?.requestAnimationFrame) return this.stopSpring();
    this.railWidth = this.host.querySelector('.seek')?.getBoundingClientRect().width ?? 0;
    this.spring = { x: from, v: this.spring?.v ?? 0, target: this.position() };
    this.handle.set(from);
    if (this.springFrame !== null) return;
    let last = this.view.performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!this.spring) return;
      this.spring = springStep({ ...this.spring, target: this.position() }, dt, PLAYER_KNOB_SPRING.responseMs / 1000, 1 - PLAYER_KNOB_SPRING.bounce / 100, 0.05);
      // landed: it goes with the song (which never stands still, so it never is quite on it: it ran at every frame for as
      // long as a song played, 2026-12-21)
      if (playerKnobLanded(this.spring)) return this.stopSpring();
      this.handle.set(this.spring.x);
      this.springFrame = lenziNextFrame(this.view!, tick);
    };
    this.springFrame = lenziNextFrame(this.view, tick, 0);
  }

  private stopSpring(): void {
    this.springFrame?.();
    this.springFrame = null;
    this.spring = null;
    this.handle.set(null);
  }

  private volumeParts(): MorphParts | null {
    const button = this.volumeButton()?.nativeElement;
    const menu = this.volumeMenu()?.nativeElement;
    if (!button || !menu) return null;
    const frame = this.bar().nativeElement;
    const box = frame.getBoundingClientRect();
    const window = { width: this.view?.innerWidth ?? box.width };
    return { frame, button, menu, to: () => playerVolumeBox({ x: box.left, y: 0, width: box.width, height: box.height }, window), radius: VOLUME_MENU.radius };
  }

  private pageParts(): MorphParts | null {
    const frame = this.layer()?.nativeElement;
    const menu = this.page()?.nativeElement;
    const button = this.lyricsButton()?.nativeElement;
    if (!frame || !menu || !button) return null;
    // closing, it goes back into the button (where it came from no longer is)
    const from = this.lyricsOpen() ? this.pageFrom : null;
    return { frame, button, menu, to: (_button, whole) => whole, radius: 0, from, fromRadius: LYRIC_BOX.radius };
  }

  private lineParts(): MorphParts | null {
    const button = this.lyricsButton()?.nativeElement;
    const menu = this.lyricBox()?.nativeElement;
    if (!button || !menu) return null;
    return { frame: this.bar().nativeElement, button, menu, to: (button, bar) => playerLyricBox(button, bar), radius: LYRIC_BOX.radius };
  }

  private cancel(): void {
    if (this.closing) clearTimeout(this.closing);
    if (this.opening) clearTimeout(this.opening);
    this.closing = this.opening = null;
  }
}
