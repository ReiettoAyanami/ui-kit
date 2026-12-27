import { DOCUMENT, DestroyRef, Directive, ElementRef, InjectionToken, booleanAttribute, computed, effect, inject, input, signal } from '@angular/core';

import { lenziTypeTones } from '../cover-art/cover-art';
import { LenziPalette, lenziCoverFailed, lenziPaletteFrom, lenziPaletteOfColours, lenziPaletteStyle } from './album-palette-colors';

export * from './album-palette-colors';
export * from './palette-reveal';

/** What reads a cover into its palette: `lenziPaletteFrom` (cached by address); a test gives one of its own. */
export const LENZI_PALETTE_READER = new InjectionToken<(source: string | HTMLImageElement, document: Document) => Promise<LenziPalette | null>>(
  'LENZI_PALETTE_READER',
  { providedIn: 'root', factory: () => lenziPaletteFrom },
);

/** How far outside the screen a cover is read already, so its colours are ready when it scrolls in. */
const READ_AHEAD = '300px';

/**
 * A cover's colours on an element (lenzi, 2026-12-15, Spowk: "fai adattare il pulsante play ecc all'album", Material
 * You's way): `[lenziAlbumPalette]="cover"` reads the cover once (cached, reduced to 64 px) and writes its palette as
 * variables on its element, `--lenzi-album-primary`, `-on-primary`, `-container`, `-on-container`, `-tint`, for what
 * is inside it to read. Greyscale artwork keeps neutral tones. No cover, or one that does not load: its Type cover's
 * tones (`lenziAlbumPaletteId`, `-Name`). Unreadable and transparent covers use the theme's cyan. A new cover keeps the old colours
 * until its own are ready, so nothing flashes. **Read when it comes near the screen** (lenzi, 2026-12-15: a home of many
 * cards): until then the theme's colours; `[lenziAlbumPaletteLazy]="false"` reads at once.
 */
@Directive({
  selector: '[lenziAlbumPalette]',
  exportAs: 'lenziAlbumPalette',
  host: {
    '[style]': 'style()',
    '[attr.data-album-palette]': "palette() ? 'cover' : 'theme'",
  },
})
export class LenziAlbumPalette {
  /** The cover: its address, or an `<img>` already on the page. None: the theme's cyan. */
  readonly lenziAlbumPalette = input<string | HTMLImageElement | null | undefined>(null);
  /** Read only once it comes near the screen (300 px ahead). */
  readonly lenziAlbumPaletteLazy = input(true, { transform: booleanAttribute });
  /**
   * Without a cover, the Type cover `LenziCoverArt` draws in its place has colours too (lenzi, 2026-12-15: "ogni card
   * deve usare i suoi colori per il play"): its id, else its name, as the cover art's; its two tones make the palette,
   * no pixel read.
   */
  readonly lenziAlbumPaletteId = input<string | null | undefined>(null);
  readonly lenziAlbumPaletteName = input<string | null | undefined>(null);

  private readonly document = inject(DOCUMENT);
  private readonly reader = inject(LENZI_PALETTE_READER);
  private readonly read = signal<LenziPalette | null>(null);
  /** Whether it has come near the screen (always, where there is no IntersectionObserver). */
  private readonly near = signal(false);

  /** The palette in use; null while there is none (the theme's cyan). */
  readonly palette = this.read.asReadonly();

  protected readonly style = computed(() => lenziPaletteStyle(this.palette()));

  /** The Type cover's palette, when there is no cover and a name or id to draw one from. */
  private readonly typePalette = computed(() => {
    const key = this.lenziAlbumPaletteId() ?? this.lenziAlbumPaletteName();
    if (!key) return null;
    const { a, b } = lenziTypeTones(key);
    return lenziPaletteOfColours(a, b);
  });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const Observer = this.document.defaultView?.IntersectionObserver;
    if (!Observer) this.near.set(true);
    else {
      const observer = new Observer(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          this.near.set(true);
          observer.disconnect();
        },
        { rootMargin: READ_AHEAD },
      );
      observer.observe(element);
      inject(DestroyRef).onDestroy(() => observer.disconnect());
    }

    effect((onCleanup) => {
      const source = this.lenziAlbumPalette();
      if (!source) {
        this.read.set(this.typePalette());
        return;
      }
      if (this.lenziAlbumPaletteLazy() && !this.near()) return;
      let live = true;
      onCleanup(() => (live = false));
      void this.reader(source, this.document).then((palette) => {
        if (!live) return;
        // a cover that did not load shows its Type cover: its Play in the Type cover's colours, not cyan
        const failed = typeof source === 'string' ? lenziCoverFailed(source) : source.complete && !source.naturalWidth;
        this.read.set(palette ?? (failed ? this.typePalette() : null));
      });
    });
  }
}
