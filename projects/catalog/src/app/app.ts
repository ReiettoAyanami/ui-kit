import { Component, DOCUMENT, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LenziAppShell, LenziNavEntry, LenziNavList, LenziVersionLabel } from '@lenzi/ui-kit';

import kitPackage from '../../../kit/package.json';
import { LiveTokens } from './shared/live-tokens';
import { PageBackground } from './shared/page-background/page-background';
import { PublicPages } from './shared/public-pages';
import { LenziGlassTabBar } from '@lenzi/ui-kit/backgrounds';

/**
 * The catalog of the kit, built with the kit: its shell and drawer, its version in the corner. The
 * drawer holds links only: the pages of the catalog (the ones whoever is looking may see), the
 * components are listed on their own page. Behind every page its background (PageBackground), the one the
 * admin chose for it.
 */
@Component({
  selector: 'app-root',
  imports: [LenziAppShell, LenziGlassTabBar, LenziNavList, LenziVersionLabel, PageBackground, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly version = kitPackage.version;

  private readonly publicPages = inject(PublicPages);

  /**
   * A scene framed in another page (a card of the gallery, a site's background) is the scene alone: no version in
   * its corner.
   */
  protected readonly framedScene = (() => {
    const view = inject(DOCUMENT).defaultView;
    return !!view && view.parent !== view && /\/scene\/?$/.test(view.location.pathname);
  })();

  private readonly everyPage: LenziNavEntry[] = [
    { label: 'Overview', icon: 'home', link: '/' },
    { label: 'Components', icon: 'widgets', link: '/components' },
    { label: 'Scenes', icon: 'landscape', link: '/scenes' },
    { label: 'Rules', icon: 'rule', link: '/rules' },
    { label: 'AI rules', icon: 'smart_toy', link: '/ai-rules' },
    { label: 'Variables', icon: 'tune', link: '/variables' },
    // the highlights of Liquid Glass, tuned over glass (lenzi, 2026-12-01: "fammi una pagina che facciamo il fine tuning di
    // questi highlight"; 2026-12-02, reached only from a link in Variables: "ridammi la pagina per gli highlights")
    { label: 'Highlights', icon: 'flare', link: '/highlights' },
    { label: 'Libraries', icon: 'inventory_2', link: '/libraries' },
    { label: 'History', icon: 'history', link: '/history' },
    // the mockups, the admin's only (lenzi, 2026-12-10: "rendili disponibili con un tasto nella barra laterale solo per
    // gli admin")
    { label: 'Mockups', icon: 'science', link: '/mockups' },
  ];

  /** The pages whoever is looking may see (the admin chooses what the public sees, on the Admin page). */
  protected readonly pages = computed(() => this.everyPage.filter((page) => this.publicPages.shows(String(page.link).replace(/^\//, ''))));

  /** Apart from the pages: where the one admin signs in to change the kit. */
  protected readonly bottom: LenziNavEntry[] = [{ label: 'Admin', icon: 'admin_panel_settings', link: '/admin' }];

  constructor() {
    // The variables changed and not saved yet apply from the first page.
    inject(LiveTokens);
  }
}
