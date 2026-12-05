import { TestBed } from '@angular/core/testing';

import { DISPLAY_FONTS, FontsPage } from './fonts-page';

describe('FontsPage', () => {
  it('shows every font proposed, each with the word and the catchphrase; the word is the visitor’s to change', async () => {
    const fixture = TestBed.createComponent(FontsPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const samples = [...element.querySelectorAll<HTMLElement>('.sample')];
    expect(samples.length).toBe(DISPLAY_FONTS.length);
    expect(samples.map((sample) => sample.style.fontFamily.replace(/"/g, ''))).toEqual(DISPLAY_FONTS.map((font) => font.family));
    expect(samples[0]!.textContent?.trim()).toBe('Lowk');
    expect(element.querySelectorAll('.catchphrase')[0]?.textContent).toBe("lenzi's own webkit");
    const field = element.querySelector('input') as HTMLInputElement;
    field.value = 'Kit';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(samples[0]!.textContent?.trim()).toBe('Kit');
  });
});
