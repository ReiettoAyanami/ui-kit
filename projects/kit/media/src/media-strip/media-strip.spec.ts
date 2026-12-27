import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LENZI_MEDIA_STRIP_GRID_FROM, LENZI_MEDIA_STRIP_ROOM, LenziMediaStrip, LenziStripArrows, lenziStripStep } from './media-strip';
import { LenziMediaStripItem } from './media-strip-item';

// lenzi, 2026-12-19, Spowk: "ancora bug sulle foto": a page of the strip wider than the strip (790 px in 623) had its
// right column never shown whole, the arrow (and the snapping, a page at a time) jumping over it
describe('lenziStripStep', () => {
  // a page of 790 px: columns at 0, 160, 320, 480, 640 (150 px each), then the next page at 802
  const page = (at: number) => [0, 160, 320, 480, 640].map((x) => ({ start: at + x, end: at + x + 150 }));
  const spans = [...page(0), ...page(802)];

  it('on: the first thing cut at the right edge comes to the left edge, not the next page', () => {
    expect(lenziStripStep(spans, 0, 623, 985, 1)).toBe(480);
    expect(lenziStripStep(spans, 480, 623, 985, 1)).toBe(962);
  });

  it('on, nothing more cut: the end; never past it', () => {
    expect(lenziStripStep(spans, 900, 623, 985, 1)).toBe(985);
    expect(lenziStripStep([{ start: 0, end: 300 }, { start: 310, end: 1400 }], 0, 623, 777, 1)).toBe(310);
  });

  it('back: the nearest thing cut or hidden at the left edge whole again, at a thing’s start', () => {
    expect(lenziStripStep(spans, 802, 623, 985, -1)).toBe(320);
    expect(lenziStripStep(spans, 320, 623, 985, -1)).toBe(0);
    expect(lenziStripStep(spans, 0, 623, 985, -1)).toBe(0);
  });

  it('every thing is whole at some stop, stepping on from the start', () => {
    let left = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 10; i++) {
      spans.forEach((span, n) => span.start >= left - 0.5 && span.end <= left + 623 + 0.5 && seen.add(n));
      const next = lenziStripStep(spans, left, 623, 985, 1);
      if (next === left) break;
      left = next;
    }
    expect(seen.size).toBe(spans.length);
  });
});

@Component({
  imports: [LenziMediaStrip, LenziMediaStripItem],
  template: `<lenzi-media-strip label="Playlists">
    <div class="page"><div lenziMediaStripItem>a</div><div lenziMediaStripItem>b</div></div>
    <div class="page"><div lenziMediaStripItem>c</div></div>
  </lenzi-media-strip>`,
})
class Host {}

@Component({
  imports: [LenziMediaStrip, LenziMediaStripItem],
  template: `<lenzi-media-strip label="Playlists" [arrows]="arrows"><div class="page"><div lenziMediaStripItem>a</div></div></lenzi-media-strip>`,
})
class PlacedHost {
  arrows: LenziStripArrows = 'over';
}

describe('LenziMediaStrip', () => {
  const open = () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const strip = element.querySelector<HTMLElement>('.strip')!;
    const at = (left: number) => {
      Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 1600 });
      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 600 });
      Object.defineProperty(strip, 'scrollLeft', { configurable: true, value: left });
      strip.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
      return Array.from(element.querySelectorAll('.arrow')).map((arrow) => arrow.textContent?.trim());
    };
    return { element, strip, at };
  };

  it('its things in one row that scrolls, named for a screen reader; each a stop', () => {
    const { element, strip } = open();
    expect(strip.getAttribute('aria-label')).toBe('Playlists, scroll sideways');
    expect(strip.querySelectorAll('.page').length).toBe(2);
    for (const item of Array.from(element.querySelectorAll<HTMLElement>('[lenziMediaStripItem]'))) expect(item.style.scrollSnapAlign).toBe('start');
  });

  // lenzi, 2026-12-22: "le card si tagliano a fine animazione perché escono dal border"; the cut itself is layout,
  // checked in a browser (tools/spowk-cards)
  it('room round its things, for a lifted card and its shadow; its arrows still step from its own edge', () => {
    const { strip, at } = open();
    expect(strip.style.getPropertyValue('--strip-room')).toBe(`${LENZI_MEDIA_STRIP_ROOM}px`);
    expect(strip.style.paddingInlineEnd).toBe(`${16 + LENZI_MEDIA_STRIP_ROOM}px`);
    at(0);
    // things of 292 px, one every 300: the second is whole only up to the strip's edge (600 less the room both sides)
    const room = LENZI_MEDIA_STRIP_ROOM;
    strip.querySelectorAll<HTMLElement>('[lenziMediaStripItem]').forEach((item, i) => {
      item.getBoundingClientRect = () => ({ left: room + i * 300, right: room + i * 300 + 292 }) as DOMRect;
    });
    const to: number[] = [];
    strip.scrollTo = ((options: ScrollToOptions) => to.push(options.left!)) as typeof strip.scrollTo;
    strip.parentElement!.querySelector<HTMLElement>('.arrow.on')!.click();
    expect(to).toEqual([300]);
  });

  it('no arrow while it all shows; ">" while short of its end, "<" once moved on, no ">" at the end', () => {
    const { element, at } = open();
    expect(element.querySelector('.arrow')).toBeNull();
    expect(at(0)).toEqual(['chevron_right']);
    expect(at(400)).toEqual(['chevron_left', 'chevron_right']);
    expect(at(1000)).toEqual(['chevron_left']);
  });

  it('its arrows in the interface’s colours: the playing album’s palette, the theme’s cyan without one', () => {
    const { at } = open();
    at(400);
    // jsdom does not resolve var(); the rule is checked as written, the colour itself in a browser (tools/spowk-cards)
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText)
      .find((text) => text.includes('.arrow') && text.includes('background-color'));
    expect(css).toContain('var(--lenzi-album-primary, var(--mat-sys-tertiary))');
    expect(css).toContain('var(--lenzi-album-on-primary, var(--mat-sys-on-tertiary))');
  });
});

// 2026-12-19: over the row the arrows sometimes covered a cut card by its Play; proposals on the catalog's Spowk arrows page
describe('LenziMediaStrip, where its arrows are', () => {
  const open = (arrows: LenziStripArrows) => {
    const fixture = TestBed.createComponent(PlacedHost);
    fixture.componentInstance.arrows = arrows;
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const strip = element.querySelector<HTMLElement>('.strip')!;
    const at = (left: number) => {
      Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 1600 });
      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 600 });
      Object.defineProperty(strip, 'scrollLeft', { configurable: true, value: left });
      strip.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
    };
    return { element, host: element.querySelector('lenzi-media-strip')!, at };
  };
  const rules = () =>
    Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText)
      .join('\n');

  it('over the row until chosen, says where on itself', () => {
    expect(open('over').host.getAttribute('data-arrows')).toBe('over');
  });

  it('title: both side by side above the row, the one with nothing past it off; none while it all shows', () => {
    const { element, at } = open('title');
    expect(element.querySelector('.pair')).toBeNull();
    at(0);
    const buttons = Array.from(element.querySelectorAll<HTMLButtonElement>('.pair .arrow'));
    expect(buttons.map((button) => [button.textContent?.trim(), button.disabled])).toEqual([
      ['chevron_left', true],
      ['chevron_right', false],
    ]);
    at(1000);
    expect(Array.from(element.querySelectorAll<HTMLButtonElement>('.pair .arrow')).map((button) => button.disabled)).toEqual([false, true]);
    expect(rules()).toMatch(/\.pair[^{]*\{[^}]*top: calc\(-1 \* var\(--lenzi-media-strip-head, 44px\)\)/);
  });

  it('edge: half outside the row; hover: shown only while pointed at, never on a touch screen', () => {
    const edge = open('edge');
    edge.at(400);
    expect(edge.host.getAttribute('data-arrows')).toBe('edge');
    expect(edge.element.querySelectorAll('.arrow').length).toBe(2);
    expect(rules()).toMatch(/data-arrows="?edge"?\][^{]*\.arrow\.on[^{]*\{[^}]*right: -18px/);
    const hover = open('hover');
    hover.at(400);
    expect(hover.element.querySelectorAll('.arrow').length).toBe(2);
    expect(rules()).toMatch(/data-arrows="?hover"?\][^{]*\.arrow[^{]*\{[^}]*opacity: 0/);
    expect(rules()).toContain('(hover: hover)');
  });
});

// lenzi, 2026-12-19: "non é che se l'interfaccia deve girare anche su mobile poi su web dev'essere una striscia
// orizzontale": from gridFrom (the window's width) no strip but a grid going down
@Component({
  imports: [LenziMediaStrip, LenziMediaStripItem],
  template: `<lenzi-media-strip #strip label="Playlists" [gridFrom]="from">
    @if (strip.gridded()) { <div class="card" lenziMediaStripItem>grid</div> } @else { <div class="page" lenziMediaStripItem>strip</div> }
  </lenzi-media-strip>`,
})
class GridHost {
  from = 0;
}

describe('LenziMediaStrip gridFrom', () => {
  let wide = false;
  const listeners: (() => void)[] = [];
  beforeEach(() => {
    wide = false;
    listeners.length = 0;
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        const at = Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity);
        return wide ? at <= 1280 : at <= 390;
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.push(listener),
      removeEventListener: () => undefined,
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  const open = (from: number) => {
    const fixture = TestBed.createComponent(GridHost);
    fixture.componentInstance.from = from;
    fixture.detectChanges();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, element, host: element.querySelector('lenzi-media-strip')!, strip: element.querySelector<HTMLElement>('.strip')! };
  };

  it('a computer’s window from 1024 px, a phone’s and an upright tablet’s below', () => {
    expect(LENZI_MEDIA_STRIP_GRID_FROM).toBe(1024);
  });

  it('0, or a window narrower: a strip, as before', () => {
    for (const from of [0, LENZI_MEDIA_STRIP_GRID_FROM]) {
      const { host, strip, element } = open(from);
      expect(host.hasAttribute('data-grid')).toBe(false);
      expect(strip.getAttribute('aria-label')).toBe('Playlists, scroll sideways');
      expect(strip.getAttribute('tabindex')).toBe('0');
      expect(element.textContent).toContain('strip');
    }
  });

  it('as wide as gridFrom or wider: a grid going down, no scroll, no arrows; what holds it gives other children', () => {
    const { fixture, host, strip, element } = open(LENZI_MEDIA_STRIP_GRID_FROM);
    wide = true;
    listeners.forEach((listener) => listener());
    fixture.detectChanges();
    expect(host.hasAttribute('data-grid')).toBe(true);
    expect(strip.getAttribute('aria-label')).toBe('Playlists');
    expect(strip.hasAttribute('tabindex')).toBe(false);
    expect(strip.style.paddingInlineEnd).toBe('');
    expect(strip.style.getPropertyValue('--strip-room')).toBe('');
    expect(element.textContent).toContain('grid');
    Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 1600 });
    Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 600 });
    strip.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(element.querySelectorAll('.arrow').length).toBe(0);
    const rules = Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules)).map((rule) => rule.cssText).join('\n');
    expect(rules).toMatch(/data-grid\][^{]*\.strip[^{]*\{[^}]*grid-template-columns: var\(--lenzi-media-strip-columns/);
  });
});
