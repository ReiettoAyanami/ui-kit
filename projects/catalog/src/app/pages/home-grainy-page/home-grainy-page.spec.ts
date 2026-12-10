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

  it('shows the home on a screen, smoke first: Plume, with the hero\'s blobs in it', async () => {
    const { element } = await render();
    // Lowk, each word of its catchphrase under its letter
    const parts = (selector: string) => [...element.querySelectorAll(selector)].map((part) => part.textContent);
    expect(parts('.screen .display .letter').join('')).toBe('Lowk');
    expect(parts('.screen .catchphrase .word')).toEqual(["lenzi's", 'own', 'web', 'kit']);
    expect(element.querySelectorAll('.screen lenzi-bento-tile').length).toBe(7);
    expect(element.querySelector('.screen > .layer app-fluid-speckle')).not.toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Plume');
  });

  it('keeps four grainy smokes, each breathed in at the foot its own way', async () => {
    const { fixture, element, choose } = await render();
    const sources = () =>
      (fixture.debugElement.query((d) => d.name === 'app-fluid-speckle')?.componentInstance as { sources(): readonly unknown[] }).sources().length;
    expect(sources()).toBe(1);
    await choose('Proposal', 'Haze');
    expect(sources()).toBe(6);
    await choose('Proposal', 'Wisps');
    expect(sources()).toBe(3);
    await choose('Proposal', 'Teal');
    expect(sources()).toBe(2);
    expect(element.querySelector('.about-name')?.textContent).toBe('Teal');
  });

  it('holds the smoke in the glass blob in Orb, over the scene, which its canvas draws', async () => {
    const { fixture, element, choose } = await render();
    const fluid = () =>
      fixture.debugElement.query((d) => d.name === 'app-fluid-speckle')?.componentInstance as { inside(): number; over(): boolean; scenePicture(): HTMLElement | null };
    expect(fluid().inside()).toBe(-1);
    await choose('Proposal', 'Orb');
    // the glass is the hero's second blob
    expect(fluid().inside()).toBe(1);
    expect(fluid().over()).toBe(true);
    expect(element.querySelector('.screen > .through-smoke lenzi-scene')).not.toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Orb');
  });

  it('puts the grain on the smoke only, or on the blobs too', async () => {
    const { element, choose } = await render();
    const fluid = () => element.querySelector('app-fluid-speckle')!;
    expect(element.querySelector('.screen > .through-smoke')).toBeNull();
    // the scene's picture goes to the smoke, which makes the grain of both from the frame; its own layer unseen
    await choose('Grain', 'Smoke and blobs');
    expect(element.querySelector('.screen > .through-smoke lenzi-scene')).not.toBeNull();
    expect(element.querySelector('filter#home-grainy-blobs')).toBeNull();
    await choose('Grain', 'Smoke only');
    expect(element.querySelector('.screen > .through-smoke')).toBeNull();
    expect(fluid()).not.toBeNull();
  });

  it('blurs the smoke in Soft, and the blobs too when chosen', async () => {
    const { element, choose } = await render();
    expect(element.querySelector('lenzi-glass-segmented[label="Blur"]')).toBeNull();
    await choose('Proposal', 'Soft');
    expect(element.querySelector('.screen > .soft-smoke app-fluid-speckle')).not.toBeNull();
    expect(element.querySelector('.screen > .soft-blobs')).toBeNull();
    await choose('Blur', 'Smoke and blobs');
    expect(element.querySelector('.screen > .soft-blobs lenzi-scene')).not.toBeNull();
    expect(element.querySelector('.screen > .soft-smoke')).not.toBeNull();
  });

  it('puts the hero\'s blobs in the liquid: the scene under it, the liquid told of them; or the liquid alone', async () => {
    const { fixture, element, choose } = await render();
    const fluid = () => fixture.debugElement.query((d) => d.name === 'app-fluid-speckle')?.componentInstance as {
      blobs(): unknown;
      lights(): readonly (string | null)[];
    };
    const layers = element.querySelectorAll('.screen > .layer');
    expect(layers.length).toBe(2);
    expect(layers[0]!.querySelector('lenzi-scene')).not.toBeNull();
    expect(layers[1]!.classList.contains('over-blobs')).toBe(true);
    expect(fluid().blobs()).not.toBeNull();
    // the two lamps light the ink, the glass does not
    expect(fluid().lights()).toEqual(['#5f00c0', null, '#9d6bff']);
    // it passes under the glass, round the lamps
    expect((fluid() as unknown as { under(): readonly boolean[] }).under()).toEqual([false, true, false]);

    await choose('With', 'Liquid only');
    expect(element.querySelectorAll('.screen > .layer').length).toBe(1);
    expect(element.querySelector('.screen lenzi-scene')).toBeNull();
    expect(fluid().blobs()).toBeNull();
  });

  it('keeps the liquid speckle as an option: Violet, the ink alone behind the page', async () => {
    const { element, choose } = await render();
    await choose('Set', 'Ink');
    expect(element.querySelectorAll('.screen lenzi-bento-tile').length).toBe(7);
    expect(element.querySelectorAll('.screen > .layer').length).toBe(1);
    expect(element.querySelector('.screen > .layer app-liquid-speckle')).not.toBeNull();
    expect(element.querySelector('.screen lenzi-scene')).toBeNull();
    expect(element.querySelector('lenzi-glass-segmented[label="Where"]')).toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Violet');
  });

  it('melts the blobs into ink in Melt: the scene under its own filter, no speckle beside it', async () => {
    const { element, choose } = await render();
    await choose('Set', 'Ink');
    await choose('Proposal', 'Melt');
    expect(element.querySelector('.screen > .melt lenzi-scene')).not.toBeNull();
    expect(element.querySelector('filter#home-grainy-melt feDisplacementMap')).not.toBeNull();
    expect(element.querySelector('app-liquid-speckle')).toBeNull();
    await choose('Proposal', 'Duo');
    expect(element.querySelector('filter#home-grainy-melt')).toBeNull();
    expect(element.querySelector('app-liquid-speckle')).not.toBeNull();
  });

  it('makes the blobs grainy with a filter over them and nothing beside them: Dust first', async () => {
    const { element, choose, layers } = await render();
    await choose('Set', 'Blobs');
    expect(layers()).toEqual([{ holds: 'blobs', blend: 'normal' }]);
    expect(element.querySelector('.screen > .grainy-blobs lenzi-scene')).not.toBeNull();
    expect(element.querySelector('.screen lenzi-grainy-background')).toBeNull();
    expect(element.querySelector('filter#home-grainy-blobs feTurbulence')).not.toBeNull();
    expect(element.querySelector('lenzi-glass-segmented[label="Where"]')).toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Dust');
  });

  it('makes the blobs grainy a different way in each proposal: dots, glitter, a film', async () => {
    const { element, choose } = await render();
    await choose('Set', 'Blobs');
    // Dust: the light turned to dots, nothing of it kept under them
    expect(element.querySelector('filter#home-grainy-blobs feComposite[result="done"]')?.getAttribute('k2')).toBe('0');
    await choose('Proposal', 'Veil');
    expect(element.querySelector('filter#home-grainy-blobs feComposite[result="done"]')?.getAttribute('k2')).toBe('0.35');
    await choose('Proposal', 'Sparkle');
    expect(element.querySelector('filter#home-grainy-blobs feComposite[result="done"]')?.getAttribute('k2')).toBe('1');
    await choose('Proposal', 'Texture');
    expect(element.querySelector('filter#home-grainy-blobs feGaussianBlur')).toBeNull();
    expect(element.querySelector('.about-name')?.textContent).toBe('Texture');
  });

  it('lays the blobs and a grain of its own together a different way in each proposal', async () => {
    const { element, choose, layers } = await render();
    await choose('Set', 'Both');
    expect(layers()).toEqual([
      { holds: 'blobs', blend: 'normal' },
      { holds: 'grain', blend: 'screen' },
    ]);
    expect(element.querySelector('filter#home-grainy-blobs')).toBeNull();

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
    await choose('Set', 'Alone');
    expect(element.querySelector('.about-name')?.textContent).toBe('Violet');
    expect(layers()).toEqual([{ holds: 'grain', blend: 'normal' }]);

    await choose('Where', 'Hero only');
    expect(layers()).toEqual([]);
    expect(element.querySelector('.hero-grain lenzi-grainy-background')).not.toBeNull();
    expect(element.querySelector('lenzi-scene')).toBeNull();

    // back to the liquid, its proposal as it was
    await choose('Set', 'Fluid');
    expect(element.querySelector('.about-name')?.textContent).toBe('Plume');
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
