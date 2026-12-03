// MOCKUP (branch cpu-glass-mockup, throwaway): photos of the page's HTML, for the processor's glass to bend (lenzi,
// 2026-12-03: "Voglio la fedeltá all'originale"). The browser gives a script no pixels of the page, so the page is copied
// into an SVG picture (`foreignObject`), each element with the computed style it has now written on it (only what the
// copy would not get by itself: what it does not inherit from its parent, what is not the browser's default for its
// tag) and the fonts it uses inside as data; the browser draws the picture with its own engine. A plain module (no
// schematic makes one).
//
// The glass sees the page in layers: what no glass holds (layer 0), what the glasses of the page hold (layer 1), what the
// glasses inside them hold (layer 2)... Each layer is its own photo, so a glass is composed as the page is: under it the
// backgrounds, layer 0, its outer glass, layer 1, ... up to its own. Fixed and sticky things (`floating`) are their own
// photos too, as they are on the screen now (they do not scroll); the rest is a band of the page round where it is
// scrolled, moved with the scroll.

export interface PhotoHost {
  /** Glasses round it (0: none). */
  level: number;
  /** It (or what holds it) is fixed or sticky: what it holds is a floating photo. */
  floating: boolean;
}

/** One photo: a layer of the page, its pixels and where they lie (CSS px of the document, or of the screen). */
export interface PagePhoto {
  layer: number;
  floating: boolean;
  /** Its pixels, kept by the processor (cropped at every frame: never read back from the GPU). */
  canvas: OffscreenCanvas;
  /** Floating: of the screen; else of the document. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PagePhotos {
  photos: PagePhoto[];
  /** ms: copying the page and its styles; the browser drawing the pictures. */
  copy: number;
  draw: number;
  /** The pictures' markup, bytes; elements copied. */
  bytes: number;
  elements: number;
  /** The band of the document photographed (CSS px). */
  top: number;
  bottom: number;
}

export interface PhotoRequest {
  /** The glasses of the page (their elements). */
  hosts: ReadonlyMap<Element, PhotoHost>;
  /** The layers to photograph. */
  layers: readonly { layer: number; floating: boolean }[];
  /** Pixels of the photo a CSS px. */
  density: number;
  /** The band of the document to photograph (CSS px). */
  top: number;
  bottom: number;
}

/** Properties a child takes from its parent (the rest it takes from the browser's defaults for its tag). */
const INHERITED = new Set(
  (
    'color caret-color accent-color color-scheme cursor direction visibility writing-mode text-orientation letter-spacing ' +
    'word-spacing line-height line-break text-align text-align-last text-indent text-justify text-transform text-shadow ' +
    'text-rendering text-size-adjust text-underline-position text-underline-offset text-decoration-skip-ink ' +
    'text-emphasis-color text-emphasis-position text-emphasis-style text-wrap text-wrap-style white-space ' +
    'white-space-collapse word-break overflow-wrap word-wrap hyphens hyphenate-character tab-size quotes list-style ' +
    'list-style-image list-style-position list-style-type border-collapse border-spacing caption-side empty-cells ' +
    'orphans widows pointer-events paint-order image-rendering image-orientation fill fill-opacity fill-rule stroke ' +
    'stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width ' +
    'clip-rule color-interpolation color-interpolation-filters color-rendering shape-rendering marker marker-start ' +
    'marker-mid marker-end dominant-baseline ruby-position speak user-select forced-color-adjust print-color-adjust ' +
    'math-depth math-style math-shift -webkit-text-fill-color -webkit-text-stroke -webkit-text-stroke-color ' +
    '-webkit-text-stroke-width -webkit-font-smoothing -webkit-locale -webkit-text-security -webkit-line-break ' +
    '-webkit-print-color-adjust -webkit-rtl-ordering -webkit-user-modify -webkit-tap-highlight-color ' +
    '-webkit-text-emphasis-color -webkit-text-emphasis-position -webkit-text-emphasis-style -webkit-border-horizontal-spacing ' +
    '-webkit-border-vertical-spacing -webkit-hyphenate-character -webkit-text-combine -webkit-text-orientation ' +
    '-webkit-writing-mode -webkit-ruby-position -webkit-highlight'
  ).split(' '),
);

/** Elements never copied (their copy would apply styles of its own, or load something). */
const DROPPED = new Set(['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'META']);

const FONTS = new Map<string, Promise<string>>();
const IMAGES = new Map<string, string | null>();
let defaults: { document: Document; styles: Map<string, Map<string, string>> } | null = null;

/** The photos asked for, of the page now. */
export async function photographPage(document: Document, request: PhotoRequest): Promise<PagePhotos> {
  const started = performance.now();
  const view = document.defaultView!;
  const body = document.body;
  const width = Math.max(document.documentElement.scrollWidth, view.innerWidth);
  const height = Math.max(document.documentElement.scrollHeight, view.innerHeight);
  const used = new Set<string>();
  const clone = body.cloneNode(true) as HTMLElement;
  const floating: { copy: HTMLElement; box: DOMRect }[] = [];
  const dropped: Element[] = [];
  const walk = new Walk(view, request.hosts, used, floating, dropped);
  const elements = walk.element(body, clone, null, { layer: 0, floating: false, ignored: false });
  for (const element of dropped) element.remove();

  // the body as a block at the document's origin, its own background left to the page's colour (under every layer)
  const root = document.createElement('div');
  root.setAttribute('style', `${clone.getAttribute('style') ?? ''}background:none;position:relative;display:flow-root;width:${width}px;min-height:${height}px;margin:0;overflow:hidden;`);
  for (const attribute of ['data-l', 'data-f']) root.removeAttribute(attribute);
  root.append(...Array.from(clone.childNodes));
  // the fixed and sticky things as they are on the screen now: a copy of each where it is, the one in its place hidden
  for (const { copy: element, box } of floating) {
    const twin = element.cloneNode(true) as HTMLElement;
    for (const [name, value] of [
      ['position', 'absolute'],
      ['inset', 'auto'],
      ['left', `${box.left + view.scrollX}px`],
      ['top', `${box.top + view.scrollY}px`],
      ['width', `${box.width}px`],
      ['height', `${box.height}px`],
      ['margin', '0'],
      ['transform', 'none'],
      ['translate', 'none'],
      ['scale', 'none'],
      ['rotate', 'none'],
    ] as const) {
      twin.style.setProperty(name, value, 'important');
    }
    root.append(twin);
    for (const marked of [element, ...Array.from(element.querySelectorAll('[data-l]'))]) marked.removeAttribute('data-l');
  }

  const markup = encodeURIComponent(new XMLSerializer().serializeToString(root));
  // the page's thread only (not the waits between: the fonts, the pictures, decoded elsewhere)
  const copy = performance.now() - started;
  const fonts = await fontFaces(document, used);
  const faces = encodeURIComponent(`<style>${fonts}</style>`);
  const copied = performance.now();

  const photos: PagePhoto[] = [];
  let bytes = 0;
  for (const { layer, floating: isFloating } of request.layers) {
    const x = isFloating ? view.scrollX : 0;
    const y = isFloating ? view.scrollY : request.top;
    const w = isFloating ? view.innerWidth : width;
    const h = isFloating ? view.innerHeight : Math.max(1, request.bottom - request.top);
    const pw = Math.max(1, Math.round(w * request.density));
    const ph = Math.max(1, Math.round(h * request.density));
    // this layer alone: every element hidden but its own (and never the ones hidden already, or the debug's)
    const only = `*{visibility:hidden!important}[data-l="${layer}"][data-f="${isFloating ? 1 : 0}"]:not([data-h]):not([data-i]){visibility:visible!important}`;
    const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}" viewBox="${x} ${y} ${w} ${h}"><style>${only}</style>`;
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(head)}${faces}${encodeURIComponent(`<foreignObject x="0" y="0" width="${width}" height="${height}">`)}${markup}${encodeURIComponent('</foreignObject></svg>')}`;
    bytes += url.length;
    // Chrome 158 (measured 2026-12-03): a picture from a data URL leaves a canvas clean; its own ImageBitmap does not
    // (it could not go to a worker): drawn into a canvas first, one the processor keeps.
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = new OffscreenCanvas(pw, ph);
    canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, pw, ph);
    photos.push({ layer, floating: isFloating, canvas, x: isFloating ? 0 : x, y: isFloating ? 0 : y, width: w, height: h });
  }
  return { photos, copy, draw: performance.now() - copied, bytes, elements, top: request.top, bottom: request.bottom };
}

interface Context {
  /** The layer it is in; it, or what holds it, is fixed or sticky; it is the debug's. */
  layer: number;
  floating: boolean;
  ignored: boolean;
}

/** The copy's elements given their originals' style and their layer, one by one. */
class Walk {
  private readonly names: string[] = [];

  constructor(
    private readonly view: Window,
    private readonly hosts: ReadonlyMap<Element, PhotoHost>,
    private readonly used: Set<string>,
    private readonly floating: { copy: HTMLElement; box: DOMRect }[],
    private readonly dropped: Element[],
  ) {}

  /** It and all it holds; how many elements. */
  element(original: Element, copy: Element, parent: CSSStyleDeclaration | null, context: Context): number {
    if (DROPPED.has(original.tagName) || original.classList.contains('lenzi-cpu-glass-canvas')) {
      this.dropped.push(copy);
      return 0;
    }
    const style = this.view.getComputedStyle(original);
    if (!this.names.length) for (let i = 0; i < style.length; i++) if (!style[i]!.startsWith('--')) this.names.push(style[i]!);
    const position = style.position;
    const floats = position === 'fixed' || position === 'sticky';
    const floatingRoot = floats && !context.floating;
    const ignored = context.ignored || original.hasAttribute('data-cpu-glass-ignore');
    const host = this.hosts.get(original);
    // a glass's own box is not in the photo (its glass is drawn by its canvas): it is in the layer of what it holds
    const own: Context = { layer: host ? host.level + 1 : context.layer, floating: context.floating || floats, ignored };

    // what the copy would not get by itself: what it does not inherit, what is not its tag's default
    const fallback = defaultStyle(original.ownerDocument, original.tagName);
    let text = '';
    for (const name of this.names) {
      const value = style.getPropertyValue(name);
      if (INHERITED.has(name)) {
        if (parent && !floatingRoot && parent.getPropertyValue(name) === value) continue;
      } else if (fallback.get(name) === value) continue;
      text += `${name}:${value};`;
    }
    if (host) text += 'background:none;';
    copy.setAttribute('style', text);
    copy.setAttribute('data-l', String(own.layer));
    copy.setAttribute('data-f', own.floating ? '1' : '0');
    if (style.visibility !== 'visible') copy.setAttribute('data-h', '');
    if (ignored) copy.setAttribute('data-i', '');
    this.used.add(`${style.fontFamily.split(',')[0]!.trim().replace(/["']/g, '').toLowerCase()}|${style.fontStyle}`);
    if (floatingRoot) this.floating.push({ copy: copy as HTMLElement, box: original.getBoundingClientRect() });

    if (style.display === 'none') {
      copy.replaceChildren();
      return 1;
    }
    if (original instanceof HTMLImageElement) {
      const data = imageData(original);
      if (data) copy.setAttribute('src', data);
      else copy.removeAttribute('src');
      copy.removeAttribute('srcset');
    } else if (original instanceof HTMLInputElement) {
      copy.setAttribute('value', original.value);
      if (original.checked) copy.setAttribute('checked', '');
    } else if (original instanceof HTMLTextAreaElement) {
      copy.textContent = original.value;
    }

    let count = 1;
    const children = original.children;
    const copies = copy.children;
    for (let i = 0; i < children.length && i < copies.length; i++) count += this.element(children[i]!, copies[i]!, style, own);
    return count;
  }
}

/** The browser's own style for a tag (in an empty page of its own, made once). */
function defaultStyle(document: Document, tag: string): Map<string, string> {
  if (!defaults) {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('data-cpu-glass-ignore', '');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;pointer-events:none';
    document.body.appendChild(frame);
    defaults = { document: frame.contentDocument!, styles: new Map() };
  }
  const known = defaults.styles.get(tag);
  if (known) return known;
  const element = defaults.document.createElement(tag);
  defaults.document.body.appendChild(element);
  const style = defaults.document.defaultView!.getComputedStyle(element);
  const values = new Map<string, string>();
  for (let i = 0; i < style.length; i++) values.set(style[i]!, style.getPropertyValue(style[i]!));
  element.remove();
  defaults.styles.set(tag, values);
  return values;
}

/** An image of the page as data (it would not load inside the picture); null when it may not be read. */
function imageData(image: HTMLImageElement): string | null {
  const source = image.currentSrc || image.src;
  if (!source || !image.complete || !image.naturalWidth) return null;
  if (source.startsWith('data:')) return source;
  if (IMAGES.has(source)) return IMAGES.get(source)!;
  let data: string | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    data = canvas.toDataURL('image/png');
  } catch {
    data = null;
  }
  IMAGES.set(source, data);
  return data;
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
    const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim();
    const fontStyle = rule.style.getPropertyValue('font-style') || 'normal';
    const range = rule.style.getPropertyValue('unicode-range');
    if (!used.has(`${family.toLowerCase()}|${fontStyle}`)) continue;
    if (range && !/U\+0+-0*FF\b/i.test(range)) continue;
    const found = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(rule.style.getPropertyValue('src'));
    if (!found) continue;
    const href = new URL(found[1]!, rule.parentStyleSheet?.href ?? document.baseURI).href;
    if (!FONTS.has(href)) FONTS.set(href, dataUrl(href).catch(() => ''));
    const data = await FONTS.get(href)!;
    if (!data) continue;
    const weight = rule.style.getPropertyValue('font-weight') || '400';
    faces.push(`@font-face{font-family:'${family}';font-style:${fontStyle};font-weight:${weight};src:url(${data});}`);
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
