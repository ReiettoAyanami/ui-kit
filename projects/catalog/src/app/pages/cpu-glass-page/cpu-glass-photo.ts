// MOCKUP (branch cpu-glass-mockup, throwaway): a photo of a piece of the page, for the processor's glass to bend. The
// browser gives a script no pixels of the page, so the page is copied into an SVG picture (`foreignObject`), each
// element with its computed style written on it and the fonts it uses inside the picture as data, and the browser draws
// that picture: its own engine, not a re-implementation of CSS. A plain module (no schematic makes one).

export interface PagePhoto {
  bitmap: ImageBitmap;
  /** ms: copying the page and its styles into the picture. */
  copy: number;
  /** ms: the browser drawing the picture. */
  draw: number;
  /** Size of the picture's markup, bytes. */
  bytes: number;
}

const FONTS = new Map<string, Promise<string>>();

/** A photo of `element` (the whole of it, scrolled or not), `density` px of the picture for each px of the page. */
export async function photograph(element: HTMLElement, density: number): Promise<PagePhoto> {
  const started = performance.now();
  const view = element.ownerDocument.defaultView!;
  const box = element.getBoundingClientRect();
  const width = Math.ceil(box.width);
  const height = Math.ceil(element.scrollHeight);
  const used = new Set<string>();
  const copy = element.cloneNode(true) as HTMLElement;
  inlineStyles(element, copy, view, used);
  copy.style.margin = '0';
  copy.style.position = 'static';
  copy.style.transform = 'none';
  copy.style.translate = 'none';
  copy.style.width = `${width}px`;
  const fonts = await fontFaces(element.ownerDocument, used);
  const markup = new XMLSerializer().serializeToString(copy);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width * density)}" height="${Math.round(height * density)}" viewBox="0 0 ${width} ${height}">` +
    `<style>${fonts}</style><foreignObject x="0" y="0" width="${width}" height="${height}">${markup}</foreignObject></svg>`;
  const copied = performance.now();
  // Chrome 158 (measured 2026-12-03): a foreignObject picture from a blob URL taints a canvas; from a data URL it does
  // not, but an ImageBitmap made from that image is still not origin-clean (it cannot go to a worker). Drawn into a
  // canvas first, the canvas's bitmap is clean.
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = new OffscreenCanvas(Math.round(width * density), Math.round(height * density));
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const bitmap = canvas.transferToImageBitmap();
  return { bitmap, copy: copied - started, draw: performance.now() - copied, bytes: svg.length };
}

/** Every element of the copy takes its original's computed style (custom properties aside: already resolved). */
function inlineStyles(original: Element, copy: Element, view: Window, used: Set<string>): void {
  const style = view.getComputedStyle(original);
  let text = '';
  for (let i = 0; i < style.length; i++) {
    const name = style[i]!;
    if (name.startsWith('--')) continue;
    text += `${name}:${style.getPropertyValue(name)};`;
  }
  copy.setAttribute('style', text);
  used.add(`${style.fontFamily.split(',')[0]!.trim().replace(/["']/g, '').toLowerCase()}|${style.fontWeight}|${style.fontStyle}`);
  for (let k = 0; k < original.children.length; k++) inlineStyles(original.children[k]!, copy.children[k]!, view, used);
}

/** The @font-face rules of the faces used (their latin part), each file inside as a data URL. */
async function fontFaces(document: Document, used: Set<string>): Promise<string> {
  const rules: CSSFontFaceRule[] = [];
  const walk = (list: CSSRuleList) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSFontFaceRule) rules.push(rule);
      else if (rule instanceof CSSImportRule && rule.styleSheet) walk(safeRules(rule.styleSheet));
      else if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) walk(safeRules(sheet));
  const faces: string[] = [];
  for (const rule of rules) {
    const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim().toLowerCase();
    const weight = rule.style.getPropertyValue('font-weight') || '400';
    const fontStyle = rule.style.getPropertyValue('font-style') || 'normal';
    const range = rule.style.getPropertyValue('unicode-range');
    if (!used.has(`${family}|${weight}|${fontStyle}`)) continue;
    if (range && !/U\+0+-0*FF\b/i.test(range)) continue;
    const src = rule.style.getPropertyValue('src');
    const found = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(src);
    if (!found) continue;
    const href = new URL(found[1]!, rule.parentStyleSheet?.href ?? document.baseURI).href;
    if (!FONTS.has(href)) FONTS.set(href, dataUrl(href));
    const data = await FONTS.get(href)!;
    faces.push(`@font-face{font-family:'${rule.style.getPropertyValue('font-family').replace(/["']/g, '')}';font-style:${fontStyle};font-weight:${weight};src:url(${data});}`);
  }
  return faces.join('');
}

function safeRules(sheet: CSSStyleSheet): CSSRuleList {
  try {
    return sheet.cssRules;
  } catch {
    return [] as unknown as CSSRuleList;
  }
}

async function dataUrl(href: string): Promise<string> {
  const blob = await (await fetch(href)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
