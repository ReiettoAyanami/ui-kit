import { TestBed } from '@angular/core/testing';

import { LenziGlassSearch } from './glass-search';

describe('LenziGlassSearch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('searches once typing pauses, and an ✕ clears it at once', () => {
    const fixture = TestBed.createComponent(LenziGlassSearch);
    fixture.componentRef.setInput('placeholder', 'Search shifts');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const searched: string[] = [];
    fixture.componentInstance.search.subscribe((text) => searched.push(text));
    const input = element.querySelector('input')!;
    expect(input.getAttribute('aria-label')).toBe('Search shifts');
    input.value = 'T1';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(299);
    expect(searched).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(searched).toEqual(['T1']);
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.clear')!.click();
    expect(searched).toEqual(['T1', '']);
    expect(fixture.componentInstance.value()).toBe('');
  });

  it('is glass seen all the time: none inside a glass panel (lenzi, 2026-12-01: "Solo mai vetro su vetro")', async () => {
    vi.useRealTimers();
    const fixture = TestBed.createComponent(LenziGlassSearch);
    fixture.componentRef.setInput('placeholder', 'Search');
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.field')!.classList.contains('lenzi-glass-always')).toBe(true);
  });

  it('is the kit frosted glass outside an app of Liquid Glass (lenzi, 2026-12-03: "preferendo una sfumatura classica")', async () => {
    vi.useRealTimers();
    const fixture = TestBed.createComponent(LenziGlassSearch);
    fixture.componentRef.setInput('placeholder', 'Search');
    fixture.detectChanges();
    await fixture.whenStable();
    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.field')!;
    expect(field.classList.contains('lenzi-glass-frosted')).toBe(true);
    expect(field.style.backdropFilter).toBe('');
  });
});
