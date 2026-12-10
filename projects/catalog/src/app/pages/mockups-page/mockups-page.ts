import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LenziBento, LenziBentoTile } from '@lenzi/ui-kit';

import { PublicPages } from '../../shared/public-pages';
import { SITE, SiteEntry } from '../../site-map';

/**
 * The mockups, a section of the catalog (lenzi, 2026-12-10: "Fai magari una sezione mockups"; "prima mettile pubbliche
 * poi quando te lo dico, te lo metti privato"): each a tile, its name and what it tries, leading to it; the private ones
 * for the admin only. The list is the site map's mockups: a new one there is here by itself.
 */
@Component({
  selector: 'app-mockups-page',
  imports: [LenziBento, LenziBentoTile, RouterLink],
  templateUrl: './mockups-page.html',
  styleUrl: './mockups-page.css',
})
export class MockupsPage {
  private readonly publicPages = inject(PublicPages);
  private readonly all = (SITE as readonly SiteEntry[])
    .filter((entry) => entry.mockup !== undefined)
    .map((entry) => ({ key: entry.path, link: `/${entry.path}`, title: entry.title, about: entry.mockup! }));
  /** The ones whoever is looking may open. */
  protected readonly mockups = computed(() => this.all.filter((mockup) => this.publicPages.shows(mockup.key)));
}
