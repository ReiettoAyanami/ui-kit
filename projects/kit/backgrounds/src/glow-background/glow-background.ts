import { DOCUMENT, DestroyRef, Directive, ElementRef, NgZone, OnChanges, afterNextRender, booleanAttribute, effect, inject, input, numberAttribute, signal, untracked } from '@angular/core';
import { lenziNextFrame } from '@lenzi/ui-kit';

import { LenziAmbientLight } from '../ambient-light/ambient-light';
import { LenziBackgroundDetail, LenziBackgroundPresence, LenziPageCover } from '../background-presence/background-presence';
import { DEFAULT_SPREAD, LinearRgb, displacedColors, linearToHex, luminance } from '../engine/color';
import { GlowEngine, GlowLayers, LIGHT_HEIGHT, LIGHT_WIDTH } from '../engine/glow-engine';
import { LenziLightField, LenziSourceLamp } from '../glow/light-field';

/**
 * Under a frost that covers the whole window (`LenziPageFrost`) a background is drawn with less in it, never less often
 * (lenzi, 2026-12-22: "non devono essere solo rallentati ... quando copre togliamo qualcosina a livello di dettaglio ai
 * blob", "non deve perdere frame, magari renderizza in 50% della risoluzione"): halved this many times each way before
 * anything is drawn, the glow's own first halving skipped, no noise. Every pass costs by the px (measured: the blobs'
 * materials 45%, the composite 17%, the copies 20%), so all of them cost a quarter; the glow stays as wide. The clear glass
 * blobs are left out too (`seenThroughFrost`).
 */
export const LENZI_COVERED_HALVINGS = 1;

/** Where a background is: behind the whole page, or behind the box it is in (`.lenzi-backdrop`). */
export type LenziBackgroundFill = 'page' | 'box';

/**
 * What a glowing background draws with: its light, made by its own scene, and what the engine's layers may
 * add (its own targets before the light, a shadow on the glow, surfaces over the picture).
 */
export interface LenziGlowScene extends GlowLayers {
  /** Time goes on by `delta` seconds (not called for a still picture). */
  advance(delta: number): void;
  dispose?(): void;
}

/**
 * The page's own glass and solid, for the backgrounds' glass and solid blobs (lenzi, 2026-11-14: "interagire
 * allo stesso modo delle componenti che abbiamo fatto oggi"): read from the page's variables, linear colours.
 */
export interface LenziSurfaceLook {
  /** The glass's colour (the page's surface, `base`), how much of it (`--lenzi-lit-glass`), its light (`--lenzi-lit-veil`, `--lenzi-lit-rim`). */
  glass: LinearRgb;
  glassAmount: number;
  veil: number;
  rim: number;
  /** The line along an edge (`--mat-sys-outline-variant`) and its width (`--lenzi-border`), px. */
  border: LinearRgb;
  borderWidth: number;
  /** A solid thing's colour (`--mat-sys-surface-container-high`), and how much of the light a shadow takes (`--lenzi-shadow`). */
  solid: LinearRgb;
  shadow: number;
}

/** What the page takes itself: pressing on it never grabs the background. */
const PAGE_TAKES = 'a, button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="tab"], [contenteditable=""], [contenteditable="true"], .mat-mdc-form-field, .cdk-drag';

/** How often the light goes to the page's lit surfaces, in ms. */
const LIGHT_EVERY = 160;
/** A picture this late after the one before waited for the page, not for the GPU (a page being built), ms. */
const STALL = 150;
/** The fewest px it draws when the computer cannot keep up: this share of `resolution`. */
const LOWEST_QUALITY = 0.75;
/** How often the theme's colours are read again while it moves, in ms (the catalog changes them live). */
const COLOURS_EVERY = 500;

/**
 * What the glowing backgrounds share (blobs, a flock): the WebGL2 canvas behind the page or a box,
 * the frame loop that stops while it is out of view or the tab is hidden, one still picture with
 * reduced motion, the pointer, the theme's colours read again when they change, the light given to
 * the page's lit surfaces, and a still picture in CSS where there is no WebGL2. A background is
 * decoration: screen readers do not see it, and it never takes a click.
 */
@Directive({
  host: {
    class: 'lenzi-glow-background',
    'aria-hidden': 'true',
    '[class.lenzi-background-box]': "fill() === 'box'",
    '[class.lenzi-background-still]': 'unavailable()',
  },
})
export abstract class LenziGlowBackground implements OnChanges {
  /** Behind the whole page (fixed to the window), or behind the box it is in. */
  readonly fill = input<LenziBackgroundFill>('page');
  /** The colour of the objects: a CSS variable (`'--mat-sys-primary'`) or any CSS colour. */
  readonly accent = input('--mat-sys-primary');
  /** The solid colour under them: a CSS variable or any CSS colour. Dark or light, the glow follows. */
  readonly base = input('--mat-sys-surface');
  /** How much every object's colour moves away from the accent: 0 all the same, 1 a lot. */
  readonly spread = input(DEFAULT_SPREAD, { transform: numberAttribute });
  /** Another seed, another arrangement and other colours; the same seed, always the same. */
  readonly seed = input(1, { transform: numberAttribute });
  /** How bright the objects themselves are. */
  readonly brightness = input(1, { transform: numberAttribute });
  /** How strong the glow around them is, and how wide (0 tight, 1 wide). */
  readonly glow = input(1, { transform: numberAttribute });
  readonly halo = input(0.6, { transform: numberAttribute });
  /** A blur over the finished picture, in px: 0 none. */
  readonly blur = input(0, { transform: numberAttribute });
  /** How fast time goes: 1 as designed, 0 stopped. */
  readonly speed = input(1, { transform: numberAttribute });
  /** It moves (false: one still picture). Reduced motion stops it too. */
  readonly animate = input(true, { transform: booleanAttribute });
  /** It follows the pointer. */
  readonly pointer = input(true, { transform: booleanAttribute });
  /**
   * Device px drawn for one CSS px, never more than the screen has: all of the screen's by default (lenzi, 2026-12-01,
   * a blob seen soft on a screen of density 2, the page zoomed: "qui ancora tutto blurrato. Prediligi solo la qualità
   * adesso"; it was 1, half the px of a screen of density 2, stretched). Lower is cheaper and softer.
   */
  readonly resolution = input(Infinity, { transform: numberAttribute });
  /**
   * Pictures a second while it moves, at most (lenzi, 2026-11-25: "l'animazione dietro è troppo pesante sul mio pc ...
   * sta consumando tutta la cpu e gpu sul mio i5"): 30 by default, half a screen's; every picture also makes the
   * browser blur again every glass over it. 0: as many as the screen shows.
   */
  readonly fps = input(30, { transform: numberAttribute });
  /**
   * When the computer cannot keep up (its pictures come late for four seconds, not counting a page that was being
   * built), it draws fewer px: 87% of them each time, never under three quarters (lenzi, 2026-11-25: "adesso le scene
   * sono tutte pixellate a schifo": down to two fifths, they were). Off by default: the picture is never softened for
   * speed (lenzi, 2026-12-01: "Prediligi solo la qualità adesso"); true, a page that asks.
   */
  readonly adapt = input(false, { transform: booleanAttribute });
  /** Still while the window is not the one in use (another app in front): a still picture, moving again on focus. */
  readonly pauseUnfocused = input(true, { transform: booleanAttribute });
  /** It lights the page's lit surfaces (`lenziLit`). */
  readonly lights = input(true, { transform: booleanAttribute });
  /**
   * Its last picture stays readable in its canvas (WebGL's preserveDrawingBuffer), for a piece that makes something
   * from what is behind it (2026-12-11, the frosted home's grain made from the frame: lenzi, "in base agli oggetti
   * dietro e al contrasto"). Read when the background starts. Off by default: it costs a copy of every picture.
   */
  readonly keepPicture = input(false, { transform: booleanAttribute });

  /** No WebGL2 here: the styles show a still picture instead. */
  protected readonly unavailable = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly ambient = inject(LenziAmbientLight);
  private readonly field = inject(LenziLightField);

  private engine: GlowEngine | null = null;
  private scene: LenziGlowScene | null = null;
  /** What cancels the wait for the next picture; null: it does not move. */
  private nextFrame: (() => void) | null = null;
  private stillId: number | null = null;
  /** Its frames run outside Angular: a picture never starts a change detection. */
  private readonly zone = inject(NgZone);
  private visible = true;
  /** The window is the one in use. */
  private focused = true;
  /** The frost over the whole window it gives its pictures to; null: it is seen. */
  private cover: LenziPageCover | null = null;
  /** How much of it is drawn: less only where the frost says the change is not seen. */
  private detail: LenziBackgroundDetail = 'whole';
  /** The share of `resolution` it draws now (adapt lowers it). */
  private quality = 1;
  /** When the pictures of the last two seconds were drawn, to know whether they come late; how many spans in a row did. */
  private late = { since: 0, frames: 0, windows: 0 };
  private lastDrawn = 0;
  /** Where the space's top left is in the window, until the page scrolls or changes size. */
  private originAt: { x: number; y: number } | null = null;
  /** Its box's size, px, read when it changes size, never on a change of its parameters; null: to be read. */
  private boxSize: { width: number; height: number } | null = null;
  private reducedMotion = false;
  private last = 0;
  private lastLight = 0;
  private lastColours = 0;
  private shining = false;
  private pointerAt: { x: number; y: number } | null = null;
  private accentColour: LinearRgb = [0.66, 0.5, 1];
  private baseColour: LinearRgb = [0.014, 0.014, 0.016];
  /** The page's glass and solid, read with the colours. */
  protected surfaceLook: LenziSurfaceLook = {
    glass: [0.014, 0.014, 0.016],
    glassAmount: 0.46,
    veil: 0.34,
    rim: 0.8,
    border: [0.08, 0.075, 0.09],
    borderWidth: 2,
    solid: [0.04, 0.04, 0.045],
    shadow: 0.6,
  };
  private colourKey = '';
  private tints: Float32Array = new Float32Array(0);
  private tintKey = '';
  private probe: { element: HTMLElement; context: CanvasRenderingContext2D | null } | null = null;

  /** The scene of this background, made once the engine is there. */
  protected abstract createScene(engine: GlowEngine): LenziGlowScene;
  /** How much of the last frame stays in the next (trails): 0 none. */
  protected trail(): number {
    return 0;
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Behind the whole page, the page knows it has a background (its glass pane, its lit surfaces).
    const presence = inject(LenziBackgroundPresence);
    effect((onCleanup) => {
      if (this.fill() === 'page') onCleanup(presence.add());
    });
    // covered whole by a frost, it gives it its pictures, and rests once the frost says so (lenzi, 2026-12-22: no jerk at
    // the change); seen again, it is whole in one step, before the frost's own picture leaves
    effect((onCleanup) => {
      const cover = this.fill() === 'page' ? presence.cover() : null;
      if (!cover) return;
      untracked(() => this.rest(cover, cover.detail()));
      onCleanup(() =>
        untracked(() => {
          this.rest(null, 'whole');
          cover.clear();
        }),
      );
    });
    effect(() => {
      const cover = this.fill() === 'page' ? presence.cover() : null;
      const detail = cover?.detail();
      if (cover && detail) untracked(() => this.rest(cover, detail));
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) return;
      this.readColours();
      const canvas = this.document.createElement('canvas');
      canvas.style.cssText = 'display:block;width:100%;height:100%';
      const engine = GlowEngine.create(canvas, this.keepPicture());
      if (!engine) {
        this.unavailable.set(true);
        return;
      }
      try {
        this.scene = this.createScene(engine);
      } catch {
        // a shader this GPU does not take: the still picture
        engine.dispose();
        this.unavailable.set(true);
        return;
      }
      this.engine = engine;
      this.host.appendChild(canvas);

      const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.reducedMotion = motion?.matches ?? false;
      const onMotion = (event: MediaQueryListEvent) => {
        this.reducedMotion = event.matches;
        this.loop();
      };
      motion?.addEventListener?.('change', onMotion);

      const resized = new ResizeObserver(() => this.resize());
      resized.observe(this.host);
      const seen = new IntersectionObserver((entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
        this.loop();
      });
      seen.observe(this.host);
      const onVisibility = () => this.loop();
      this.document.addEventListener('visibilitychange', onVisibility);
      const moved = () => (this.originAt = null);
      this.document.addEventListener('scroll', moved, { capture: true, passive: true });
      view.addEventListener('resize', moved, { passive: true });
      // the window in use: the top one's focus (a demo's frame is not focused while its page is)
      let top: Window = view;
      try {
        if (view.top && view.top.document) top = view.top;
      } catch {
        /* another site's frame: its own window */
      }
      this.focused = top.document.hasFocus?.() ?? true;
      const onFocus = () => {
        this.focused = true;
        this.loop();
      };
      // Focus gone from the top window: to another app, or only into a frame of this page (a tap in a demo's frame, to
      // drag its glass: lenzi, 2026-11-26, "quando trascini la finestrella interattiva lo sfondo smette di funzionare").
      // The page still has the focus when it is in one of its frames (hasFocus), asked once the focus has moved.
      const onBlur = () => {
        view.setTimeout(() => {
          this.focused = top.document.hasFocus?.() ?? false;
          this.loop();
        });
      };
      top.addEventListener('focus', onFocus);
      top.addEventListener('blur', onBlur);

      // the background is behind the page and takes no pointer: the window says where it is
      const root = this.document.documentElement;
      let dragging = false;
      let cursor = false;
      const now = () => view.performance.now() / 1000;
      const local = (event: PointerEvent) => {
        const origin = this.origin();
        return { x: event.clientX - origin.x, y: event.clientY - origin.y };
      };
      // what the page itself takes (a link, a button, a field) is never a grab of the background
      const free = (event: PointerEvent) => !(event.target instanceof Element && event.target.closest(PAGE_TAKES));
      const setCursor = (value: string | null) => {
        if (value) root.style.cursor = value;
        else if (cursor) root.style.removeProperty('cursor');
        cursor = value !== null;
      };
      const onPointer = (event: PointerEvent) => {
        this.pointerAt = { x: event.clientX, y: event.clientY };
        const at = local(event);
        if (dragging) this.dragTo(at.x, at.y, now());
        else if (event.pointerType === 'mouse') setCursor(free(event) && this.grabbable(at.x, at.y) ? 'grab' : null);
      };
      const onDown = (event: PointerEvent) => {
        onPointer(event);
        if (dragging || event.button !== 0 || !free(event)) return;
        const at = local(event);
        if (!this.grab(at.x, at.y, now())) return;
        dragging = true;
        event.preventDefault();
        root.style.userSelect = 'none';
        this.document.getSelection()?.removeAllRanges();
        setCursor('grabbing');
      };
      const onPointerGone = (event: PointerEvent) => {
        if (dragging && event.type !== 'pointerout') {
          dragging = false;
          this.letGo(now());
          root.style.removeProperty('user-select');
          setCursor(null);
        }
        if (event.type === 'pointerout' ? event.relatedTarget === null : event.pointerType !== 'mouse') this.pointerAt = null;
      };
      view.addEventListener('pointermove', onPointer, { passive: true });
      view.addEventListener('pointerdown', onDown);
      view.addEventListener('pointerup', onPointerGone, { passive: true });
      view.addEventListener('pointercancel', onPointerGone, { passive: true });
      this.document.addEventListener('pointerout', onPointerGone, { passive: true });

      this.resize();
      this.loop();

      destroyRef.onDestroy(() => {
        this.stop();
        if (this.stillId !== null) view.cancelAnimationFrame(this.stillId);
        resized.disconnect();
        seen.disconnect();
        motion?.removeEventListener?.('change', onMotion);
        this.document.removeEventListener('visibilitychange', onVisibility);
        this.document.removeEventListener('scroll', moved, { capture: true });
        view.removeEventListener('resize', moved);
        top.removeEventListener('focus', onFocus);
        top.removeEventListener('blur', onBlur);
        view.removeEventListener('pointermove', onPointer);
        view.removeEventListener('pointerdown', onDown);
        if (dragging) root.style.removeProperty('user-select');
        setCursor(null);
        view.removeEventListener('pointerup', onPointerGone);
        view.removeEventListener('pointercancel', onPointerGone);
        this.document.removeEventListener('pointerout', onPointerGone);
        this.ambient.dim(this);
        this.scene?.dispose?.();
        this.scene = null;
        engine.dispose();
        this.engine = null;
        canvas.remove();
        this.probe?.element.remove();
      });
    });
    destroyRef.onDestroy(() => {
      this.ambient.dim(this);
      this.field.setSourceLamps(this, []);
    });
  }

  /** Any parameter changed: a moving background takes it at its next frame, a still one is drawn again. */
  ngOnChanges(): void {
    // The CSS fallback has no frame loop to pick up a new scene's accent and base.
    if (this.unavailable()) {
      this.readColours();
      return;
    }
    this.fit();
    if (this.cover) return this.wake();
    this.loop();
    this.drawSoon();
  }

  /** Under a frost over the whole window, in the detail it asks for, or seen again (null): drawn at once so, and on. */
  private rest(cover: LenziPageCover | null, detail: LenziBackgroundDetail): void {
    if (this.cover === cover && this.detail === detail) return;
    this.cover = cover;
    this.detail = detail;
    if (!this.engine) return;
    this.fit();
    this.draw();
    this.wake();
  }

  /** The next picture at the next frame, whatever it was waiting for. */
  private wake(): void {
    this.stop();
    this.lastColours = 0;
    this.loop();
    this.drawSoon();
  }

  /** Pictures a second now, at most (0: as many as the screen shows). */
  private pace(): number {
    return Math.max(0, this.fps());
  }

  /** The space the scene lives in, in CSS px. */
  protected get width(): number {
    return this.engine?.cssWidth ?? 1;
  }

  protected get height(): number {
    return this.engine?.cssHeight ?? 1;
  }

  /**
   * Whether something of the background can be taken at a point of the space (a blob that can be thrown):
   * the pointer shows a hand over it. Nothing, unless a background has such things.
   */
  protected grabbable(_x: number, _y: number): boolean {
    return false;
  }

  /** The pointer pressed at a point of the space, on nothing of the page's: takes what is there; false when nothing. */
  protected grab(_x: number, _y: number, _time: number): boolean {
    return false;
  }

  /** The pointer moved, holding what it took (time in seconds). */
  protected dragTo(_x: number, _y: number, _time: number): void {}

  /** The pointer let go of what it held. */
  protected letGo(_time: number): void {}

  /** Where the space is on the screen (its top left, CSS px from the window's). */
  protected origin(): { x: number; y: number } {
    // kept until the page scrolls or changes size: read at every picture, it made the browser lay the page out
    // again every time (a profile, 2026-11-25)
    if (!this.originAt) {
      const box = this.host.getBoundingClientRect();
      this.originAt = { x: box.left, y: box.top };
    }
    return this.originAt;
  }

  /** Where the pointer is in that space, or null (not there, or not followed). */
  protected pointerInside(): { x: number; y: number } | null {
    if (!this.pointer() || !this.pointerAt) return null;
    const box = this.origin();
    return { x: this.pointerAt.x - box.x, y: this.pointerAt.y - box.y };
  }

  /**
   * The colours of `count` objects (r, g, b, …, linear): the accent, moved a little for each. The
   * same array until the accent, the spread, the seed or the count change.
   */
  protected colours(count: number): Float32Array {
    const key = `${count}|${this.accentColour.join(',')}|${this.spread()}|${this.seed()}`;
    if (key !== this.tintKey) {
      this.tintKey = key;
      this.tints = displacedColors(this.accentColour, count, Math.min(1, Math.max(0, this.spread())), this.seed());
    }
    return this.tints;
  }

  /** The theme's variables as last read (their text, from one style read): the same, nothing is resolved again. */
  private themeKey = '';

  /**
   * The theme's colours, as the browser resolves them now. One style read of the host for the text of every variable
   * they come from; only when one changed are they resolved again (each a style read of its own: five of them twice a
   * second for each background before; lenzi, 2026-12-19, "lagga tutto").
   */
  private readColours(): void {
    const view = this.document.defaultView;
    if (view) {
      const style = view.getComputedStyle(this.host);
      const text = (css: string) => (css.trim().startsWith('--') ? style.getPropertyValue(css.trim()).trim() : css);
      const theme = [
        this.accent(),
        text(this.accent()),
        this.base(),
        text(this.base()),
        ...['--mat-sys-outline-variant', '--mat-sys-surface-container-high', '--lenzi-lit-glass', '--lenzi-lit-veil', '--lenzi-lit-rim', '--lenzi-border', '--lenzi-shadow'].map(text),
      ].join('|');
      if (theme === this.themeKey) return;
      this.themeKey = theme;
    }
    const key = `${this.accent()}|${this.base()}`;
    const accent = this.resolve(this.accent());
    const base = this.resolve(this.base());
    if (accent) this.accentColour = accent;
    if (base) this.baseColour = base;
    this.readSurfaceLook();
    const colours = `${key}|${this.accentColour.join(',')}|${this.baseColour.join(',')}`;
    if (colours === this.colourKey) return;
    this.colourKey = colours;
    // for the styles: the colour under the canvas before its first frame, and the still picture
    this.host.style.setProperty('--lenzi-glow-accent', linearToHex(this.accentColour));
    this.host.style.setProperty('--lenzi-glow-base', linearToHex(this.baseColour));
  }

  /** The page's glass and solid, from its variables (the catalog changes them live). */
  private readSurfaceLook(): void {
    const view = this.document.defaultView;
    if (!view) return;
    const root = view.getComputedStyle(this.host);
    const share = (name: string, otherwise: number) => {
      const value = parseFloat(root.getPropertyValue(name));
      return Number.isFinite(value) ? Math.min(1, Math.max(0, value / 100)) : otherwise;
    };
    const px = (name: string, otherwise: number) => {
      const value = parseFloat(root.getPropertyValue(name));
      return Number.isFinite(value) ? value : otherwise;
    };
    const look = this.surfaceLook;
    this.surfaceLook = {
      glass: this.baseColour,
      glassAmount: share('--lenzi-lit-glass', look.glassAmount),
      veil: share('--lenzi-lit-veil', look.veil),
      rim: share('--lenzi-lit-rim', look.rim),
      border: this.resolve('--mat-sys-outline-variant') ?? look.border,
      borderWidth: px('--lenzi-border', look.borderWidth),
      solid: this.resolve('--mat-sys-surface-container-high') ?? look.solid,
      shadow: share('--lenzi-shadow', look.shadow),
    };
  }

  /** A CSS variable or colour as linear RGB, resolved by the browser (variables, oklch); null where it cannot. */
  private resolve(css: string): LinearRgb | null {
    const view = this.document.defaultView;
    if (!view) return null;
    if (!this.probe) {
      const element = this.document.createElement('span');
      element.style.display = 'none';
      this.host.appendChild(element);
      const canvas = this.document.createElement('canvas');
      canvas.width = canvas.height = 1;
      let context: CanvasRenderingContext2D | null = null;
      try {
        context = canvas.getContext('2d', { willReadFrequently: true });
      } catch {
        context = null;
      }
      this.probe = { element, context };
    }
    const { element, context } = this.probe;
    element.style.color = '';
    element.style.color = css.trim().startsWith('--') ? `var(${css.trim()})` : css;
    const computed = view.getComputedStyle(element).color;
    if (!computed || !context) return null;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
    const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return [linear(r / 255), linear(g / 255), linear(b / 255)];
  }

  /** The canvas takes its box's size (and the resolution asked for). */
  private fit(): void {
    const engine = this.engine;
    const view = this.document.defaultView;
    if (!engine || !view) return;
    // its size as the last look at it found it (`resize`): read here, on a change of colours, it made the browser lay the
    // whole page out in the middle of the change (2026-12-21: up to 17 ms at each Play)
    this.boxSize ??= { width: this.host.clientWidth, height: this.host.clientHeight };
    const { width, height } = this.boxSize;
    if (width === 0 || height === 0) return;
    const scale = Math.min(view.devicePixelRatio || 1, Math.max(0.25, this.resolution() * this.quality));
    engine.least = this.detail === 'least';
    engine.resize(width, height, scale, this.detail === 'whole' ? 0 : LENZI_COVERED_HALVINGS);
    this.resized(width, height);
  }

  /** The box changed size: drawn again at once (a canvas that changes size is emptied). */
  private resize(): void {
    this.originAt = null;
    this.boxSize = null;
    this.fit();
    this.draw();
  }

  /** The space changed size. */
  protected resized(_width: number, _height: number): void {}

  /** One picture: the scene's light, the glow, the base colour, the blur. */
  private draw(): void {
    const engine = this.engine;
    const scene = this.scene;
    if (!engine || !scene) return;
    engine.render(
      {
        base: this.baseColour,
        light: luminance(this.baseColour) > 0.4,
        core: Math.max(0, this.brightness()),
        glow: Math.max(0, this.glow()),
        halo: this.halo(),
        blur: Math.max(0, this.blur()),
        trail: this.moving() ? Math.min(0.98, Math.max(0, this.trail())) : 0,
        shadow: this.surfaceLook.shadow,
      },
      scene,
    );
    this.cover?.paint(engine.picture, engine.cssWidth, engine.cssHeight, this.detail);
  }

  /** A still background is drawn again at the next frame (its parameters or its colours changed). */
  private drawSoon(): void {
    const view = this.document.defaultView;
    if (!this.engine || !view || this.nextFrame !== null || this.stillId !== null) return;
    this.stillId = this.zone.runOutsideAngular(() => view.requestAnimationFrame((now) => {
      this.stillId = null;
      this.fit();
      this.readColours();
      this.draw();
      this.shine(now, true);
    }));
  }

  /**
   * The background's objects as lights for the page's surfaces (lenzi, 2026-11-14: the blobs' light
   * "should act more like this on the glass surfaces"), in the space's px, lighting them from their side;
   * null: none. Every background lights them with its picture too (LenziAmbientLight).
   */
  protected lamps(): LenziSourceLamp[] | null {
    return null;
  }

  /**
   * The light of the picture just drawn, for the page's lit surfaces: its lamps' (from their side, by distance) and
   * the picture behind each surface (lenzi, 2026-11-17: "the buttons on top i think arent litElements or they aren't
   * receiveing light properly": with the lamps alone, a card far from every blob took next to none, darker than the
   * glass it lay on).
   */
  private shine(now: number, always = false): void {
    const engine = this.engine;
    if (!engine) return;
    if (!this.lights()) {
      if (this.shining) this.ambient.dim(this);
      this.field.setSourceLamps(this, []);
      this.shining = false;
      return;
    }
    const lamps = this.lamps();
    if (lamps) {
      // as lights of their own, every frame: they move (where the space is kept as `origin` keeps it: read at every
      // frame, it made the browser lay the page out again each time; a profile, 2026-12-12)
      const { x, y } = this.origin();
      this.field.setSourceLamps(
        this,
        lamps.map((lamp) => ({ ...lamp, left: lamp.left + x, right: lamp.right + x, top: lamp.top + y, bottom: lamp.bottom + y })),
      );
    }
    // and the light behind each surface, a few times a second
    if (!this.ambient.wanted || (!always && now - this.lastLight < LIGHT_EVERY)) return;
    this.lastLight = now;
    this.shining = true;
    this.ambient.shine(this, engine.readLight(always), LIGHT_WIDTH, LIGHT_HEIGHT, () => this.host.getBoundingClientRect(), luminance(this.baseColour) > 0.4, !!lamps);
  }

  private moving(): boolean {
    return !!this.engine && this.animate() && this.visible && !this.reducedMotion && !this.document.hidden && (this.focused || !this.pauseUnfocused());
  }

  /** Starts the frame loop when it should run, stops it when it should not (then: one still picture). */
  private loop(): void {
    const view = this.document.defaultView;
    if (!this.engine || !view) return;
    if (!this.moving()) {
      this.stop();
      this.drawSoon();
      return;
    }
    if (this.nextFrame !== null) return;
    this.last = view.performance.now();
    this.late = { since: this.last, frames: 0, windows: 0 };
    this.lastDrawn = this.last;
    // at most fps pictures a second, on the kit's clock, in the same frames as what else moves on the page: until the
    // next one is due it asks for no frame (at every frame of a 144 Hz screen it woke for nothing four times in five;
    // lenzi, 2026-12-19: "lagga tutto")
    const every = () => (this.pace() > 0 ? 1000 / this.pace() : 0);
    const schedule = () => (this.nextFrame = lenziNextFrame(view, tick, this.pace()));
    const tick = (now: number) => {
      if (!this.moving()) {
        this.nextFrame = null;
        this.drawSoon();
        return;
      }
      this.keepUp(now, now - this.lastDrawn, every() || 1000 / 60);
      this.lastDrawn = now;
      const delta = Math.min(0.1, Math.max(0, (now - this.last) / 1000)) * Math.max(0, this.speed());
      this.last = now;
      // the light's copy, when the GPU is done with it, taken before this frame is drawn: the take does not wait for
      // this frame's drawing (GlowEngine.takeLight)
      this.engine?.pollLight();
      this.engine?.takeLight();
      if (now - this.lastColours > COLOURS_EVERY) {
        this.lastColours = now;
        this.readColours();
      }
      this.scene?.advance(delta);
      this.draw();
      this.shine(now);
      schedule();
    };
    this.zone.runOutsideAngular(() => (this.nextFrame = lenziNextFrame(view, tick, 0)));
  }

  /**
   * Counts the pictures of the last two seconds: fewer than two thirds of those asked for, twice in a row, the computer
   * cannot keep up, and it draws fewer px from then on (never more again while the page is open: going up and down
   * would flicker). A picture that waited for the page (`gap` over STALL: a page being built, a window coming back) says
   * nothing about the GPU: those two seconds do not count (lenzi, 2026-11-25: "adesso le scene sono tutte pixellate a
   * schifo"; measured: every page opened lost frames, the scene went to 0.32 of its px in three pages and stayed there).
   */
  private keepUp(now: number, gap: number, every: number): void {
    if (gap > STALL) {
      this.late = { since: now, frames: 0, windows: this.late.windows };
      return;
    }
    this.late.frames++;
    const span = now - this.late.since;
    if (span < 2000) return;
    const behind = this.late.frames < (span / every) * 0.66;
    const windows = behind ? this.late.windows + 1 : 0;
    if (this.adapt() && windows >= 2 && this.quality > LOWEST_QUALITY) {
      this.quality = Math.max(LOWEST_QUALITY, this.quality * 0.87);
      this.fit();
      this.late = { since: now, frames: 0, windows: 0 };
      return;
    }
    this.late = { since: now, frames: 0, windows };
  }

  private stop(): void {
    this.nextFrame?.();
    this.nextFrame = null;
  }
}
