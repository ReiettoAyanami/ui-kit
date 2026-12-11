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

  it('each part shows its three proposals, each with its "Choose this"', () => {
    for (const [part, first] of [['recent', 'A · Most played, two lists beside'], ['covers', 'A · Monogram'], ['cards', 'A · Caption']] as const) {
      const element = open(part);
      const proposals = element.querySelectorAll('.proposal');
      expect(proposals.length).toBe(3);
      expect(proposals[0]!.querySelector('.name')?.textContent).toBe(first);
      expect(element.querySelectorAll('app-choose-button').length).toBe(3);
      expect(element.querySelectorAll('app-mockup-comment').length).toBe(3);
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
    expect(element.querySelector('.monogram')).toBeNull();
    expect(element.querySelectorAll('.four').length).toBeGreaterThan(0);
  });

  it('a missing cover gets what stands for it', () => {
    const covers = open('covers').querySelectorAll('.proposal');
    expect(covers[0]!.querySelectorAll('.monogram').length).toBe(MISSING.length);
    expect(covers[1]!.querySelectorAll('.four').length).toBe(MISSING.filter((item) => item.kind === 'playlist').length);
    expect(covers[2]!.querySelectorAll('.type').length).toBe(MISSING.length);
    expect(initialsOf('Songs for the rain')).toBe('SF');
  });
});
