// The window in the colours of the last collection put in play, and only of it (lenzi, 2026-12-19: "il cambio deve
// avvenire solo per quanto riguarda la playlist attuale. non altre risorse come per esempio il colore della canzone o
// del suo album ( a meno che quello che non sia stato messo in play é il suo album ) deve essere il colore dell'ultima
// collection messa in play"). One test for each way the page changes what plays; the oil stain only when the
// collection changes. The covers are read by a fake reader (jsdom has no canvas).
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LENZI_PALETTE_READER, LenziPalette, LenziPlayerBar, LenziTrackList } from '@lenzi/ui-kit/media';

import { MY_PLAYLISTS } from './spowk-gateway-data';
import { SpowkHomeFullPage } from './spowk-home-full-page';
import { SpowkPlayback } from './spowk-playback';

function fakePalette(cover: string): LenziPalette {
  const n = [...cover].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 4096, 7);
  const primary = `#${n.toString(16).padStart(3, '0')}abc`;
  return { source: primary, primary, onPrimary: '#101010', container: '#202020', onContainer: '#e0e0e0', tint: '#151515', contrast: 9, corrected: [], hue: n % 360 };
}

describe('Spowk home, the colours of the last collection put in play', () => {
  let stains: number;
  const original = (document as unknown as { startViewTransition?: unknown }).startViewTransition;

  beforeEach(() => {
    stains = 0;
    // a view transition that changes at once and never draws: each one is a stain (the kit's reveal)
    (document as unknown as { startViewTransition?: unknown }).startViewTransition = (update: () => void) => {
      stains++;
      update();
      return { ready: new Promise<void>(() => undefined), finished: Promise.resolve(), updateCallbackDone: Promise.resolve() };
    };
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

  afterEach(() => {
    (document as unknown as { startViewTransition?: unknown }).startViewTransition = original;
  });

  const open = async () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
    };
    await settle();
    const element = fixture.nativeElement as HTMLElement;
    const window = element.querySelector<HTMLElement>('.whole .window')!;
    const colour = () => window.style.getPropertyValue('--lenzi-album-primary');
    const playback = fixture.debugElement.injector.get(SpowkPlayback);
    const bar = fixture.debugElement.query(By.css('.whole lenzi-player-bar')).componentInstance as LenziPlayerBar;
    /** Presses the Play of the first card of the window with this title. */
    const press = async (title: string) => {
      const card = Array.from(element.querySelectorAll<HTMLElement>('.whole lenzi-media-card')).find((c) => c.getAttribute('aria-label') === title)!;
      card.querySelector<HTMLButtonElement>('button.play')!.click();
      await settle();
    };
    const coverOf = (title: string) => MY_PLAYLISTS.concat(playback.queue()).find((card) => card.title === title)!.cover!;
    return { fixture, element, colour, playback, bar, press, settle, coverOf };
  };

  /** Two cards with covers of their own, different colours. */
  const two = (queue: readonly { title: string; cover?: string | null }[]) => {
    const covered = queue.filter((card) => card.cover);
    const first = covered[0]!;
    const second = covered.find((card) => fakePalette(card.cover!).primary !== fakePalette(first.cover!).primary)!;
    return [first, second] as const;
  };

  it('a card’s Play: the window in its collection’s colours, with one stain', async () => {
    const { colour, press, playback } = await open();
    const [first] = two(playback.queue());
    expect(colour()).toBe('');
    await press(first.title);
    expect(colour()).toBe(fakePalette(first.cover!).primary);
    expect(stains).toBe(1);
  });

  it('the bar’s Next and Previous change the song, never the colours, and no stain', async () => {
    const { colour, press, playback, bar, settle } = await open();
    const [first] = two(playback.queue());
    await press(first.title);
    const before = colour();
    const loaded = playback.current();
    bar.next.emit();
    await settle();
    expect(playback.current()).not.toBe(loaded);
    expect(colour()).toBe(before);
    bar.next.emit();
    await settle();
    bar.previous.emit();
    await settle();
    expect(colour()).toBe(before);
    expect(stains).toBe(1);
  });

  it('paused and played again (the bar, or the card’s own Play): the same colours, no stain', async () => {
    const { colour, press, playback, bar, settle } = await open();
    const [first] = two(playback.queue());
    await press(first.title);
    const before = colour();
    bar.toggled.emit();
    await settle();
    bar.toggled.emit();
    await settle();
    await press(first.title);
    await press(first.title);
    expect(colour()).toBe(before);
    expect(stains).toBe(1);
  });

  it('another collection put in play: its colours, a second stain; after Next, Play on the first again: back to it', async () => {
    const { colour, press, playback, bar, settle } = await open();
    const [first, second] = two(playback.queue());
    await press(first.title);
    await press(second.title);
    expect(colour()).toBe(fakePalette(second.cover!).primary);
    expect(stains).toBe(2);
    bar.next.emit();
    await settle();
    await press(first.title);
    expect(colour()).toBe(fakePalette(first.cover!).primary);
    expect(stains).toBe(3);
  });

  it('the hero is the last collection put in play: a song of its list plays it again, its colours stay', async () => {
    const { fixture, colour, playback, settle } = await open();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.hero .hero-title')?.textContent).toBe('Violet');
    const other = playback.queue().find((card) => card.kind === 'playlist' && card.cover)!;
    playback.play(other);
    await settle();
    expect(element.querySelector('.hero .hero-title')?.textContent).toBe(other.title);
    expect(colour()).toBe(fakePalette(other.cover!).primary);
    const list = fixture.debugElement.query(By.directive(LenziTrackList)).componentInstance as LenziTrackList;
    list.played.emit({ track: list.tracks()[1]!, index: 1 } as never);
    await settle();
    expect(playback.collection()).toBe(other.id);
    expect(colour()).toBe(fakePalette(other.cover!).primary);
  });

  it('the bar’s play with nothing loaded starts the first collection: its colours', async () => {
    const { colour, playback, bar, settle } = await open();
    bar.toggled.emit();
    await settle();
    const first = playback.queue()[0]!;
    expect(playback.collection()).toBe(first.id);
    if (first.cover) expect(colour()).toBe(fakePalette(first.cover).primary);
    expect(stains).toBe(1);
  });
});

describe('SpowkPlayback, the collection put in play', () => {
  it('Play sets it; Previous and Next load another card but keep it', () => {
    TestBed.configureTestingModule({ providers: [SpowkPlayback] });
    const playback = TestBed.inject(SpowkPlayback);
    playback.queue.set(MY_PLAYLISTS);
    playback.play(MY_PLAYLISTS[1]!);
    expect(playback.collection()).toBe(MY_PLAYLISTS[1]!.id);
    playback.move(1);
    expect(playback.current()).toBe(MY_PLAYLISTS[2]!.id);
    expect(playback.collection()).toBe(MY_PLAYLISTS[1]!.id);
    playback.move(-1);
    playback.move(-1);
    expect(playback.collection()).toBe(MY_PLAYLISTS[1]!.id);
  });
});
