import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SITE } from '../../site-map';
import { SPOWK_OPEN, SpowkOpen } from './spowk-open';

describe('SpowkOpen', () => {
  it('links the home and each open choice, all of them pages of the catalog; a check once one is chosen', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(SpowkOpen);
    fixture.detectChanges();
    const links = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a'));
    expect(links().map((a) => a.getAttribute('href'))).toEqual(['/spowk-app', ...SPOWK_OPEN.map((step) => '/' + step.page)]);
    const paths: readonly string[] = SITE.map((entry) => entry.path);
    for (const step of SPOWK_OPEN) expect(paths).toContain(step.page);
    expect(links().filter((a) => a.hasAttribute('data-chosen'))).toHaveLength(0);

    TestBed.inject(HttpTestingController)
      .expectOne('api/choices')
      .flush({ pages: { 'spowk-fade': { option: 'even', name: 'U · One curve for all three', at: '' } } });
    fixture.detectChanges();
    const chosen = links().filter((a) => a.hasAttribute('data-chosen'));
    expect(chosen.map((a) => a.getAttribute('href'))).toEqual(['/spowk-fade']);
    expect(chosen[0]!.getAttribute('aria-label')).toBe('Card fade, chosen: U · One curve for all three');
    expect(chosen[0]!.querySelector('mat-icon')?.textContent).toBe('check_circle');
  });
});
