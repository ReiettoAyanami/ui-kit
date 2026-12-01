import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { LenziBento, LenziBentoTile, LenziFigure, LenziFigureGrid, LenziStatusMessage, couldNotLoad } from '@lenzi/ui-kit';
import {
  LenziGlassOption,
  LenziGlassPage,
  LenziGlassSearch,
  LenziGlassSegmented,
  LenziGlassSlider,
  LenziGlassSwitch,
  lineOf,
  lineWidth,
  screenDensity,
} from '@lenzi/ui-kit/backgrounds';

import { KitServer } from '../../shared/kit-server';
import { LiveTokens } from '../../shared/live-tokens';
import { TokenPanel } from '../../shared/token-panel/token-panel';
import { TokensApi } from '../../shared/tokens-api';

/** The group of variables this page tunes (tokens.json). */
export const HIGHLIGHTS = 'highlights';

/**
 * The highlights of Liquid Glass, tuned over glass (lenzi, 2026-12-01: "vorrei che questi nel mezzo fossero più fini,
 * così sono troppo spessi, ma ci siamo quasi, fammi una pagina che facciamo il fine tuning di questi highlight"): tiles
 * like the overview's over the overview's blobs, and beside them the line's variables, each with its slider. Every glass
 * reads its line from the variables, so a change shows at once, here and on every page of the catalog; the admin saves
 * them into the kit, a visitor tries them until the page is loaded again.
 */
@Component({
  selector: 'app-highlights-page',
  imports: [
    LenziBento,
    LenziBentoTile,
    LenziFigure,
    LenziFigureGrid,
    LenziGlassPage,
    LenziGlassSearch,
    LenziGlassSegmented,
    LenziGlassSlider,
    LenziGlassSwitch,
    LenziStatusMessage,
    MatButtonModule,
    MatIconModule,
    RouterLink,
    TokenPanel,
  ],
  templateUrl: './highlights-page.html',
  styleUrl: './highlights-page.css',
})
export class HighlightsPage {
  private readonly api = inject(TokensApi);
  private readonly live = inject(LiveTokens);
  protected readonly server = inject(KitServer);
  private readonly density = screenDensity(inject(DOCUMENT));

  protected readonly tokens = rxResource({ stream: () => this.api.load() });
  protected readonly failure = computed(() => (this.tokens.error() ? couldNotLoad('the highlights', this.tokens.error()) : null));
  /** The line's variables, as the kit has them now. */
  protected readonly groups = computed(() => (this.tokens.hasValue() ? this.tokens.value().groups.filter((group) => group.id === HIGHLIGHTS) : []));

  /**
   * This screen, and how wide the line is on it now (the variables as they are tried here, else the kit's): at work
   * lenzi's screen is of density 1, at home of 2, and each has its width.
   */
  protected readonly screen = computed(() => {
    const tried = this.live.overrides();
    const kit = this.groups().flatMap((group) => group.tokens);
    const line = lineOf({ getPropertyValue: (name: string) => tried[name] ?? kit.find((token) => token.name === name)?.value ?? '' });
    return { density: String(+this.density.toFixed(2)), width: String(+lineWidth(line, this.density).toFixed(2)) };
  });

  // The tiles' own state, as on the overview: the kit's controls, live.
  protected readonly glass = signal(true);
  protected readonly period = signal('week');
  protected readonly periods: readonly LenziGlassOption<string>[] = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ];
  protected readonly strength = signal(60);
}
