import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HOME_GRAINY_PROPOSALS, HomeGrainyPage } from './home-grainy-page';

describe('HomeGrainyPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  async function render() {
    const fixture = TestBed.createComponent(HomeGrainyPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const choose = async (group: string, label: string) => {
      const radios = element.querySelectorAll<HTMLElement>(`lenzi-glass-segmented[label="${group}"] [role="radio"]`);
      const radio = Array.from(radios).find((r) => r.textContent?.trim() === label);
      expect(radio, `${group}: ${label}`).toBeDefined();
      radio!.click();
      fixture.detectChanges();
      await fixture.whenStable();
    };
    /** The layers behind the page, bottom first: what each holds, and its blend. */
    const layers = () =>
      Array.from(element.querySelectorAll<HTMLElement>('.screen > .layer')).map((layer) => ({
        holds: layer.querySelector('lenzi-scene') ? 'blobs' : 'grain',
        blend: layer.style.mixBlendMode || 'normal',
      }));
    return { fixture, element, choose, layers };
  }

  it('shows the home on a screen, with the blobs first: Glow, the grain screened over them', async () => {
    const { element, layers } = await render();
    expect(element.querySelector('.screen .display')?.textContent).toBe('Lowk');
    expect(element.querySelectorAll('.screen lenzi-bento-tile').length).toBe(7);
    expect(layers()).toEqual([
      { holds: 'blobs', blend: 'normal' },
      { holds: 'grain', blend: 'screen' },
    ]);
    // with the blobs there is no choice of where the grain lies
    expect(element.querySelector('lenzi-glass-segmented[label="Where"]')).toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Glow');
  });

  it('lays the blobs and the grain together a different way in each proposal', async () => {
    const { element, choose, layers } = await render();

    await choose('Proposal', 'Halo');
    expect(layers()).toEqual([
      { holds: 'grain', blend: 'normal' },
      { holds: 'blobs', blend: 'screen' },
    ]);

    await choose('Proposal', 'Film');
    expect(layers()).toEqual([
      { holds: 'blobs', blend: 'normal' },
      { holds: 'grain', blend: 'overlay' },
    ]);

    await choose('Proposal', 'Below');
    expect(layers()).toEqual([{ holds: 'blobs', blend: 'normal' }]);
    expect(element.querySelector('.below-grain lenzi-grainy-background')).not.toBeNull();

    await choose('Proposal', 'Tile');
    expect(layers()).toEqual([{ holds: 'blobs', blend: 'normal' }]);
    expect(element.querySelector('.grainy-tile lenzi-grainy-background')).not.toBeNull();
    expect(element.querySelectorAll('.screen lenzi-bento-tile').length).toBe(8);
  });

  it('keeps the grain alone too: in place of the blobs, behind the whole page or the hero only', async () => {
    const { element, choose, layers } = await render();
    await choose('Set', 'Grain alone');
    expect(element.querySelector('.about-name')?.textContent).toBe('Violet');
    expect(layers()).toEqual([{ holds: 'grain', blend: 'normal' }]);

    await choose('Where', 'Hero only');
    expect(layers()).toEqual([]);
    expect(element.querySelector('.hero-grain lenzi-grainy-background')).not.toBeNull();
    expect(element.querySelector('lenzi-scene')).toBeNull();

    // back to the blobs, their proposal as it was
    await choose('Set', 'With the blobs');
    expect(element.querySelector('.about-name')?.textContent).toBe('Glow');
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

  it('keeps three colours at most in every proposal, one place each (on a phone too)', () => {
    for (const proposal of HOME_GRAINY_PROPOSALS) {
      const grain = proposal.grainy;
      if (!grain) continue;
      expect(grain.colors.length).toBeLessThanOrEqual(3);
      expect(grain.at.length).toBe(grain.colors.length);
      if (grain.phoneAt) expect(grain.phoneAt.length).toBe(grain.colors.length);
    }
  });
});
