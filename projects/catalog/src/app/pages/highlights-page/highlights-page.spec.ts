import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { KitServer } from '../../shared/kit-server';
import { LiveTokens } from '../../shared/live-tokens';
import { TokensDocument } from '../../shared/tokens-api';
import { HighlightsPage } from './highlights-page';

const TOKENS: TokensDocument = {
  about: 'The kit\'s variables.',
  canSave: false,
  groups: [
    {
      id: 'glass',
      label: 'Glass',
      description: '',
      tokens: [{ name: '--lenzi-glass', label: 'Window opacity', type: 'percent', value: '56%', min: 0, max: 100, step: 1, description: '', why: '' }],
    },
    {
      id: 'highlights',
      label: 'Highlights',
      description: 'The light on the edge of Liquid Glass.',
      tokens: [
        { name: '--lenzi-liquid-line', label: 'Line width', type: 'length', value: '1px', min: 0.3, max: 3, step: 0.1, description: '', why: '' },
        { name: '--lenzi-liquid-line-low', label: 'Line width at density 1', type: 'length', value: '1.6px', min: 0.3, max: 3, step: 0.1, description: '', why: '' },
      ],
    },
  ],
};

describe('HighlightsPage (lenzi, 2026-12-01: "fammi una pagina che facciamo il fine tuning di questi highlight")', () => {
  async function open() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: KitServer, useValue: { admin: signal(false), session: signal({ configured: true, signedIn: false, user: null, files: true }) } },
      ],
    });
    const fixture = TestBed.createComponent(HighlightsPage);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('api/tokens').flush(TOKENS);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('tunes the highlights alone, each variable with its slider, over tiles of glass', async () => {
    const page = (await open()).nativeElement as HTMLElement;
    const names = [...page.querySelectorAll('.token-label')].map((label) => label.textContent?.trim());
    expect(names).toEqual(['Line width', 'Line width at density 1']);
    expect(page.querySelectorAll('.token lenzi-glass-slider').length).toBe(2);
    expect(page.querySelectorAll('lenzi-bento-tile').length).toBeGreaterThan(3);
  });

  it("says how wide the line is on this screen, as it is tried (a screen of density 1: the line's width there)", async () => {
    const fixture = await open();
    const page = fixture.nativeElement as HTMLElement;
    const width = () => [...page.querySelectorAll('lenzi-figure')].map((figure) => figure.textContent ?? '').find((text) => text.includes('Line width here'));
    expect(width()).toContain('1.6 px');
    TestBed.inject(LiveTokens).set('--lenzi-liquid-line-low', '0.8px');
    fixture.detectChanges();
    expect(width()).toContain('0.8 px');
  });
});
