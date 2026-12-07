import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HOME_GRAINY_PROPOSALS, HomeGrainyPage } from './home-grainy-page';

describe('HomeGrainyPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  async function render() {
    const fixture = TestBed.createComponent(HomeGrainyPage);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  function choose(element: HTMLElement, group: string, label: string): void {
    const radios = element.querySelectorAll<HTMLElement>(`lenzi-glass-segmented[label="${group}"] [role="radio"]`);
    const radio = Array.from(radios).find((r) => r.textContent?.trim() === label);
    expect(radio, `${group}: ${label}`).toBeDefined();
    radio!.click();
  }

  it('shows the home on a screen, the first proposal behind the whole page', async () => {
    const { element } = await render();
    expect(element.querySelector('.screen .display')?.textContent).toBe('Lowk');
    expect(element.querySelectorAll('.screen lenzi-bento-tile').length).toBe(7);
    // the grain behind the whole page: on the screen, not in what scrolls
    expect(element.querySelector('.screen > lenzi-grainy-background')).not.toBeNull();
    expect(element.querySelector('.hero-grain')).toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Violet');
  });

  it('puts the grain behind the hero only, then a tile of its own with the blobs back', async () => {
    const { fixture, element } = await render();
    choose(element, 'Where', 'Hero only');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(element.querySelector('.screen > lenzi-grainy-background')).toBeNull();
    expect(element.querySelector('.hero-grain lenzi-grainy-background')).not.toBeNull();

    choose(element, 'Proposal', 'Tile');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(element.querySelector('.screen > lenzi-scene')).not.toBeNull();
    expect(element.querySelector('.grainy-tile lenzi-grainy-background')).not.toBeNull();
    expect(element.querySelector('lenzi-glass-segmented[label="Where"]')).toBeNull();
    expect(element.querySelectorAll('.screen lenzi-bento-tile').length).toBe(8);
  });

  it('opens the screen at the whole window, and Escape brings it back', async () => {
    const { fixture, element } = await render();
    (element.querySelector('.whole') as HTMLElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.screen.full')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(element.querySelector('.screen.full')).toBeNull();
  });

  it('keeps three colours at most in every proposal, one place each', () => {
    for (const proposal of HOME_GRAINY_PROPOSALS) {
      if (!proposal.grainy) continue;
      expect(proposal.grainy.colors.length).toBeLessThanOrEqual(3);
      expect(proposal.grainy.at.length).toBe(proposal.grainy.colors.length);
    }
  });
});
