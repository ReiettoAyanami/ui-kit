import { identityColor } from '@lenzi/ui-kit';

/**
 * Covers for the media demos, drawn here (no picture to fetch): a square of two colours of the kit's identity band, a
 * soft round light in it, different for each name.
 */
export function demoCover(name: string): string {
  let seed = 0;
  for (const char of name) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const a = identityColor(seed % 997);
  const b = identityColor((seed >> 5) % 991);
  const x = 20 + (seed % 60);
  const y = 20 + ((seed >> 3) % 60);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="#121016"/></linearGradient><radialGradient id="l" cx="${x}%" cy="${y}%" r="45%"><stop offset="0" stop-color="${b}" stop-opacity="0.9"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#g)"/><rect width="100" height="100" fill="url(#l)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
