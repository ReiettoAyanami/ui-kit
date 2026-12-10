import { Component, ElementRef, booleanAttribute, computed, input, model, numberAttribute, output, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { BAR_GLASS, BlobShapeName, LenziGlassKnob, LenziGlassSlider, glassLens } from '@lenzi/ui-kit/backgrounds';

import { LenziMediaItem, LenziRepeat, lenziPlayTime } from '../media';
import { LenziSoundWave } from '../sound-wave/sound-wave';

/**
 * The bar of what plays (lenzi, 2026-12-10, Spowk: "Come il catalogo del kit": the page over the scene, the player in a
 * glass bar at the bottom): the cover, the title bold and who made it under it; shuffle, previous, play or pause, next,
 * repeat; where it is, as the wave of Android's music player, with the times either side; the volume. On a phone the
 * cover, the words, play and next, and where it is as a line along its foot. Put in the shell's dock
 * (`lenziShellDock`), it floats at the bottom of every page and the pages end above it.
 */
/** The player bar's glass: the bar of pages', what is behind it blurred a little (lenzi, 2026-12-10). */
export const PLAYER_GLASS = { ...BAR_GLASS, blur: 3 };

@Component({
  selector: 'lenzi-player-bar',
  imports: [LenziGlassKnob, LenziGlassSlider, LenziSoundWave, MatIconModule, MatTooltipModule],
  templateUrl: './player-bar.html',
  styleUrl: './player-bar.css',
  host: { role: 'region', '[attr.aria-label]': 'label()', '[class.idle]': '!item()' },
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
  /** Its name for a screen reader. */
  readonly label = input('Player');

  /** Play or pause pressed (the app decides which, from `playing`). */
  readonly toggled = output<void>();
  readonly previous = output<void>();
  readonly next = output<void>();
  /** A place in it chosen, in seconds. */
  readonly seek = output<number>();
  /** The cover or the words tapped: open what plays. */
  readonly opened = output<void>();

  protected readonly time = lenziPlayTime;
  /** The shapes the knob of where it is turns through while it plays (lenzi, 2026-12-10: "usa una forma che cambia"). */
  protected readonly knobShapes: readonly BlobShapeName[] = ['flower', 'clover4', 'sunny'];
  protected readonly share = computed(() => (this.duration() > 0 ? Math.min(1, Math.max(0, this.position() / this.duration())) : 0));
  protected readonly repeatIcon = computed(() => (this.repeat() === 'one' ? 'repeat_one' : 'repeat'));
  protected readonly repeatLabel = computed(() => ({ off: 'Repeat', all: 'Repeat one', one: 'Do not repeat' })[this.repeat()]);
  private volumeBefore = 70;

  private readonly glass = viewChild.required<ElementRef<HTMLElement>>('glass');

  constructor() {
    // Liquid Glass bending all of its bending, whatever the app (lenzi, 2026-12-10: "la barra falla di liquidglass tinta
    // viola"): the glass of the bar of pages, what is behind blurred a little ("blurra leggermente lo sfondo"); where the
    // browser does not bend, its CSS blurs
    glassLens(() => this.glass().nativeElement, PLAYER_GLASS, 1);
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
}
