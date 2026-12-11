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

/** A line of a song's words, synced: the second it starts and what is sung. */
export interface LenziLyricLine {
  at: number;
  text: string;
}

/** The line sung at a second (the last that started), and its place; before the first, none. */
export function lenziLyricAt(lines: readonly LenziLyricLine[], seconds: number): { index: number; text: string } | null {
  let index = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i]!.at <= seconds) index = i;
  return index < 0 ? null : { index, text: lines[index]!.text };
}

/**
 * A cover's colour as a surface under white words (lenzi, 2026-12-11, the lyrics' line: "fagli prendere il colore
 * dell'album"): of its pixels (RGBA, as a canvas gives them), the colourful ones count most, near-greys little; the
 * colour then deepened so white reads on it (a saturated mid-dark, as Spotify's lyrics are). `rgb(r g b)`; no pixels
 * of colour at all, null.
 */
export function lenziCoverColorOf(pixels: ArrayLike<number>): string | null {
  let r = 0;
  let g = 0;
  let b = 0;
  let weight = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const [pr, pg, pb] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    const most = Math.max(pr, pg, pb);
    const least = Math.min(pr, pg, pb);
    const chroma = (most - least) / 255;
    // the colourful count most; near-black and near-white hardly
    const w = 0.02 + chroma * chroma * (most > 24 && least < 240 ? 1 : 0.1);
    r += pr * w;
    g += pg * w;
    b += pb * w;
    weight += w;
  }
  if (weight === 0) return null;
  const [h, s, l] = toHsl(r / weight, g / weight, b / weight);
  const [dr, dg, db] = fromHsl(h, s < 0.08 ? s : Math.min(0.75, Math.max(0.4, s)), Math.min(0.36, Math.max(0.24, l)));
  return `rgb(${Math.round(dr)} ${Math.round(dg)} ${Math.round(db)})`;
}

/** A cover's colour (lenziCoverColorOf) from its address; null when it cannot be read (no CORS, not loaded). */
export function lenziCoverColor(url: string, document: Document): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new (document.defaultView?.Image ?? Image)();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 24;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return resolve(null);
        context.drawImage(image, 0, 0, 24, 24);
        resolve(lenziCoverColorOf(context.getImageData(0, 0, 24, 24).data));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  [r, g, b] = [r / 255, g / 255, b / 255];
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  const l = (most + least) / 2;
  if (most === least) return [0, 0, l];
  const d = most - least;
  const s = l > 0.5 ? d / (2 - most - least) : d / (most + least);
  const h = most === r ? (g - b) / d + (g < b ? 6 : 0) : most === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): [number, number, number] {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    t = (t + 1) % 1;
    const v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    return v * 255;
  };
  return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)];
}
