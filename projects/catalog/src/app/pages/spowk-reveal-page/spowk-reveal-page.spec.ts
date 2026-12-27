import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LENZI_PALETTE_READER, LenziPalette } from '@lenzi/ui-kit/media';

import { SpowkHomeFullPage } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkRevealPage } from './spowk-reveal-page';
import { REVEALS, SPOWK_BEST_REVEAL } from './spowk-reveals';

const PALETTE: LenziPalette = { source: '#aa5500', primary: '#ffb380', onPrimary: '#301000', container: '#703000', onContainer: '#ffe0d0', tint: '#402010', contrast: 9, corrected: [], hue: 30 };

/** A view transition as the browser's, on jsdom's document: the change at once, the circle's keyframes kept. */
function transitions() {
  const view = document as unknown as Record<string, unknown>;
  const clips: string[] = [];
  const animate = document.documentElement.animate;
  view['startViewTransition'] = (update: () => void) => {
    update();
    return { ready: Promise.resolve(), finished: Promise.resolve() };
  };
  document.documentElement.animate = ((keyframes: Record<string, string[]>) => {
    if (keyframes['clipPath']) clips.push(keyframes['clipPath'][0]!);
    return { currentTime: 0, playState: 'finished' } as unknown as Animation;
  }) as typeof animate;
  return {
    clips,
    restore: () => {
      delete view['startViewTransition'];
      document.documentElement.animate = animate;
    },
  };
}

/** A box at a place on the screen. */
function placed(element: Element, left: number, top: number, width: number, height: number): void {
  element.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });
}

/** Play pressed as a pointer does: down on the button (off its middle), then its click. */
function press(button: HTMLElement): void {
  button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 1, clientY: 1 }));
  button.click();
}

describe('SpowkRevealPage', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: LENZI_PALETTE_READER, useValue: () => Promise.resolve(PALETTE) }],
    }),
  );

  it('Now and three stains, each with its "Choose this", its notes and a stage of four cards', () => {
    const fixture = TestBed.createComponent(SpowkRevealPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(REVEALS.map((reveal) => reveal.key)).toEqual(['circle', 'oil', 'drops', 'seep']);
    expect(SPOWK_BEST_REVEAL).toBe('oil');
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(REVEALS.map((reveal) => reveal.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(REVEALS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(REVEALS.length);
    for (const proposal of proposals) expect(proposal.querySelectorAll('.stage lenzi-media-card').length).toBe(4);
  });

  it('Play on a stage colours that stage only, from the middle of that Play', async () => {
    const { clips, restore } = transitions();
    try {
      const fixture = TestBed.createComponent(SpowkRevealPage);
      fixture.detectChanges();
      const stages = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.stage'));
      placed(stages[0]!, 100, 50, 800, 400);
      const play = stages[0]!.querySelectorAll<HTMLElement>('lenzi-media-card .play')[2]!;
      placed(play, 600, 380, 40, 40);
      press(play);
      await fixture.whenStable();
      fixture.detectChanges();
      // the circle of Now: its middle is the Play's, (620, 400), in the stage (100, 50)
      expect(clips).toEqual(['circle(0px at 520px 350px)']);
      expect(stages[0]!.style.getPropertyValue('--mat-sys-primary')).toBe(PALETTE.primary);
      expect(stages[1]!.style.getPropertyValue('--mat-sys-primary')).toBe('');
    } finally {
      restore();
    }
  });
});

describe('Spowk home: the colours from the Play', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LENZI_PALETTE_READER, useValue: () => Promise.resolve(PALETTE) },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { only: true } } } },
      ],
    }),
  );

  it('the oil stain until lenzi chooses, a picker beside "Title motion" with its "Choose this"', () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const picker = Array.from(element.querySelectorAll('lenzi-glass-segmented')).find((segmented) => segmented.getAttribute('label') === 'Colour from Play');
    expect(picker).toBeTruthy();
    expect(picker!.parentElement!.querySelector('app-choose-button')).toBeTruthy();
    expect((fixture.componentInstance as unknown as { reveal(): string }).reveal()).toBe('oil');
  });

  it('starts from the middle of the Play pressed, not from where the pointer was on it', async () => {
    const { clips, restore } = transitions();
    try {
      const fixture = TestBed.createComponent(SpowkHomeFullPage);
      (fixture.componentInstance as unknown as { pickedReveal: { set(shape: string): void } }).pickedReveal.set('circle');
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      const window = element.querySelector<HTMLElement>('.window')!;
      placed(window, 0, 0, 1200, 900);
      const play = element.querySelector<HTMLElement>('.lower lenzi-media-card .play')!;
      placed(play, 300, 500, 36, 36);
      press(play);
      await fixture.whenStable();
      await new Promise((done) => setTimeout(done, 0));
      fixture.detectChanges();
      expect(clips).toEqual(['circle(0px at 318px 518px)']);
    } finally {
      restore();
    }
  });
});
