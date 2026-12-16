// Spowk's home's data for the mockup, in the shapes Spowk's Gateway gives (spotify-client/src/app/data/models.ts, and
// what gateway.ts and catalog.ts make of Spotify's answers, 2026-12-15): recently played as tracks (the last 50, the
// newest first; the official API says no more), the user's playlists, saved albums and followed artists as cards.
// Made up, the pictures local (demo/covers, Lorem Picsum's photos, CREDITS.md there), some empty as Spotify gives them
// (a new playlist, an artist without a photo). A plain data module (no schematic makes one).

/** Spowk's Track (models.ts). */
export interface Track {
  id: string;
  uri: string;
  title: string;
  /** Who made it, one line ("Artist, Other artist"). */
  by: string;
  artistIds: string[];
  album: string;
  albumId: string;
  /** Seconds. */
  duration: number;
  cover: string;
}

/** Spowk's Card (models.ts): what the home and the library show; it opens its page. */
export interface Card {
  kind: 'playlist' | 'album' | 'artist';
  id: string;
  title: string;
  /** Its facts, one a line. */
  lines: string[];
  cover: string;
}

const cover = (n: number | null): string => (n === null ? '' : `demo/covers/p${n}.jpg`);

interface AlbumSeed {
  id: string;
  name: string;
  artist: string;
  artistId: string;
  kind: 'Album' | 'Single' | 'EP';
  year: number;
  cover: string;
  songs: [string, number][];
}

const ALBUMS: AlbumSeed[] = [
  { id: 'al-violet', name: 'Violet', artist: 'Lowk', artistId: 'ar-lowk', kind: 'Album', year: 2026, cover: cover(40), songs: [['Neon Rivers', 212], ['Glass Harbour', 187], ['Slow Orbit', 241], ['Violet Hours', 198], ['Afterglow', 226]] },
  { id: 'al-lens', name: 'Under the Lens', artist: 'The Blobs', artistId: 'ar-blobs', kind: 'Album', year: 2025, cover: cover(41), songs: [['Paper Lungs', 201], ['Static Bloom', 176], ['Soft Machines', 233]] },
  { id: 'al-saudade', name: 'Saudade', artist: 'Nadia Vela', artistId: 'ar-nadia', kind: 'Album', year: 2024, cover: cover(42), songs: [['Midnight Ferry', 244], ['Low Tide', 205], ['Casa Vazia', 188]] },
  { id: 'al-grain', name: 'Film Grain', artist: 'Grain', artistId: 'ar-grain', kind: 'EP', year: 2026, cover: cover(43), songs: [['Halogen', 190], ['Silver Salt', 171]] },
  { id: 'al-fleet', name: 'Night Fleet', artist: 'Squircle', artistId: 'ar-squircle', kind: 'Album', year: 2025, cover: cover(57), songs: [['Harbour Lights', 214], ['Sonar', 199], ['Keel', 182]] },
  { id: 'al-bezel', name: 'Bezel', artist: 'Mira Sol', artistId: 'ar-mira', kind: 'Single', year: 2026, cover: '', songs: [['Bezel', 203]] },
  { id: 'al-tide', name: 'Low Tide', artist: 'Mira Sol', artistId: 'ar-mira', kind: 'Album', year: 2023, cover: cover(45), songs: [['Dream Coast', 230], ['Undertow', 208]] },
  { id: 'al-halogen', name: 'Halogen', artist: 'Lowk', artistId: 'ar-lowk', kind: 'Single', year: 2025, cover: cover(46), songs: [['Halogen', 196]] },
];

const tracksOf = (album: AlbumSeed): Track[] =>
  album.songs.map(([title, duration], i) => ({
    id: `${album.id}-${i + 1}`,
    uri: `spotify:track:${album.id}-${i + 1}`,
    title,
    by: album.artist,
    artistIds: [album.artistId],
    album: album.name,
    albumId: album.id,
    duration,
    cover: album.cover,
  }));

const BY_ID = new Map(ALBUMS.flatMap(tracksOf).map((track) => [track.id, track]));

/** The order played lately, newest first: Violet most, then the rest (album id, track number). */
const PLAYED: [string, number][] = [
  ['al-violet', 1], ['al-violet', 2], ['al-violet', 3], ['al-lens', 1], ['al-violet', 4], ['al-violet', 5], ['al-saudade', 1],
  ['al-saudade', 2], ['al-violet', 1], ['al-grain', 1], ['al-grain', 2], ['al-fleet', 1], ['al-lens', 2], ['al-lens', 3],
  ['al-violet', 2], ['al-bezel', 1], ['al-bezel', 1], ['al-tide', 1], ['al-tide', 2], ['al-fleet', 2], ['al-saudade', 3],
  ['al-halogen', 1], ['al-violet', 3], ['al-fleet', 3], ['al-lens', 1], ['al-violet', 4], ['al-saudade', 1], ['al-grain', 1],
];

/** `Gateway.recentlyPlayed()`: the tracks played lately, newest first. */
export const RECENTLY_PLAYED: readonly Track[] = PLAYED.map(([album, n]) => BY_ID.get(`${album}-${n}`)!);

/** `Gateway.myPlaylists()`: the user's playlists, as cards (toPlaylistCard: Spotify's own say their description). */
export const MY_PLAYLISTS: readonly Card[] = [
  { kind: 'playlist', id: 'pl-coding', title: 'Coding at night', lines: ['Playlist by lenzi'], cover: cover(48) },
  { kind: 'playlist', id: 'pl-treno', title: 'Treno', lines: ['Playlist by lenzi'], cover: '' },
  { kind: 'playlist', id: 'pl-mix1', title: 'Daily Mix 1', lines: ['Lowk, The Blobs, Squircle and more'], cover: cover(49) },
  { kind: 'playlist', id: 'pl-rain', title: 'Songs for the rain that never stops', lines: ['Playlist by lenzi'], cover: '' },
  { kind: 'playlist', id: 'pl-weekly', title: 'Discover Weekly', lines: ['Your weekly mixtape of fresh music'], cover: cover(50) },
  { kind: 'playlist', id: 'pl-gym', title: 'Gym', lines: ['Playlist by lenzi'], cover: cover(54) },
  { kind: 'playlist', id: 'pl-sunday', title: 'Sunday coffee', lines: ['Playlist by lenzi'], cover: cover(55) },
  { kind: 'playlist', id: 'pl-city', title: 'City walks', lines: ['Playlist by lenzi'], cover: cover(58) },
];

/** `Gateway.followedArtists()`: as cards (toArtistCard), some without a photo. */
export const FOLLOWED_ARTISTS: readonly Card[] = [
  { kind: 'artist', id: 'ar-lowk', title: 'Lowk', lines: ['Artist'], cover: cover(64) },
  { kind: 'artist', id: 'ar-nadia', title: 'Nadia Vela', lines: ['Artist'], cover: '' },
  { kind: 'artist', id: 'ar-blobs', title: 'The Blobs', lines: ['Artist'], cover: cover(59) },
  { kind: 'artist', id: 'ar-mira', title: 'Mira Sol', lines: ['Artist'], cover: cover(61) },
  { kind: 'artist', id: 'ar-squircle', title: 'Squircle', lines: ['Artist'], cover: '' },
  { kind: 'artist', id: 'ar-grain', title: 'Grain', lines: ['Artist'], cover: cover(65) },
];

/** `Gateway.savedAlbums()`: as cards (toAlbumCard: the artist, then the kind and the year). */
export const SAVED_ALBUMS: readonly Card[] = ALBUMS.slice(0, 4).map((album) => albumCardOf(album));

function albumCardOf(album: AlbumSeed): Card {
  return { kind: 'album', id: album.id, title: album.name, lines: [album.artist, `${album.kind}, ${album.year}`], cover: album.cover };
}

// ---- what Spowk's Catalog makes of them (catalog.ts), and what Recently played A needs on top ----

/** An album's card from one of its tracks (Spowk's `albumCardOf`, catalog.ts: the home's "recently played"). */
export function recentAlbumCard(track: Track): Card {
  return { kind: 'album', id: track.albumId, title: track.album, lines: [track.by], cover: track.cover };
}

/** Recently played as Spowk's home has it: an album card a track, each album once, newest first (catalog.ts). */
export function recentCards(tracks: readonly Track[]): Card[] {
  const cards: Card[] = [];
  for (const track of tracks) if (!cards.some((card) => card.id === track.albumId)) cards.push(recentAlbumCard(track));
  return cards;
}

/** The album played most among the tracks (A's hero): how many times, and its tracks in their order. */
export function mostPlayed(tracks: readonly Track[]): { card: Card; plays: number; tracks: Track[] } | null {
  const plays = new Map<string, number>();
  for (const track of tracks) plays.set(track.albumId, (plays.get(track.albumId) ?? 0) + 1);
  const [albumId, count] = [...plays].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (!albumId) return null;
  const own = [...new Map(tracks.filter((track) => track.albumId === albumId).map((track) => [track.id, track])).values()];
  own.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  return { card: recentAlbumCard(own[0]!), plays: count!, tracks: own };
}

/** The artists played among the tracks, the most played first, with the followed one's card (its photo) when there is. */
export function playedArtists(tracks: readonly Track[], followed: readonly Card[]): { card: Card; plays: number }[] {
  const plays = new Map<string, { name: string; plays: number }>();
  for (const track of tracks) {
    track.artistIds.forEach((id, i) => {
      const name = track.by.split(', ')[i] ?? track.by;
      plays.set(id, { name, plays: (plays.get(id)?.plays ?? 0) + 1 });
    });
  }
  return [...plays]
    .sort((a, b) => b[1].plays - a[1].plays)
    .map(([id, { name, plays: count }]) => ({
      card: followed.find((card) => card.id === id) ?? { kind: 'artist', id, title: name, lines: ['Artist'], cover: '' },
      plays: count,
    }));
}

/** A card's one line for the media card, kind first, as lenzi wrote it ("Album, The Authors"). */
export function byLine(card: Card): string {
  if (card.kind === 'artist') return 'Artist';
  if (card.kind === 'album') {
    const kind = card.lines[1]?.split(',')[0] ?? 'Album';
    return `${kind}, ${card.lines[0] ?? ''}`;
  }
  const owner = card.lines[0]?.startsWith('Playlist by ') ? card.lines[0].slice('Playlist by '.length) : 'Spotify';
  return `Playlist, ${owner}`;
}
