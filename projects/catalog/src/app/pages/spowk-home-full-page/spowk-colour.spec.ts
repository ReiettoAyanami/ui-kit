// Spowk's home coloured from the Play pressed (lenzi, 2026-12-15: "una volta che usiamo il play tutto si colora da li
// partendo dal play. (MANTENENDO I COLORI SINGOLI DEL PLAY PER LE CARD) ... Fammi test"). A spec of its own, beside the
// page's: the covers are read by a fake reader (jsdom has no canvas), each cover a palette of its own.
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LenziSceneBackground } from '@lenzi/ui-kit/backgrounds';
import {
  LENZI_PALETTE_MIN_CONTRAST,
  LENZI_PALETTE_READER,
  LenziPalette,
  lenziContrast,
  lenziPaletteFrom,
  lenziPaletteOf,
  lenziPaletteOfColours,
} from '@lenzi/ui-kit/media';

import { MY_PLAYLISTS } from './spowk-gateway-data';
import { COLOURINGS, SpowkHomeFullPage, sceneIn, typePaletteOf } from './spowk-home-full-page';
import { SPOWK_CYAN_PHONE_SCENE, SPOWK_CYAN_SCENE } from './spowk-scene';

/** A palette for each cover: its primary says which cover it is. */
function fakePalette(cover: string): LenziPalette {
  const n = [...cover].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 4096, 7);
  const primary = `#${n.toString(16).padStart(3, '0')}abc`;
  return { source: primary, primary, onPrimary: '#101010', container: '#202020', onContainer: '#e0e0e0', tint: '#151515', contrast: 9, corrected: [], hue: n % 360 };
}

describe('Spowk home, coloured from the Play', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LENZI_PALETTE_READER, useValue: vi.fn((cover: string) => Promise.resolve(fakePalette(cover))) },
      ],
    });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
  });

  const open = async () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const window = element.querySelector<HTMLElement>('.whole .window')!;
    const scene: LenziSceneBackground = fixture.debugElement.query(By.directive(LenziSceneBackground)).componentInstance;
    /** Compare by card even when a mosaic moves the playing one to the front. */
    const cardColours = () =>
      Array.from(element.querySelectorAll<HTMLElement>('.whole lenzi-media-card'), (card) => ({
        title: card.getAttribute('aria-label')!,
        cover: card.querySelector('lenzi-cover-art img')?.getAttribute('src') ?? '',
        primary: card.style.getPropertyValue('--lenzi-album-primary'),
        icon: card.style.getPropertyValue('--lenzi-album-on-primary'),
        tint: card.style.getPropertyValue('--lenzi-album-tint'),
      })).sort((a, b) => a.title.localeCompare(b.title));
    /** The cards without a cover (a Type cover), each with the palette of the tones its cover art is drawn in. */
    const typeCards = () =>
      Array.from(element.querySelectorAll<HTMLElement>('.whole lenzi-media-card'))
        .filter((card) => !card.querySelector('lenzi-cover-art img'))
        .map((card) => {
          const art = card.querySelector<HTMLElement>('lenzi-cover-art')!;
          return { card, palette: lenziPaletteOfColours(art.style.getPropertyValue('--lenzi-cover-a'), art.style.getPropertyValue('--lenzi-cover-b'))! };
        });
    const pressCard = async (card: HTMLElement) => {
      card.querySelector<HTMLButtonElement>('button.play')!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    /** Presses a card's Play: the first card of the window with this cover. */
    const press = async (cover: string) => {
      const card = Array.from(element.querySelectorAll<HTMLElement>('.whole lenzi-media-card')).find(
        (candidate) => (candidate.querySelector('lenzi-cover-art img')?.getAttribute('src') ?? '') === cover,
      )!;
      card.querySelector<HTMLButtonElement>('button.play')!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, element, window, cardColours, press, typeCards, pressCard, scene };
  };

  it('every card’s Play has its own album’s colours, even when nothing plays', async () => {
    const { cardColours } = await open();
    const cards = cardColours();
    expect(cards.length).toBeGreaterThan(16);
    for (const card of cards) {
      if (card.cover) expect(card.primary).toBe(fakePalette(card.cover).primary);
      else expect(card.primary).not.toBe('var(--mat-sys-tertiary)');
    }
  });

  // lenzi, 2026-12-15: "ogni card deve usare i suoi colori per il play": a Type cover too (Treno, Songs for the rain…)
  it('a card without a cover: its Play in its Type cover’s colours, not cyan, readable at 4.5:1', async () => {
    const { typeCards } = await open();
    const cards = typeCards();
    expect(cards.length).toBeGreaterThan(0);
    for (const { card, palette } of cards) {
      expect(card.getAttribute('data-album-palette')).toBe('cover');
      expect(card.style.getPropertyValue('--lenzi-album-primary')).toBe(palette.primary);
      expect(lenziContrast(palette.primary, palette.onPrimary)).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
    }
  });

  it('its Play pressed, the window takes its Type cover’s palette, the other cards keep theirs; another one, its own', async () => {
    const { window, cardColours, typeCards, pressCard } = await open();
    const before = cardColours();
    const [first, ...rest] = typeCards();
    await pressCard(first!.card);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(first!.palette.primary);
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe(first!.palette.primary);
    expect(cardColours()).toEqual(before);
    const other = rest.find((candidate) => candidate.palette.primary !== first!.palette.primary)!;
    await pressCard(other.card);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(other.palette.primary);
  });

  it('the hero, a card too, has its own', async () => {
    const { element } = await open();
    const hero = element.querySelector<HTMLElement>('.hero')!;
    expect(hero.getAttribute('data-album-palette')).toBe('cover');
  });

  it('before any Play the window has the theme’s cyan: no palette of its own', async () => {
    const { window } = await open();
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe('');
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe('');
  });

  it('after a Play the window takes that album’s palette: the bar’s Play, the wave, the accents', async () => {
    const { window, cardColours, press } = await open();
    const cover = cardColours().find((card) => card.cover)!.cover;
    await press(cover);
    const palette = fakePalette(cover);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(palette.primary);
    expect(window.style.getPropertyValue('--lenzi-album-on-primary')).toBe(palette.onPrimary);
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe(palette.primary);
  });

  it('B follows a grey album, a coloured one and a card without a cover while the cards keep their own colours, the hero the last collection’s', async () => {
    const [greyCover, colourCover] = MY_PLAYLISTS.filter((card) => card.cover).map((card) => card.cover);
    const grey = lenziPaletteOf([120, 120, 120, 255])!;
    const red = lenziPaletteOf([214, 30, 60, 255])!;
    TestBed.overrideProvider(LENZI_PALETTE_READER, {
      useValue: async (cover: string) => (cover === greyCover ? grey : cover === colourCover ? red : fakePalette(cover)),
    });
    const { element, window, cardColours, press, typeCards, pressCard, scene } = await open();
    const hero = () => element.querySelector<HTMLElement>('.hero')!;
    const before = cardColours();
    expect(before.find((card) => card.cover === greyCover)).toMatchObject({ primary: grey.primary, icon: grey.onPrimary, tint: grey.tint });
    expect(before.find((card) => card.cover === colourCover)).toMatchObject({ primary: red.primary, icon: red.onPrimary, tint: red.tint });
    const background = window.querySelector<HTMLElement>('.scene')!;
    for (const [cover, palette] of [[greyCover!, grey], [colourCover!, red]] as const) {
      await press(cover);
      expect(window.style.getPropertyValue('--mat-sys-primary')).toBe(palette.primary);
      expect(window.style.getPropertyValue('--lenzi-album-on-primary')).toBe(palette.onPrimary);
      expect(background.style.getPropertyValue('--mat-sys-surface')).toContain(palette.tint);
      expect(scene.scene()).toEqual(sceneIn(SPOWK_CYAN_SCENE, palette));
      expect(scene.phoneScene()).toEqual(sceneIn(SPOWK_CYAN_PHONE_SCENE, palette));
      expect(cardColours()).toEqual(before);
      // the hero is the last collection put in play: its own colours, the same as its card's
      expect(hero().style.getPropertyValue('--lenzi-album-primary')).toBe(palette.primary);
    }
    // no cover: its Type cover's colours, not cyan (lenzi, 2026-12-15: "grey is a color too, why do you still use cyan")
    const [typeCard] = typeCards();
    await pressCard(typeCard!.card);
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe(typeCard!.palette.primary);
    expect(background.style.getPropertyValue('--mat-sys-surface')).toContain(typeCard!.palette.tint);
    expect(scene.scene()).toEqual(sceneIn(SPOWK_CYAN_SCENE, typeCard!.palette));
    expect(cardColours()).toEqual(before);
    expect(hero().style.getPropertyValue('--lenzi-album-primary')).toBe(typeCard!.palette.primary);
  });

  it('ignores a late palette and clears the previous colours when the next cover cannot be read', async () => {
    const { fixture, window, press, scene } = await open();
    const reader = vi.mocked(TestBed.inject(LENZI_PALETTE_READER));
    const [first, second] = MY_PLAYLISTS.filter((card) => card.cover);
    let finish!: (palette: LenziPalette) => void;
    reader.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await press(first!.cover);
    await press(second!.cover);
    finish(fakePalette(first!.cover));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe(fakePalette(second!.cover).primary);
    reader.mockResolvedValueOnce(null);
    await press(first!.cover);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe('var(--mat-sys-tertiary)');
    expect(scene.scene()).toBe(SPOWK_CYAN_SCENE);
  });

  it('paused, the colours stay; another album, its colours', async () => {
    const { window, cardColours, press } = await open();
    const [first, second] = cardColours()
      .map((card) => card.cover)
      .filter((cover, i, all) => cover && all.indexOf(cover) === i);
    await press(first!);
    await press(first!); // pause
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(fakePalette(first!).primary);
    await press(second!);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(fakePalette(second!).primary);
  });

  it('two ways of how far it goes, each with its "Choose this" and its notes; B tints the window, A only the accents', async () => {
    const { fixture, element, window, cardColours, press, scene } = await open();
    const colourings = Array.from(element.querySelectorAll('.colouring'));
    expect(colourings.map((c) => c.querySelector('.name')?.textContent)).toEqual(COLOURINGS.map((c) => c.name));
    for (const colouring of colourings) {
      expect(colouring.querySelector('app-choose-button')).not.toBeNull();
      expect(colouring.querySelector('app-mockup-comment')).not.toBeNull();
    }
    await press(cardColours().find((card) => card.cover)!.cover);
    expect(window.style.backgroundColor).toContain('color-mix');
    (fixture.componentInstance as unknown as { pickedColouring: { set(v: string): void } }).pickedColouring.set('accents');
    fixture.detectChanges();
    expect(window.style.backgroundColor).toBe('');
    expect(scene.scene()).toBe(SPOWK_CYAN_SCENE);
    expect(scene.phoneScene()).toBe(SPOWK_CYAN_PHONE_SCENE);
    expect(window.style.getPropertyValue('--mat-sys-primary')).not.toBe('');
  });

  it('keeps every lamp neutral, including all stops of the shifting lamp, on desktop and phone', () => {
    const grey = lenziPaletteOf([0, 0, 0, 255, 255, 255, 255, 255])!;
    for (const base of [SPOWK_CYAN_SCENE, SPOWK_CYAN_PHONE_SCENE]) {
      const lamps = sceneIn(base, grey).blobs.filter((blob) => blob.material === 'lamp');
      const tones = lamps.flatMap((blob) => blob.colours ?? [blob.colour!]);
      expect(tones).toHaveLength(base === SPOWK_CYAN_SCENE ? 5 : 1);
      for (const tone of tones) expect(tone).toMatch(/^#([0-9a-f]{2})\1\1$/);
    }
  });

  it('B turns the scene’s lamps to the album’s hue; no palette, the scene as it is', () => {
    expect(sceneIn(SPOWK_CYAN_SCENE, null)).toBe(SPOWK_CYAN_SCENE);
    const recoloured = sceneIn(SPOWK_CYAN_SCENE, fakePalette('covers/a.jpg'));
    expect(recoloured.blobs.length).toBe(SPOWK_CYAN_SCENE.blobs.length);
    expect(JSON.stringify(recoloured.blobs)).not.toContain('#00a5b8');
  });

  it('a cover that does not load (its Type cover drawn instead): the window takes the Type cover’s colours, not cyan', async () => {
    const { fixture, window, press } = await open();
    // the last: lenziPaletteFrom remembers the failed address for the rest of the file
    const card = MY_PLAYLISTS.filter((candidate) => candidate.cover).at(-1)!;
    // the address fails to load once (lenziPaletteFrom remembers it), so the reader gives no palette for it
    class Image {
      onload!: () => void;
      onerror!: () => void;
      set src(_: string) {
        this.onerror();
      }
    }
    expect(await lenziPaletteFrom(card.cover!, { defaultView: { Image } } as unknown as Document)).toBeNull();
    vi.mocked(TestBed.inject(LENZI_PALETTE_READER)).mockResolvedValueOnce(null);
    await press(card.cover!);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(typePaletteOf(card.id)!.primary);
  });
});
