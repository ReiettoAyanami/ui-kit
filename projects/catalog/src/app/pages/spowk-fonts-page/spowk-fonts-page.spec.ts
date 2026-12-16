import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FONTS, SpowkFontsPage } from './spowk-fonts-page';

describe('SpowkFontsPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('the strip once per face, each with its "Choose this" and its notes, the face on the kit’s title token', () => {
    const fixture = TestBed.createComponent(SpowkFontsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(FONTS.map((font) => font.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(FONTS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(FONTS.length);
    FONTS.forEach((font, i) => {
      const stage = proposals[i]!.querySelector<HTMLElement>('.stage')!;
      expect(stage.style.getPropertyValue('--lenzi-font-title')).toBe(font.face);
      expect(stage.style.getPropertyValue('--lenzi-font-display')).toBe(font.tall ?? '');
      expect(stage.querySelector('app-spowk-mosaic[data-mosaic="strip"] .strip-page')).not.toBeNull();
    });
    expect(element.querySelectorAll('.dock lenzi-player-bar').length).toBe(1);
  });
});
