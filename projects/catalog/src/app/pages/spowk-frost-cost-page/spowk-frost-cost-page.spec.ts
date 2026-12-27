import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LENZI_FROST_LOOKS } from '@lenzi/ui-kit/backgrounds';

import { SPOWK_FROST_LAYERS } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';
import { CHOSEN_FROST, FROST_COSTS, SpowkFrostCostPage } from './spowk-frost-cost-page';

/** Seven strips and 21 cards close up: more than a test's usual 5 s on a busy PC. */
const PAGE_TIMEOUT = 20000;

describe('SpowkFrostCostPage', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }),
  );

  it('Now first, then each lighter frost: its strip, its edge close up, "Choose this" and notes with the numbers', () => {
    const fixture = TestBed.createComponent(SpowkFrostCostPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(FROST_COSTS[0]!.key).toBe('now');
    expect(FROST_COSTS[0]!.layers).toBe(6);
    expect(FROST_COSTS[0]!.rest).toBeNull();
    expect(
      proposals.map((proposal) => proposal.querySelector('.name')?.firstChild?.textContent?.trim()),
    ).toEqual(FROST_COSTS.map((cost) => cost.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(FROST_COSTS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(FROST_COSTS.length);
    FROST_COSTS.forEach((cost, i) => {
      expect(cost.note).toMatch(/1280 px: [\d.]+ fps/);
      expect(cost.note).toMatch(/390 px: [\d.]+ fps/);
      expect(proposals[i]!.querySelector('.stage lenzi-media-card')).not.toBeNull();
      // a card not playing: its frost with the proposal's blurs at rest
      const lens = proposals[i]!.querySelector('.lens lenzi-frost.frost-top')!;
      expect(lens.querySelectorAll('.layer').length).toBe(cost.rest ?? cost.layers);
      // B marked as lenzi's choice (2026-12-20: "get the least costing one"), the others to compare
      expect(proposals[i]!.querySelector('.picked') !== null).toBe(cost.key === CHOSEN_FROST);
    });
    const chosen = FROST_COSTS.find((cost) => cost.key === CHOSEN_FROST)!;
    expect(chosen.name.startsWith('B ')).toBe(true);
    expect([chosen.layers, chosen.rest]).toEqual([SPOWK_FROST_LAYERS, null]);
  }, PAGE_TIMEOUT);

  it('B1, B2, B3: B’s lighter looks set round their strip and their three edges (Discover Weekly, Blue Hours, Liked Songs)', () => {
    const fixture = TestBed.createComponent(SpowkFrostCostPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const looks = FROST_COSTS.filter((cost) => cost.look);
    expect(looks.map((cost) => [cost.key, cost.look])).toEqual([
      ['one-soft', 'soft'],
      ['one-early', 'early'],
      ['two', 'two'],
    ]);
    for (const cost of FROST_COSTS) {
      const section = element.querySelector(`.proposal[data-key="${cost.key}"]`)!;
      expect(
        Array.from(section.querySelectorAll('.lens lenzi-media-card')).map((card) =>
          card.getAttribute('aria-label'),
        ),
      ).toEqual(['Discover Weekly', 'Blue Hours', 'Liked Songs']);
      const blurs = Array.from(
        section.querySelectorAll<HTMLElement>('.lens lenzi-frost.frost-top'),
      )[1]!.querySelectorAll<HTMLElement>('.layer');
      const expected = cost.look
        ? LENZI_FROST_LOOKS[cost.look].steps.map(
            (step) =>
              `${Math.round((LENZI_FROST_LOOKS[cost.look!].blur ?? 38) * step * 100) / 100}px`,
          )
        : null;
      if (expected)
        expect(
          Array.from(blurs).map((layer) =>
            layer.style.getPropertyValue('--lenzi-frost-layer-blur'),
          ),
        ).toEqual(expected);
      // the strip takes it too, only the proposal's own
      const strip = section.querySelector('.stage lenzi-frost.frost-top')!;
      expect(strip.querySelector('.under') !== null).toBe(cost.look === 'early');
    }
    expect(CHOSEN_FROST).toBe('one');
  }, PAGE_TIMEOUT);
});
