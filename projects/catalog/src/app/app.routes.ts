import { ActivatedRouteSnapshot, Route, Routes, UrlSegment } from '@angular/router';

import { LenziNotFound } from '@lenzi/ui-kit';

import { docById } from './registry';
import { publicPage } from './shared/public-pages';
import { SITE, SiteEntry, SitePath, componentKey } from './site-map';

/** `/frame/<id>` and everything under it (a demo's own links, like the navigation list's): one demo frame. */
function frameMatcher(segments: UrlSegment[]) {
  return segments[0]?.path === 'frame' && segments.length >= 2 ? { consumed: segments, posParams: { id: segments[1]! } } : null;
}

const markdownPage = () => import('./pages/markdown-page/markdown-page').then((m) => m.MarkdownPage);

/**
 * The component of every fixed page of the site map (site-map.ts says which pages exist, their titles
 * and what they read): a page there without its component here does not compile. Every page is lazy.
 */
const PAGES: Record<SitePath, Pick<Route, 'loadComponent' | 'data'>> = {
  '': { loadComponent: () => import('./pages/overview-page/overview-page').then((m) => m.OverviewPage) },
  components: { loadComponent: () => import('./pages/components-page/components-page').then((m) => m.ComponentsPage) },
  scenes: { loadComponent: () => import('./pages/scenes-page/scenes-page').then((m) => m.ScenesPage) },
  'scenes/maker': { loadComponent: () => import('./pages/scene-maker-page/scene-maker-page').then((m) => m.SceneMakerPage) },
  // a scene alone, from its link: no bar, no drawer (a tab, an iframe)
  scene: { loadComponent: () => import('./pages/scene-view-page/scene-view-page').then((m) => m.SceneViewPage), data: { bare: true } },
  rules: { loadComponent: markdownPage, data: { kind: 'rules' } },
  'ai-rules': { loadComponent: markdownPage, data: { kind: 'ai' } },
  variables: { loadComponent: () => import('./pages/variables-page/variables-page').then((m) => m.VariablesPage) },
  highlights: { loadComponent: () => import('./pages/highlights-page/highlights-page').then((m) => m.HighlightsPage) },
  'home-frost': { loadComponent: () => import('./pages/home-frost-page/home-frost-page').then((m) => m.HomeFrostPage) },
  'home-grainy': { loadComponent: () => import('./pages/home-grainy-page/home-grainy-page').then((m) => m.HomeGrainyPage) },
  'lowk-fonts': { loadComponent: () => import('./pages/lowk-fonts-page/lowk-fonts-page').then((m) => m.LowkFontsPage) },
  mockups: { loadComponent: () => import('./pages/mockups-page/mockups-page').then((m) => m.MockupsPage) },
  'player-layouts': { loadComponent: () => import('./pages/player-layouts-page/player-layouts-page').then((m) => m.PlayerLayoutsPage) },
  'menu-open': { loadComponent: () => import('./pages/menu-open-page/menu-open-page').then((m) => m.MenuOpenPage) },
  'player-spacing': { loadComponent: () => import('./pages/player-spacing-page/player-spacing-page').then((m) => m.PlayerSpacingPage) },
  'player-h': { loadComponent: () => import('./pages/player-spacing-page/player-spacing-page').then((m) => m.PlayerSpacingPage), data: { variant: 'h' } },
  'player-wide': { loadComponent: () => import('./pages/player-wide-page/player-wide-page').then((m) => m.PlayerWidePage) },
  'spowk-recent': { loadComponent: () => import('./pages/spowk-home-page/spowk-home-page').then((m) => m.SpowkHomePage), data: { part: 'recent' } },
  'spowk-resume': { loadComponent: () => import('./pages/spowk-home-page/spowk-home-page').then((m) => m.SpowkHomePage), data: { part: 'recent', resumeOnly: true } },
  'spowk-covers': { loadComponent: () => import('./pages/spowk-home-page/spowk-home-page').then((m) => m.SpowkHomePage), data: { part: 'covers' } },
  'spowk-cards': { loadComponent: () => import('./pages/spowk-home-page/spowk-home-page').then((m) => m.SpowkHomePage), data: { part: 'cards' } },
  'spowk-home': { loadComponent: () => import('./pages/spowk-home-full-page/spowk-home-full-page').then((m) => m.SpowkHomeFullPage) },
  'spowk-mosaic': { loadComponent: () => import('./pages/spowk-mosaic-page/spowk-mosaic-page').then((m) => m.SpowkMosaicPage) },
  'spowk-low': { loadComponent: () => import('./pages/spowk-low-page/spowk-low-page').then((m) => m.SpowkLowPage) },
  'spowk-app': { loadComponent: () => import('./pages/spowk-home-full-page/spowk-home-full-page').then((m) => m.SpowkHomeFullPage), data: { only: true } },
  'spowk-colour': { loadComponent: () => import('./pages/spowk-home-full-page/spowk-home-full-page').then((m) => m.SpowkHomeFullPage), data: { only: true } },
  'spowk-crop': { loadComponent: () => import('./pages/spowk-crop-page/spowk-crop-page').then((m) => m.SpowkCropPage) },
  'spowk-strip': { loadComponent: () => import('./pages/spowk-strip-page/spowk-strip-page').then((m) => m.SpowkStripPage) },
  'spowk-fade': { loadComponent: () => import('./pages/spowk-fade-page/spowk-fade-page').then((m) => m.SpowkFadePage) },
  'spowk-frost-cost': { loadComponent: () => import('./pages/spowk-frost-cost-page/spowk-frost-cost-page').then((m) => m.SpowkFrostCostPage) },
  'spowk-small-title': { loadComponent: () => import('./pages/spowk-small-title-page/spowk-small-title-page').then((m) => m.SpowkSmallTitlePage) },
  'spowk-arrows': { loadComponent: () => import('./pages/spowk-arrows-page/spowk-arrows-page').then((m) => m.SpowkArrowsPage) },
  'spowk-desktop': { loadComponent: () => import('./pages/spowk-desktop-page/spowk-desktop-page').then((m) => m.SpowkDesktopPage) },
  'spowk-reveal': { loadComponent: () => import('./pages/spowk-reveal-page/spowk-reveal-page').then((m) => m.SpowkRevealPage) },
  'spowk-fonts': { loadComponent: () => import('./pages/spowk-fonts-page/spowk-fonts-page').then((m) => m.SpowkFontsPage) },
  'player-glass': { loadComponent: () => import('./pages/player-glass-page/player-glass-page').then((m) => m.PlayerGlassPage) },
  'album-palette': { loadComponent: () => import('./pages/album-palette-page/album-palette-page').then((m) => m.AlbumPalettePage) },
  'list-layouts': { loadComponent: () => import('./pages/list-layouts-page/list-layouts-page').then((m) => m.ListLayoutsPage) },
  'marquee': { loadComponent: () => import('./pages/marquee-page/marquee-page').then((m) => m.MarqueePage) },
  'list-lens': { loadComponent: () => import('./pages/list-lens-page/list-lens-page').then((m) => m.ListLensPage) },
  'tab-lens': { loadComponent: () => import('./pages/tab-lens-page/tab-lens-page').then((m) => m.TabLensPage) },
  libraries: { loadComponent: () => import('./pages/libraries-page/libraries-page').then((m) => m.LibrariesPage) },
  history: { loadComponent: () => import('./pages/history-page/history-page').then((m) => m.HistoryPage) },
  admin: { loadComponent: () => import('./pages/admin-page/admin-page').then((m) => m.AdminPage) },
};

/** A route the public may not see does not match (the admin's choice): its address ends at the not-found page. */
const guarded = (route: Route): Route => ({ ...route, canMatch: [publicPage] });

const fixed: Routes = (SITE as readonly SiteEntry[]).map((entry) =>
  guarded({
    path: entry.path,
    title: entry.title,
    ...PAGES[entry.path as SitePath],
    // the Markdown pages read their document from here (a component's input)
    data: { ...PAGES[entry.path as SitePath].data, ...(entry.file ? { file: entry.file } : {}) },
  }),
);

export const routes: Routes = [
  ...fixed,
  // One page per piece of the registry (site-map.ts lists them from it).
  guarded({
    path: 'components/:id',
    title: (route: ActivatedRouteSnapshot) => docById(route.paramMap.get('id') ?? '')?.name ?? 'Not found',
    loadComponent: () => import('./pages/component-page/component-page').then((m) => m.ComponentPage),
  }),
  // A demo alone, for the frame of its component page: the page without the shell around it. It is
  // seen by whoever sees its component's page.
  guarded({
    matcher: frameMatcher,
    data: { bare: true, pageKey: (segments: string[]) => componentKey(segments[1] ?? '') },
    loadComponent: () => import('./pages/frame-page/frame-page').then((m) => m.FramePage),
  }),
  { path: '**', title: 'Not found', component: LenziNotFound, data: { linkLabel: 'Go to the overview', link: '/' } },
];
