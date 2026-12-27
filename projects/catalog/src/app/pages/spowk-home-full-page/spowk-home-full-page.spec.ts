import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { FOLLOWED_ARTISTS, MY_PLAYLISTS, RECENTLY_PLAYED, SAVED_ALBUMS, byLine, mostPlayed, playedArtists, recentCards } from './spowk-gateway-data';
import { PROPOSALS, SPOWK_CHOSEN, SPOWK_HERO_PHONE_ROWS, SpowkHomeFullPage, collectionTracks } from './spowk-home-full-page';
import { SpowkPlayback } from './spowk-playback';

describe('SpowkHomeFullPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  const open = () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('three ideas of what keeps the card’s time, each with its "Choose this" and its notes, its cards and both states', () => {
    const { element } = open();
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(PROPOSALS.map((proposal) => proposal.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(3);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(3);
    PROPOSALS.forEach((proposal, i) => {
      const cards = Array.from(proposals[i]!.querySelectorAll('lenzi-media-card'));
      expect(cards.length).toBe(6);
      expect(cards.every((card) => card.getAttribute('data-edge') === proposal.key)).toBe(true);
      const [stopped, playing] = Array.from(proposals[i]!.querySelectorAll('.state lenzi-media-card'));
      expect(stopped!.classList.contains('on')).toBe(false);
      expect(playing!.classList.contains('on')).toBe(true);
      const keeper = { outline: '.outline .done', dots: '.foot-wave', 'dots-top': '.edge-wave' }[proposal.key as 'outline' | 'dots' | 'dots-top'];
      expect(stopped!.querySelector(keeper)).not.toBeNull();
      expect(playing!.querySelector(keeper)).not.toBeNull();
    });
  });

  it('the whole home, once, cyan over a scene of its own: the hero on liquid glass, mosaic A beside it, the cards and the bar H', () => {
    const { element } = open();
    const window = element.querySelector('.whole .window')!;
    expect(window.classList).toContain('lenzi-accent-cyan');
    expect(element.querySelectorAll('lenzi-scene').length).toBe(1);
    expect(window.querySelector('.scene lenzi-scene')).not.toBeNull();
    expect(window.querySelector('.hero > .glass[lenziLiquidGlass]')).not.toBeNull();
    expect(window.querySelector('.hero lenzi-frost')).toBeNull();
    expect(window.querySelector('.hero .hero-title')?.textContent).toBe('Violet');
    expect(window.querySelector('.hero lenzi-track-list')).not.toBeNull();
    expect(window.querySelectorAll('.artist lenzi-cover-art').length).toBe(5);
    // mosaic A, small, going on sideways: the playlists then the albums, 8 a page
    const strip = window.querySelector('.strip-block app-spowk-mosaic[data-mosaic="strip"]')!;
    expect(strip.querySelectorAll('.strip-page').length).toBe(2);
    expect(strip.querySelectorAll('.strip-page lenzi-media-card.fill').length).toBe(MY_PLAYLISTS.length + 8);
    // under it mosaic B, lenzi's choice, also without the server of the choices (2026-12-15: "default mosaico B")
    const lower = window.querySelector('app-spowk-mosaic.lower[data-mosaic="playing"]')!;
    expect(lower.querySelectorAll('lenzi-media-card').length).toBe(16);
    expect(window.querySelector('.grid')).toBeNull();
    // Spotify gives no picture for some: the Type cover, without its name on a card
    const shown = [...recentCards(RECENTLY_PLAYED).slice(0, 8), ...MY_PLAYLISTS.slice(0, 8)];
    expect(lower.querySelectorAll('lenzi-cover-art .type').length).toBe(shown.filter((card) => !card.cover).length);
    expect(window.querySelector('.dock lenzi-player-bar')).not.toBeNull();
  });

  it('the whole home on lenzi’s edge (E) until another is chosen or picked', () => {
    const { fixture, element } = open();
    const edges = () => Array.from(element.querySelectorAll('.whole lenzi-media-card')).map((card) => card.getAttribute('data-edge'));
    expect(new Set(edges())).toEqual(new Set([SPOWK_CHOSEN.edge]));
    (fixture.componentInstance as unknown as { picked: { set: (edge: string) => void } }).picked.set('soft');
    fixture.detectChanges();
    expect(new Set(edges())).toEqual(new Set(['soft']));
  });

  it('the lower part mosaic B (lenzi’s) until another is chosen or picked: the table, or another mosaic, on the same edge', () => {
    const { fixture, element } = open();
    expect(element.querySelector('.whole app-spowk-mosaic.lower')?.getAttribute('data-mosaic')).toBe('playing');
    expect(element.querySelector('.whole .grid')).toBeNull();
    const page = fixture.componentInstance as unknown as { pickedLower: { set: (lower: string) => void }; picked: { set: (edge: string) => void } };
    page.pickedLower.set('bento');
    page.picked.set('wave');
    fixture.detectChanges();
    const mosaic = element.querySelector('.whole app-spowk-mosaic.lower')!;
    expect(mosaic.getAttribute('data-mosaic')).toBe('bento');
    const cards = Array.from(mosaic.querySelectorAll('lenzi-media-card.fill'));
    expect(cards.length).toBe(16);
    expect(new Set(cards.map((card) => card.getAttribute('data-edge')))).toEqual(new Set(['wave']));
    page.pickedLower.set('table');
    fixture.detectChanges();
    expect(element.querySelector('.whole app-spowk-mosaic.lower')).toBeNull();
    expect(element.querySelectorAll('.whole .grid lenzi-media-card').length).toBeGreaterThan(0);
  });

  it('Play loads a card, and another keeps where the first was left', () => {
    const { fixture, element } = open();
    const page = fixture.componentInstance as unknown as { current: () => string | null; left: () => Record<string, number> };
    const cards = () => Array.from(element.querySelector('.proposal .grid')!.querySelectorAll('lenzi-media-card'));
    (cards()[0]!.querySelector('.play') as HTMLButtonElement).click();
    expect(page.current()).toBe('al-violet');
    (cards()[1]!.querySelector('.play') as HTMLButtonElement).click();
    expect(page.current()).toBe(recentCards(RECENTLY_PLAYED)[1]!.id);
    expect(page.left()).toEqual({ 'al-violet': 0 });
  });

  it('the data as Spowk’s Catalog makes it: an album card a track, each once; the most played; the artists played', () => {
    const recent = recentCards(RECENTLY_PLAYED);
    expect(new Set(recent.map((card) => card.id)).size).toBe(recent.length);
    expect(recent[0]!.id).toBe(RECENTLY_PLAYED[0]!.albumId);
    const most = mostPlayed(RECENTLY_PLAYED)!;
    expect(most.card.title).toBe('Violet');
    expect(most.plays).toBe(RECENTLY_PLAYED.filter((track) => track.albumId === 'al-violet').length);
    expect(most.tracks.map((track) => track.title)).toEqual(['Neon Rivers', 'Glass Harbour', 'Slow Orbit', 'Violet Hours', 'Afterglow']);
    const artists = playedArtists(RECENTLY_PLAYED, FOLLOWED_ARTISTS);
    expect(artists[0]!.card.title).toBe('Lowk');
    expect(artists[0]!.card.cover).toBe(FOLLOWED_ARTISTS[0]!.cover);
  });

  it('one line a card, kind first, as lenzi wrote it, never joined by "·"', () => {
    expect(byLine(SAVED_ALBUMS[3]!)).toBe('EP, Grain');
    expect(byLine(recentCards(RECENTLY_PLAYED)[0]!)).toBe('Album, Lowk');
    expect(byLine(MY_PLAYLISTS[0]!)).toBe('Playlist, lenzi');
    expect(byLine(MY_PLAYLISTS[2]!)).toBe('Playlist, Spotify');
    expect(byLine(FOLLOWED_ARTISTS[0]!)).toBe('Artist');
  });

  it('alone (/spowk-app): no proposals, one "Choose this" for the home and one for each colouring, the open choices picked here and applied to the cards', () => {
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
    const { fixture, element } = open();
    expect(element.querySelectorAll('.proposal').length).toBe(0);
    expect(element.querySelectorAll('.app-head > .head app-choose-button').length).toBe(1);
    expect(element.querySelectorAll('.colouring app-choose-button').length).toBe(2);
    const page = fixture.componentInstance as unknown as { pickedLow: { set: (key: string) => void }; pickedFade: { set: (key: string) => void }; pickedFont: { set: (key: string) => void } };
    page.pickedLow.set('slim');
    page.pickedFade.set('soft');
    page.pickedFont.set('figtree');
    fixture.detectChanges();
    const cards = Array.from(element.querySelectorAll('.whole lenzi-media-card'));
    expect(new Set(cards.map((card) => card.getAttribute('data-low')))).toEqual(new Set(['slim']));
    expect(new Set(cards.map((card) => card.getAttribute('data-fade')))).toEqual(new Set(['soft']));
    expect(element.querySelector<HTMLElement>('.whole .window')!.style.getPropertyValue('--lenzi-font-title')).toContain('Figtree');
  });
});

// lenzi, 2026-12-19: "qui last played (collection ecc)", "Show all ti deve portare alla pagina dell'album fai che si
// allinea alla fine del mosaico e che non si espanda cosí, fai che le canzoni ci sono giá tutte devi solo scorrere"
describe('Spowk home: the hero is the last collection played', () => {
  let phone = false;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    phone = false;
    // jsdom has no matchMedia: one that says whether the window is a phone's
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({ matches: phone && query.includes('899px'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }) as unknown as MediaQueryList,
    });
  });
  afterEach(() => delete (window as { matchMedia?: unknown }).matchMedia);

  const open = () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const hero = () => element.querySelector('.whole .hero')!;
    return { fixture, element, hero, playback: fixture.debugElement.injector.get(SpowkPlayback) };
  };

  it('before any Play the album of the last track played: Last played, its kind, name and author, every track, Show all to its page', () => {
    const { hero } = open();
    expect(hero().querySelector('.eyebrow')?.textContent).toBe('Last played');
    expect(hero().querySelector('.hero-title')?.textContent).toBe('Violet');
    expect(hero().textContent).toContain('Album, Lowk');
    expect(hero().textContent).not.toContain('Most played');
    expect(Array.from(hero().querySelectorAll('.hero-tracks .row .title')).map((title) => title.textContent)).toEqual(['Neon Rivers', 'Glass Harbour', 'Slow Orbit', 'Violet Hours', 'Afterglow']);
    expect(hero().querySelector('.show-all')?.getAttribute('href')).toBe('/album/al-violet');
    expect(hero().querySelector('.hero-top')?.getAttribute('href')).toBe('/album/al-violet');
  });

  it('a Play on a playlist: the hero is that playlist, all its tracks scrolling inside it, never a 0:00 row; Previous and Next do not change it', () => {
    const { fixture, hero, playback } = open();
    const playlist = MY_PLAYLISTS[2]!;
    playback.play(playlist);
    fixture.detectChanges();
    expect(hero().querySelector('.hero-title')?.textContent).toBe(playlist.title);
    const rows = hero().querySelectorAll('.hero-tracks .row');
    expect(rows.length).toBe(collectionTracks(playlist).length);
    expect(rows.length).toBeGreaterThan(SPOWK_HERO_PHONE_ROWS);
    expect(Array.from(hero().querySelectorAll('.hero-tracks .length')).some((length) => length.textContent === '0:00')).toBe(false);
    expect(hero().querySelector('.hero-tracks')?.getAttribute('role')).toBe('region');
    expect(hero().querySelector('.show-all')?.getAttribute('href')).toBe(`/playlist/${playlist.id}`);
    playback.move(1);
    playback.move(1);
    fixture.detectChanges();
    expect(hero().querySelector('.hero-title')?.textContent).toBe(playlist.title);
  });

  it('every collection’s tracks playable: a name and a length, each once', () => {
    for (const card of [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)]) {
      const tracks = collectionTracks(card);
      expect(tracks.length).toBeGreaterThan(0);
      expect(tracks.every((track) => track.duration > 0 && track.title.trim() !== '')).toBe(true);
      expect(new Set(tracks.map((track) => track.id)).size).toBe(tracks.length);
    }
  });

  it('on a phone (below 900 px) its first rows and Show all, the list not a scroller', () => {
    phone = true;
    const { fixture, hero, playback } = open();
    playback.play(MY_PLAYLISTS[0]!);
    fixture.detectChanges();
    expect(hero().querySelectorAll('.hero-tracks .row').length).toBe(SPOWK_HERO_PHONE_ROWS);
    expect(hero().querySelector('.show-all')?.getAttribute('href')).toBe(`/playlist/${MY_PLAYLISTS[0]!.id}`);
  });
});
