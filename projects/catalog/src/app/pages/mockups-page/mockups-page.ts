import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LenziBento, LenziBentoTile } from '@lenzi/ui-kit';

import { SITE, SiteEntry } from '../../site-map';

/**
 * The mockups, the admin's only (lenzi, 2026-12-10: "Tieni i mockup nella pagina e rendili disponibili con un tasto
 * nella barra laterale solo per gli admin"): each a tile, its name and what it tries, leading to it. The list is the
 * site map's mockups: a new one there is here by itself.
 */
@Component({
  selector: 'app-mockups-page',
  imports: [LenziBento, LenziBentoTile, RouterLink],
  templateUrl: './mockups-page.html',
  styleUrl: './mockups-page.css',
})
export class MockupsPage {
  protected readonly mockups = (SITE as readonly SiteEntry[])
    .filter((entry) => entry.mockup !== undefined)
    .map((entry) => ({ link: `/${entry.path}`, title: entry.title, about: entry.mockup! }));
}
