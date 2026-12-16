// Spowk's titles are never cut with "…" (lenzi, 2026-12-15: "la cosa di titoli troppo lunghi"): they are LenziMarquee
// lines, so no CSS rule of a title cuts them (no text-overflow, no line-clamp, no overflow: hidden on a title). Run by
// `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const FILES = [
  'projects/kit/media/src/media-card/media-card.css',
  'projects/catalog/src/app/pages/spowk-home-full-page/spowk-home-full-page.css',
];

/** Every rule of a CSS file: its selector and its body (nested rules, as in @container, flattened). */
function rules(css) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({ selector: match[1].trim(), body: match[2] }));
}

test('no rule of a Spowk title cuts it: no "…", no line clamp, nothing hidden', async () => {
  for (const file of FILES) {
    const css = await readFile(join(ROOT, file), 'utf8');
    const titles = rules(css).filter((rule) => /\.(hero-)?title\b/.test(rule.selector));
    assert.ok(titles.length > 0, `${file}: its title rules`);
    for (const rule of titles) {
      assert.doesNotMatch(rule.body, /text-overflow|line-clamp|overflow\s*:\s*hidden/, `${file}: ${rule.selector} cuts its title`);
    }
  }
});
