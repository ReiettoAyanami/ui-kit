import { DOCUMENT, booleanAttribute, DestroyRef, Directive, ElementRef, NgZone, afterNextRender, effect, inject, input, numberAttribute, untracked } from '@angular/core';

import { LenziGlassSurface } from './liquid-glass-maps';
import { LENZI_GLASS_LOOK_EVERY, LenziLiquidSurface, refracts } from './liquid-surface';

/**
 * Liquid Glass (lenzi, 2026-11-19: "deve essere quasi come il liquid glass di IOS, prova a fare un materiale che si
 * chiama appunto LenziLiquidGlass diverso dal classico vetro"; "il bordo voglio che rimanga nascosto fino all'ultimo";
 * the way: kube.io, "Liquid Glass in the Browser"). Not the kit's glass (`lenziLit`, a frosted pane with a border):
 * a clear slab with a curved bezel that bends what is behind it near its edge (refraction, an SVG filter as its
 * backdrop-filter), a little blur and saturation, and its edge lit only by the light under it (lenzi, 2026-11-26: "la
 * direzione della luce deve cambiare rispetto a quello che sta sotto, no il mouse"): dark over a dark page, bright on
 * the side a light is, following it at every frame. No border. Chromium bends; other browsers get the blur only.
 */
@Directive({
  selector: '[lenziLiquidGlass]',
  host: { class: 'lenzi-liquid-glass' },
})
export class LenziLiquidGlass {
  /** How wide the curved bezel is, px. */
  readonly bezel = input(28, { transform: numberAttribute });
  /** How thick the glass is, px: the thicker, the more it bends. */
  readonly thickness = input(56, { transform: numberAttribute });
  /** The glass's refractive index. */
  readonly ior = input(1.5, { transform: numberAttribute });
  /** How much of the bending is shown, 0 to 1 and beyond. */
  readonly refraction = input(1, { transform: numberAttribute });
  /** The bezel's profile. */
  readonly surface = input<LenziGlassSurface>('squircle');
  /** Blur of what is behind, px. */
  readonly blur = input(0.2, { transform: numberAttribute });
  /** Saturation of what is behind (1: as it is). */
  readonly saturation = input(1, { transform: numberAttribute });
  /** How bright the edge gets where the light under it is full, 0 to 1. */
  readonly specularOpacity = input(0.5, { transform: numberAttribute });
  /** How saturated the copy of what is behind is on the edge: the edge takes its colour. */
  readonly specularSaturation = input(6, { transform: numberAttribute });
  /** How far round each point of the edge the light under it is gathered, px. */
  readonly lightReach = input(24, { transform: numberAttribute });
  /** How much of the edge's light it has with nothing bright under it, 0 to 1. */
  readonly lightBase = input(0, { transform: numberAttribute });
  /** How much it disperses light, 0 to 1: blue bent a little more than the rest, red a little less (1: Abbe number 10). */
  readonly chromaticAberration = input(0, { transform: numberAttribute });
  /** Brighter or darker than what is behind, -0.5 to 0.5. */
  readonly brightness = input(0, { transform: numberAttribute });
  /** A fine ripple all over it, 0 to 1: rough glass. */
  readonly distortion = input(0, { transform: numberAttribute });
  readonly dome = input(false, { transform: booleanAttribute });
  /**
   * A shape of its own (lenzi, 2026-11-19: Liquid Glass on the cat): an SVG path (filled even-odd), stretched over the
   * element as `glassViewBox` says, as a mask of the same path is; the bezel follows its outline. None: the element's
   * box, with its corners' radius.
   */
  readonly glassPath = input<string | null>(null);
  /** The path's view box, as SVG writes it ("min-x min-y width height"). */
  readonly glassViewBox = input('0 0 100 100');
  /** Its dynamic highlights; unset: the app's (off in the kit, lenzi, 2026-12-04: "togli anche highlight dinamici"). */
  readonly highlights = input<boolean | undefined, unknown>(undefined, { transform: (value: unknown) => (value === undefined || value === null ? undefined : value === '' || booleanAttribute(value)) });

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly glass = new LenziLiquidSurface(this.element, this.document, () => ({
    bezel: this.bezel(),
    thickness: this.thickness(),
    ior: this.ior(),
    refraction: this.refraction(),
    surface: this.surface(),
    blur: this.blur(),
    saturation: this.saturation(),
    specularOpacity: this.specularOpacity(),
    specularSaturation: this.specularSaturation(),
    lightReach: this.lightReach(),
    lightBase: this.lightBase(),
    chromaticAberration: this.chromaticAberration(),
    brightness: this.brightness(),
    distortion: this.distortion(),
    dome: this.dome(),
    glassPath: this.glassPath(),
    glassViewBox: this.glassViewBox(),
    highlights: this.highlights(),
  }));
  /** Draws the filter again at the next frame, once it is in the page. */
  private rebuild: (() => void) | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const zone = inject(NgZone);
    // a setting changed: the filter again (its key says whether anything it is made of changed)
    effect(() => {
      void [this.bezel(), this.thickness(), this.ior(), this.refraction(), this.surface(), this.blur(), this.saturation(), this.specularOpacity(), this.specularSaturation(), this.lightReach(), this.lightBase(), this.chromaticAberration(), this.brightness(), this.distortion(), this.dome(), this.glassPath(), this.glassViewBox(), this.highlights()];
      untracked(() => this.rebuild?.());
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!refracts(view)) return;
      let frame: number | null = null;
      const later = () => {
        if (frame === null) frame = zone.runOutsideAngular(() => view?.requestAnimationFrame(() => ((frame = null), this.glass.build())) ?? null);
      };
      this.rebuild = later;
      this.glass.build();
      const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null;
      resize?.observe(this.element);
      // its corners, looked at about twice a second by a timer (not a frame asked for at every frame), only while it is
      // on the screen and the tab is seen, outside Angular (its edge's light is the filter's own)
      let seen = true;
      const screen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => (seen = entries.at(-1)?.isIntersecting ?? true)) : null;
      screen?.observe(this.element);
      const looking = zone.runOutsideAngular(() =>
        setInterval(() => {
          if (seen && !this.document.hidden && this.glass.look()) later();
        }, LENZI_GLASS_LOOK_EVERY),
      );
      destroyRef.onDestroy(() => {
        resize?.disconnect();
        screen?.disconnect();
        clearInterval(looking);
        if (frame !== null) view?.cancelAnimationFrame(frame);
        this.glass.destroy();
      });
    });
  }
}
