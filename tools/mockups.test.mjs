// Every mockup has a "Choose this" on its proposals (lenzi, 2026-12-11: "quando mi fai i mockup ogni volta voglio un
// tasto che automaticamente di conferma il design che voglio"): its page's template uses <app-choose-button>, which
// keeps the choice on the server (.kit/choices.json). The mockups made before that day are listed apart, until one
// is taken up again. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import { CATALOG_APP, loadTs } from './load-ts.mjs';

/** The mockups made before the rule: they may still go without it. A page taken up again leaves this list. */
const BEFORE_THE_RULE = new Set(['tab-lens', 'list-lens', 'list-layouts', 'home-frost', 'home-grainy', 'lowk-fonts', 'player-layouts', 'menu-open', 'player-glass']);

/** The page's templates: its folder's .html files, from its route's import in app.routes.ts. */
async function templates(routes, key) {
  const route = routes.match(new RegExp(`'${key}': \\{ loadComponent: \\(\\) => import\\('\\./pages/([^/']+)/`));
  assert.ok(route, `/${key} has no page of its own in app.routes.ts`);
  const folder = join(CATALOG_APP, 'pages', route[1]);
  const files = (await readdir(folder)).filter((file) => file.endsWith('.html'));
  return Promise.all(files.map((file) => readFile(join(folder, file), 'utf8')));
}

test('every mockup has a "Choose this" on its proposals', async () => {
  const { SITE } = await loadTs(join(CATALOG_APP, 'site-map.ts'));
  const routes = await readFile(join(CATALOG_APP, 'app.routes.ts'), 'utf8');
  const mockups = SITE.filter((entry) => entry.mockup).map((entry) => entry.path);
  assert.ok(mockups.includes('player-spacing'));
  for (const key of mockups) {
    if (BEFORE_THE_RULE.has(key)) continue;
    const html = (await templates(routes, key)).join('\n');
    assert.match(html, /<app-choose-button\b/, `/${key}: a mockup's proposals each have <app-choose-button page="${key}" …> (the rule of 2026-12-11)`);
    // its own page named, or bound (a page in two modes: Player spacing and Player H)
    assert.match(html, new RegExp(`page="${key}"|\\[page\\]=`), `/${key}: its <app-choose-button> names its own page`);
  }
  for (const key of BEFORE_THE_RULE) assert.ok(mockups.includes(key), `${key} is not a mockup any more: take it out of BEFORE_THE_RULE`);
});
