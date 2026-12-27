import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HomePart, MISSING, RECENT, RECENT_ARTISTS, SpowkHomePage, initialsOf } from './spowk-home-page';

describe('SpowkHomePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  const open = (part: HomePart) => {
    const fixture = TestBed.createComponent(SpowkHomePage);
    fixture.componentRef.setInput('part', part);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('keeps the original three proposals and only adds the library comparison to Recently played', () => {
    for (const [part, first] of [['recent', 'A · Most played, two lists beside'], ['covers', 'A · Monogram'], ['cards', 'A · Caption']] as const) {
      const element = open(part);
      const proposals = element.querySelectorAll('.proposal');
      expect(proposals.length).toBe(3);
      expect(proposals[0]!.querySelector('.name')?.textContent).toBe(first);
      expect(element.querySelectorAll('.proposal app-choose-button')).toHaveLength(3);
      expect(element.querySelectorAll('.proposal app-mockup-comment')).toHaveLength(3);
      expect(element.querySelectorAll('.resume-option')).toHaveLength(part === 'recent' ? 3 : 0);
    }
  });

  it('Recently played: the most played two rows tall, the artists and the rest beside; a table; a card each', () => {
    const [featured, table, resume] = Array.from(open('recent').querySelectorAll('.proposal'));
    expect(featured!.querySelector('.hero-title')?.textContent).toBe('Coding at night');
    expect(featured!.querySelectorAll('.artist').length).toBe(RECENT_ARTISTS.length);
    expect(featured!.querySelectorAll('.row').length).toBe(6);
    expect(table!.querySelectorAll('tbody tr').length).toBe(RECENT.length);
    expect(table!.querySelectorAll('tbody tr.now').length).toBe(1);
    expect(resume!.querySelectorAll('.resume').length).toBe(RECENT.length);
    // what has no picture gets the monogram, until a placeholder is chosen
    expect(featured!.querySelectorAll('.monogram').length).toBe(
      RECENT_ARTISTS.filter((artist) => !artist.picture).length + RECENT.slice(1, 7).filter((item) => !item.cover).length,
    );
  });

  it('uses the placeholder chosen on its page', () => {
    const fixture = TestBed.createComponent(SpowkHomePage);
    fixture.componentRef.setInput('part', 'recent');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('api/choices')
      .flush({ pages: { 'spowk-covers': { option: 'four', name: 'B · Four of its own', at: '2026-12-11T20:00:00Z' } } });
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.proposal .monogram')).toBeNull();
    expect(element.querySelectorAll('.proposal .four').length).toBeGreaterThan(0);
  });

  it('compares the same playlists and C’s progress line with initials and lightweight stills', () => {
    const element = open('recent');
    const missing = RECENT.filter((item) => !item.cover);
    const [letters, scenes] = element.querySelectorAll('.resume-option');
    expect(letters!.querySelector('img')).toBeNull();
    expect(element.querySelector('.resume-option:not(.across) canvas, #resume lenzi-scene')).toBeNull();
    expect(Array.from(letters!.querySelectorAll('.monogram'), (el) => el.textContent))
      .toEqual(missing.map((item) => initialsOf(item.title)));
    const stills = scenes!.querySelectorAll<HTMLImageElement>('img[loading="lazy"]');
    expect(stills).toHaveLength(missing.length);
    expect(new Set(Array.from(stills, (img) => img.src)).size).toBe(missing.length);
    for (const img of stills) expect(img.getAttribute('src')).toMatch(/^demo\/resume\/\w+\.webp$/);
    for (const item of missing) {
      const bars = element.querySelectorAll<HTMLElement>(`.progress[aria-label="${item.title}"]`);
      expect(bars).toHaveLength(3);
      for (const bar of bars) {
        expect(bar.getAttribute('aria-valuenow')).toBe(String(item.resume.at));
        expect(bar.getAttribute('aria-valuemax')).toBe(String(item.songs));
        expect(parseFloat(bar.querySelector('i')!.style.width)).toBeCloseTo(item.resume.progress * 100);
      }
    }
    // C3: the same playlists on the home's card, the dots as far as each was left, the song it stopped at
    const home = Array.from(element.querySelectorAll('.resume-option.across lenzi-media-card'));
    expect(home.map((card) => card.getAttribute('aria-label'))).toEqual(missing.map((item) => item.title));
    expect(home.map((card) => card.querySelector('.by')?.textContent)).toEqual(missing.map((item) => `Stopped at ${item.resume.song}`));
    expect(new Set(home.map((card) => card.getAttribute('data-edge')))).toEqual(new Set(['dots']));
    stills[0]!.dispatchEvent(new Event('error'));
    expect(stills[0]!.hidden).toBe(true);
    expect(stills[0]!.parentElement?.querySelector('.monogram')?.textContent).toBe('T');
  });

  it('shows just the comparison on its own route and respects its visibility on Recently played', () => {
    const fixture = TestBed.createComponent(SpowkHomePage);
    const element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('resumeOnly', true);
    fixture.detectChanges();
    expect(element.querySelector('.proposal')).toBeNull();
    expect(element.querySelectorAll('.resume-option')).toHaveLength(3);
    fixture.componentRef.setInput('resumeOnly', false);
    TestBed.inject(HttpTestingController).expectOne('api/pages').flush({ hidden: ['spowk-resume'] });
    fixture.detectChanges();
    expect(element.querySelector('#resume')).toBeNull();
    expect(element.querySelector('a[href="/spowk-resume"]')).toBeNull();
    expect(element.querySelectorAll('.proposal')).toHaveLength(3);
  });

  it('saves each library design and note independently from A, the note on C and the default covers', () => {
    const fixture = TestBed.createComponent(SpowkHomePage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const element = fixture.nativeElement as HTMLElement;
    const pages = {
      'spowk-recent': { option: 'featured', name: 'A · Most played, two lists beside' },
      'spowk-covers': { option: 'type', name: 'C · Type cover' },
    };
    const notes = { 'spowk-recent': { resume: { text: 'Keep the line' } } };
    http.expectOne('api/choices').flush({ pages });
    http.expectOne('api/pages').flush({ hidden: [] });
    http.expectOne('api/session').flush({ signedIn: true });
    fixture.detectChanges();
    http.expectOne('api/comments').flush({ pages: notes });
    fixture.detectChanges();
    http.expectNone((req) => req.method === 'PUT');

    for (const [index, option] of ['letters', 'scenes', 'home-card'].entries()) {
      const design = element.querySelectorAll('.resume-option')[index]!;
      const name = design.querySelector('h3')!.textContent;
      design.querySelector<HTMLButtonElement>('app-choose-button button')!.click();
      const choice = http.expectOne({ method: 'PUT', url: 'api/choices' });
      expect(choice.request.body).toEqual({ page: 'spowk-resume', option, name });
      choice.flush({ pages: { ...pages, 'spowk-resume': { option, name } } });
      fixture.detectChanges();
      expect(design.querySelector('.chosen')).not.toBeNull();
      expect(element.querySelector('.proposal:first-of-type .chosen')).not.toBeNull();
      expect(element.querySelectorAll('.resume-grid .type')).toHaveLength(3);

      const box = design.querySelector('textarea')!;
      box.value = 'Try this cover';
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      design.querySelector<HTMLButtonElement>('app-mockup-comment button')!.click();
      const note = http.expectOne({ method: 'PUT', url: 'api/comments' });
      expect(note.request.body).toEqual({ page: 'spowk-resume', option, name, text: box.value });
      note.flush({ pages: { ...notes, 'spowk-resume': { [option]: { text: box.value } } } });
      fixture.detectChanges();
      expect(element.querySelectorAll<HTMLTextAreaElement>('section.proposal textarea')[2]?.value).toBe('Keep the line');
    }
    http.verify();
  });

  it('a missing cover gets what stands for it', () => {
    const covers = open('covers').querySelectorAll('.proposal');
    expect(covers[0]!.querySelectorAll('.monogram').length).toBe(MISSING.length);
    expect(covers[1]!.querySelectorAll('.four').length).toBe(MISSING.filter((item) => item.kind === 'playlist').length);
    expect(covers[2]!.querySelectorAll('.type').length).toBe(MISSING.length);
    expect(initialsOf('Songs for the rain')).toBe('SF');
  });
});
