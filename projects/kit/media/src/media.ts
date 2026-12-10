/** What plays, as the media pieces show it: its title, who made it (already one line: "Artist, Other"), its cover. */
export interface LenziMediaItem {
  title: string;
  /** Who made it, one line, as the app writes it. */
  by: string;
  /** Its cover's address (a picture, square); none: a plain square of the page's colour. */
  cover?: string | null;
}

/** A track of a list: a media item with its id, its album and its length, in seconds. */
export interface LenziTrack extends LenziMediaItem {
  id: string;
  album?: string | null;
  duration: number;
}

/** How a list goes on after its last item: not at all, again from the first, the same item again. */
export type LenziRepeat = 'off' | 'all' | 'one';

/** A length of time as a player shows it: m:ss, or h:mm:ss from an hour; never negative. */
export function lenziPlayTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
