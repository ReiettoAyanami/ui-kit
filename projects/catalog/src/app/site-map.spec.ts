import { routes } from './app.routes';
import { DOCS } from './registry';
import { SITE, sitePages } from './site-map';

describe('the pages of the catalog', () => {
  const pages = sitePages(DOCS);
  const keys = pages.map((page) => page.key);

  it('are the fixed ones and one per piece of the registry, each once', () => {
    expect(keys).toEqual(expect.arrayContaining(['', 'components', 'rules', 'ai-rules', 'variables', 'libraries', 'history', 'admin']));
    for (const doc of DOCS) expect(keys).toContain(`components/${doc.id}`);
    expect(pages).toHaveLength(SITE.length + DOCS.length);
    expect(new Set(keys).size).toBe(keys.length);
    expect(pages.find((page) => page.key === 'rules')).toEqual({ key: 'rules', title: 'Rules', always: false, resources: ['kit-src/RULES.md'], admin: false });
  });

  it('the catalog itself is always public: the overview, the components, each piece; so is the Admin page', () => {
    const toggled = pages.filter((page) => !page.always && !page.admin).map((page) => page.key);
    // the highlights' page (2026-12-01) is the admin's to hide, as the variables' it tunes
    expect(toggled.sort()).toEqual(['ai-rules', 'album-palette', 'highlights', 'history', 'home-frost', 'home-grainy', 'libraries', 'list-layouts', 'list-lens', 'lowk-fonts', 'marquee', 'menu-open', 'mockups', 'player-glass', 'player-h', 'player-layouts', 'player-spacing', 'player-wide', 'rules', 'spowk-app', 'spowk-arrows', 'spowk-cards', 'spowk-colour', 'spowk-covers', 'spowk-crop', 'spowk-desktop', 'spowk-fade', 'spowk-fonts', 'spowk-frost-cost', 'spowk-home', 'spowk-low', 'spowk-mosaic', 'spowk-recent', 'spowk-resume', 'spowk-reveal', 'spowk-small-title', 'spowk-strip', 'tab-lens', 'variables']);
    // the mockups and their list are public, the admin's to hide (2026-12-10: "prima mettile pubbliche"); none private yet
    const adminOnly = pages.filter((page) => page.admin).map((page) => page.key);
    expect(adminOnly).toEqual([]);
    expect(pages.filter((page) => page.admin).every((page) => !page.always)).toBe(true);
    const addButton = pages.find((page) => page.key === 'components/add-button')!;
    expect(addButton.always).toBe(true);
    expect(addButton.resources).toContain('kit-src/src/lib/add-button/README.md');
  });

  it('a mockup is public, as the pages the admin may hide, until lenzi makes it private: then the admin’s only', () => {
    const [open, closed] = sitePages([], [
      { path: 'open-mockup', title: 'Open', mockup: 'Public.' },
      { path: 'closed-mockup', title: 'Closed', mockup: 'Private.', private: true },
    ]);
    expect(open).toMatchObject({ key: 'open-mockup', always: false, admin: false });
    expect(closed).toMatchObject({ key: 'closed-mockup', always: false, admin: true });
  });

  it('every fixed page is a route with its title, and every route but the not-found page asks who is looking', () => {
    for (const entry of SITE) {
      const route = routes.find((candidate) => candidate.path === entry.path);
      expect(route?.title, entry.path).toBe(entry.title);
      expect(route?.loadComponent, entry.path).toBeTypeOf('function');
    }
    for (const route of routes) expect(!!route.canMatch?.length, String(route.path ?? 'frame')).toBe(route.path !== '**');
  });
});
