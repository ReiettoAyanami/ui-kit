import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HOME, HomePart, MISSING, SpowkHomePage, initialsOf, mosaicPlace } from './spowk-home-page';

describe('SpowkHomePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  const open = (part: HomePart) => {
    const fixture = TestBed.createComponent(SpowkHomePage);
    fixture.componentRef.setInput('part', part);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('each part shows its three proposals, each with its "Choose this" for its own page', () => {
    for (const [part, first] of [['mosaic', 'A · One wall'], ['covers', 'A · Monogram'], ['cards', 'A · Caption']] as const) {
      const element = open(part);
      const proposals = element.querySelectorAll('.proposal');
      expect(proposals.length).toBe(3);
      expect(proposals[0]!.querySelector('.name')?.textContent).toBe(first);
      expect(element.querySelectorAll('app-choose-button').length).toBe(3);
    }
  });

  it('the wall has every card of the home; a missing cover gets what stands for it', () => {
    const element = open('mosaic');
    const wall = element.querySelector('.wall')!;
    expect(wall.querySelectorAll('.card').length).toBe(HOME.length);
    expect(wall.querySelectorAll('.monogram').length).toBe(HOME.filter((item) => !item.cover).length);
    const covers = open('covers');
    expect(covers.querySelectorAll('.proposal')[1]!.querySelectorAll('.four').length).toBe(MISSING.filter((item) => item.kind === 'playlist').length);
    expect(covers.querySelectorAll('.proposal')[2]!.querySelectorAll('.type').length).toBe(MISSING.length);
  });

  it('staggers the mosaic: widths and drops vary, the heavier wider', () => {
    const places = HOME.map((item, i) => mosaicPlace(item, i));
    expect(new Set(places.map((place) => place.width)).size).toBeGreaterThan(4);
    expect(new Set(places.map((place) => place.drop)).size).toBeGreaterThan(3);
    const heavy = HOME.find((item) => item.weight === 3)!;
    const light = HOME.find((item) => item.weight === 1)!;
    expect(mosaicPlace(heavy, 0).width).toBeGreaterThan(mosaicPlace(light, 0).width);
    expect(initialsOf('Songs for the rain')).toBe('SF');
    expect(initialsOf('Gym')).toBe('G');
  });
});
