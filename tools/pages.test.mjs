// The site map as the server will get it: every page, and files that exist. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { ROOT, loadSitePages } from './load-ts.mjs';

test('the site map lists the fixed pages and one page per piece, with what each reads', async () => {
  const pages = await loadSitePages();
  const keys = pages.map((page) => page.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const key of ['', 'components', 'rules', 'ai-rules', 'variables', 'libraries', 'history', 'admin', 'components/add-button']) {
    assert.ok(keys.includes(key), key || 'the overview');
  }
  // the catalog itself is always public; the documents' pages are the admin's to hide (the highlights', 2026-12-01, too)
  assert.deepEqual(pages.filter((page) => !page.always && !page.admin).map((page) => page.key).sort(), ['ai-rules', 'album-palette', 'highlights', 'history', 'home-frost', 'home-grainy', 'libraries', 'list-layouts', 'list-lens', 'lowk-fonts', 'marquee', 'menu-open', 'mockups', 'player-glass', 'player-h', 'player-layouts', 'player-spacing', 'player-wide', 'rules', 'spowk-app', 'spowk-arrows', 'spowk-cards', 'spowk-colour', 'spowk-covers', 'spowk-crop', 'spowk-desktop', 'spowk-fade', 'spowk-fonts', 'spowk-frost-cost', 'spowk-home', 'spowk-low', 'spowk-mosaic', 'spowk-recent', 'spowk-resume', 'spowk-reveal', 'spowk-small-title', 'spowk-strip', 'tab-lens', 'variables']);
  // the mockups and their list are public (2026-12-10: "prima mettile pubbliche"); a private one is the admin's only
  assert.deepEqual(pages.filter((page) => page.admin).map((page) => page.key), []);
});

test('every file a page reads exists in the kit', async () => {
  for (const page of await loadSitePages()) {
    for (const resource of page.resources) {
      if (resource.startsWith('kit-src/')) assert.ok(existsSync(join(ROOT, 'projects', 'kit', resource.slice('kit-src/'.length))), `${page.key}: ${resource}`);
      else assert.match(resource, /^api\/[a-z]+$/, `${page.key}: ${resource}`);
    }
  }
});

test('hiding a page hides what it holds: no always-public page reads what a hideable page reads', async () => {
  const pages = await loadSitePages();
  const hideable = new Map(pages.filter((page) => !page.always).flatMap((page) => page.resources.map((resource) => [resource, page.key])));
  for (const page of pages.filter((candidate) => candidate.always)) {
    for (const resource of page.resources) assert.ok(!hideable.has(resource), `${page.key} reads ${resource}, which is /${hideable.get(resource)}'s`);
  }
});
