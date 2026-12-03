// The kit's dynamic light, off by default (lenzi, 2026-12-04: "togli anche highlight dinamici, e il glow dinamico,
// Inoltre i pannelli lasciali pure solidi"; 2026-12-03: "Cerchiamo di alleggerire l'interfaccia per poter permettere a
// tutti di fare questa cosa"). A plain module (no schematic makes a token and its provider).
import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';

import { lenziGlassHighlights } from '../liquid-glass/liquid-surface';

/**
 * Whether the kit's light moves: lit surfaces (`lenziLit`) are glass and take the background's light and the lamps'
 * (`lenziGlow`), solid elements (`lenziSolid`) cast shadows, Liquid Glass has its highlights. Off: lit surfaces are the
 * solid ones they were, lamps glow in their own colour without lighting anything, the glass only bends. A piece's demo
 * may turn it on for itself (`{ provide: LENZI_DYNAMIC_LIGHT, useValue: true }` in its providers).
 */
export const LENZI_DYNAMIC_LIGHT = new InjectionToken<boolean>('LENZI_DYNAMIC_LIGHT', { providedIn: 'root', factory: () => false });

/** The kit's dynamic light on, for the whole app (and the highlights of its Liquid Glass). */
export function provideLenziDynamicLight(): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: LENZI_DYNAMIC_LIGHT, useValue: true }, provideEnvironmentInitializer(() => lenziGlassHighlights(true))]);
}
