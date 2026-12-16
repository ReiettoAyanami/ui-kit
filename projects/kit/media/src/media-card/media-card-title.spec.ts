import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LenziMarquee } from '@lenzi/ui-kit';

import { LenziMediaCard } from './media-card';

/** The card's title: one line, a LenziMarquee, sliding when the card says (lenzi, 2026-12-15). */
describe('LenziMediaCard title', () => {
  const open = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(LenziMediaCard);
    fixture.componentRef.setInput('title', 'Songs for the long drive home');
    fixture.componentRef.setInput('by', 'Playlist, Spowk');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const running = () => (fixture.debugElement.query(By.directive(LenziMarquee)).componentInstance as LenziMarquee).running();
    return { fixture, element, running };
  };

  it('is one marquee line, never cut with "…", on every edge and every low', () => {
    for (const edge of ['soft', 'dots', 'outline']) {
      for (const low of ['frost', 'slim', 'float']) {
        const title = open({ edge, low }).element.querySelector('.title')!;
        expect(title.localName).toBe('lenzi-marquee');
        expect(title.textContent?.trim()).toBe('Songs for the long drive home');
      }
    }
  });

  it('slides always by default; with "hover" only while pointed at or focused; with "playing" only while it plays', () => {
    expect(open().running()).toBe(true);

    const hover = open({ titleMotion: 'hover' });
    expect(hover.running()).toBe(false);
    hover.element.dispatchEvent(new Event('pointerenter'));
    hover.fixture.detectChanges();
    expect(hover.running()).toBe(true);
    hover.element.dispatchEvent(new Event('pointerleave'));
    hover.fixture.detectChanges();
    expect(hover.running()).toBe(false);
    hover.element.dispatchEvent(new FocusEvent('focusin'));
    hover.fixture.detectChanges();
    expect(hover.running()).toBe(true);

    const playing = open({ titleMotion: 'playing' });
    expect(playing.running()).toBe(false);
    playing.fixture.componentRef.setInput('playing', true);
    playing.fixture.detectChanges();
    expect(playing.running()).toBe(true);
  });
});
