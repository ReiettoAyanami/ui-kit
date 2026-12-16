import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CROPS, SpowkCropPage } from './spowk-crop-page';

describe('SpowkCropPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('the strip once per way to fill a cell, each with its "Choose this" and its notes, its covers that way', () => {
    const fixture = TestBed.createComponent(SpowkCropPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(CROPS.map((crop) => crop.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(CROPS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(CROPS.length);
    CROPS.forEach((crop, i) => {
      const covers = Array.from(proposals[i]!.querySelectorAll('lenzi-media-card lenzi-cover-art'));
      expect(covers.length).toBeGreaterThan(0);
      expect(new Set(covers.map((cover) => cover.getAttribute('data-fit')))).toEqual(new Set([crop.key]));
    });
  });
});
