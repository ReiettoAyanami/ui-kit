import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { LenziPillOption, LenziPillToggle } from '@lenzi/ui-kit';
import { KNOB_STRONG_LENS, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass } from '@lenzi/ui-kit/backgrounds';
import { LenziSoundWave } from '@lenzi/ui-kit/media';

/** Where a thing is and how large, px. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A spring's place and speed, and where it is going (0 closed, 1 open). */
export interface SpringState {
  x: number;
  v: number;
  target: number;
}

/**
 * One step of a spring, as SwiftUI's (its `response`, s: how long one swing takes without damping; its `damping`, 1 no
 * bounce, less a bounce: SwiftUI's `bounce` is 1 less it). In small steps, so a long frame does not throw it off; from
 * the place and speed it has, so opening it again while it closes carries on from where it is, as iOS does.
 */
export function springStep(state: SpringState, dt: number, response: number, damping: number): SpringState {
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  const steps = Math.max(1, Math.ceil(dt * 480));
  const h = dt / steps;
  let { x, v } = state;
  for (let i = 0; i < steps; i++) {
    v += (-stiffness * (x - state.target) - friction * v) * h;
    x += v * h;
  }
  return Math.abs(x - state.target) < 0.0005 && Math.abs(v) < 0.005 ? { x: state.target, v: 0, target: state.target } : { x, v, target: state.target };
}

/** The box between the button and the menu at `p` (0 the button, 1 the menu, past them as the spring bounces). */
export function morphBox(from: Box, to: Box, p: number): Box {
  const lerp = (a: number, b: number) => a + (b - a) * p;
  const width = Math.max(0, lerp(from.width, to.width));
  const height = Math.max(0, lerp(from.height, to.height));
  const cx = lerp(from.x + from.width / 2, to.x + to.width / 2);
  const cy = lerp(from.y + from.height / 2, to.y + to.height / 2);
  return { x: cx - width / 2, y: cy - height / 2, width, height };
}

/** 0 before `a`, 1 after `b`, smooth between. */
export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

type MenuId = 'more' | 'volume';

/** A menu that opens out of its button: its size, its corners, where it stands from its button. */
interface Menu {
  id: MenuId;
  width: number;
  height: number;
  radius: number;
  state: SpringState;
}

/** A made-up track's loudness (the Player glass page's). */
const PEAKS = Array.from({ length: 240 }, (_, i) => {
  const part = 0.5 + 0.35 * Math.sin(i / 18) * Math.sin(i / 7.3);
  return Math.min(1, Math.max(0.05, part + (i % 4 === 0 ? 0.2 : 0) + 0.1 * Math.sin(i * 12.9898)));
});

/**
 * Menus that open as iOS opens an app (lenzi, 2026-12-11: "Hai presente l'animazione di apertura/chiusura delle app di
 * ios? Mi fai un mockup di quell'animazione per il menu?"): out of its button, its box and its corners going from the
 * button's to its own on a spring, the button's icon fading into what it holds, the button a ✕ while it is open (lenzi: "Al posto della normale icona metti una X quando apri il menu"); closed,
 * back into the button, a little bounce as it lands. And the volume's icon, its slash drawn from the foot up as it mutes
 * (lenzi: "anima l'icona quando togli l'audio, vorrei che lo slash partisse dal basso verso l'alto").
 */
@Component({
  selector: 'app-menu-open-page',
  imports: [NgTemplateOutlet, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass, LenziPillToggle, LenziSoundWave, MatIconModule],
  templateUrl: './menu-open-page.html',
  styleUrl: './menu-open-page.css',
  host: { '(document:pointerdown)': 'outside($event)', '(document:keydown.escape)': 'closeAll()' },
})
export class MenuOpenPage {
  protected readonly peaks = PEAKS;
  /** The music's knob a little larger, 8 × 28 (the kit's bar is 6 × 22), its lens strong (lenzi, 2026-12-11: "fai la
   * manopola della musica leggermente piú grande e rendi l'effetto lente molto forte"): the glass's effects, not its
   * lens's size ("Non cosí grande ... blurra leggermente"). */
  protected readonly strongLens = KNOB_STRONG_LENS;
  protected readonly item = { title: 'Night Glass', by: 'Lowk, Mira Sol' };
  protected readonly entries = [
    { icon: 'playlist_add', label: 'Add to playlist' },
    { icon: 'album', label: 'Go to album' },
    { icon: 'person', label: 'Go to artist' },
    { icon: 'ios_share', label: 'Share' },
  ];

  /** The spring: 300 ms, bounce 30 % (lenzi, 2026-12-11: "up the bounce 2x", "response 300 ms by default"; it was
   * SwiftUI's `.snappy`, 500 ms and 15 %). */
  protected readonly responseMs = signal(300);
  protected readonly bounce = signal(30);
  protected readonly slow = signal(1);
  protected readonly slowOptions: LenziPillOption<number>[] = [
    { value: 1, label: 'As fast as it is' },
    { value: 5, label: 'Five times slower' },
  ];

  protected readonly volume = signal(70);
  protected readonly muted = computed(() => this.volume() === 0);
  private volumeBefore = 70;
  /** Which menu is open, for the buttons' aria-expanded. */
  protected readonly open = signal<MenuId | null>(null);

  private readonly menus: Record<MenuId, Menu> = {
    more: { id: 'more', width: 240, height: 16 + 4 * 44, radius: 24, state: { x: 0, v: 0, target: 0 } },
    volume: { id: 'volume', width: 288, height: 56, radius: 20, state: { x: 0, v: 0, target: 0 } },
  };

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly moreButton = viewChild.required<ElementRef<HTMLElement>>('moreButton');
  private readonly volumeButton = viewChild.required<ElementRef<HTMLElement>>('volumeButton');
  private readonly moreMenu = viewChild.required<ElementRef<HTMLElement>>('moreMenu');
  private readonly volumeMenu = viewChild.required<ElementRef<HTMLElement>>('volumeMenu');

  private frame: number | null = null;
  private last = 0;
  private readonly view = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.ownerDocument.defaultView;
  private readonly still = !!this.view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    afterNextRender(() => {
      this.place('more');
      this.place('volume');
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.frame !== null) this.view?.cancelAnimationFrame(this.frame);
    });
  }

  protected toggle(id: MenuId): void {
    const opening = this.menus[id].state.target === 0;
    for (const menu of Object.values(this.menus)) menu.state = { ...menu.state, target: 0 };
    if (opening) this.menus[id].state = { ...this.menus[id].state, target: 1 };
    this.open.set(opening ? id : null);
    this.run();
  }

  protected closeAll(): void {
    if (this.open() === null) return;
    for (const menu of Object.values(this.menus)) menu.state = { ...menu.state, target: 0 };
    this.open.set(null);
    this.run();
  }

  /** A press outside the open menu and its button closes it. */
  protected outside(event: Event): void {
    const open = this.open();
    if (!open) return;
    const target = event.target as Node | null;
    const menu = open === 'more' ? this.moreMenu() : this.volumeMenu();
    const button = open === 'more' ? this.moreButton() : this.volumeButton();
    if (target && (menu.nativeElement.contains(target) || button.nativeElement.contains(target))) return;
    this.closeAll();
  }

  protected toggleMute(): void {
    if (this.volume() > 0) {
      this.volumeBefore = this.volume();
      this.volume.set(0);
    } else {
      this.volume.set(this.volumeBefore || 70);
    }
  }

  /** The springs, frame by frame, until both rest (the page's styles written straight, no change detection). */
  private run(): void {
    if (!this.view?.requestAnimationFrame || this.still) {
      for (const menu of Object.values(this.menus)) menu.state = { x: menu.state.target, v: 0, target: menu.state.target };
      this.place('more');
      this.place('volume');
      return;
    }
    if (this.frame !== null) return;
    this.last = this.view.performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000) / this.slow();
      this.last = now;
      let moving = false;
      for (const menu of Object.values(this.menus)) {
        menu.state = springStep(menu.state, dt, this.responseMs() / 1000, 1 - this.bounce() / 100);
        if (menu.state.x !== menu.state.target || menu.state.v !== 0) moving = true;
        this.place(menu.id);
      }
      this.frame = moving ? this.view!.requestAnimationFrame(tick) : null;
    };
    this.frame = this.view.requestAnimationFrame(tick);
  }

  /** The menu where its spring is: between its button's box and its own. */
  private place(id: MenuId): void {
    const menu = this.menus[id];
    const element = (id === 'more' ? this.moreMenu() : this.volumeMenu()).nativeElement;
    const buttonElement = (id === 'more' ? this.moreButton() : this.volumeButton()).nativeElement;
    const origin = this.stage().nativeElement.getBoundingClientRect();
    const relative = (rect: DOMRect): Box => ({ x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height });
    const button = relative(buttonElement.getBoundingClientRect());
    const bar = relative(this.bar().nativeElement.getBoundingClientRect());
    // 8 over the bar: the list from its button's start, the volume at the bar's end
    const to: Box = {
      x: id === 'more' ? button.x - 8 : bar.x + bar.width - menu.width,
      y: bar.y - 8 - menu.height,
      width: menu.width,
      height: menu.height,
    };
    const p = menu.state.x;
    const box = morphBox(button, to, p);
    const out = !(p <= 0.001 && menu.state.target === 0);
    const radius = Math.max(0, Math.min(button.width / 2 + (menu.radius - button.width / 2) * p, box.width / 2, box.height / 2));
    Object.assign(element.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      borderRadius: `${radius}px`,
      visibility: out ? 'visible' : 'hidden',
    });
    // the button's icon becomes the menu: it fades as what the menu holds comes, grown from the button's size
    const ghost = element.querySelector<HTMLElement>('.ghost');
    if (ghost) ghost.style.opacity = String(1 - smooth(0, 0.35, p));
    const content = element.querySelector<HTMLElement>('.content');
    if (content) {
      const scale = Math.max(box.width / menu.width, box.height / menu.height);
      content.style.opacity = String(smooth(0.15, 0.6, p));
      content.style.transform = `translate(${(box.width - menu.width * scale) / 2}px, ${(box.height - menu.height * scale) / 2}px) scale(${scale})`;
    }
  }
}
