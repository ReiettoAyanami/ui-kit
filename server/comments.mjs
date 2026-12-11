// lenzi's notes on the mockups' proposals (lenzi, 2026-12-11: "prima che scelgo fammi commentare i design con una
// textbox", "Nella pagina le textbox"): a text a proposal, written under it on its page. Only the admin reads and
// writes them (notes to Claude, not part of the page); Claude reads the file to know what lenzi thinks of each design.
// An empty text takes the note away. Kept in one JSON file (Docker: on the volume). A plain Node module.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** How long a note may be, and how many there may be. */
export const COMMENT_LIMITS = { text: 4000, notes: 1000 };

const PAGE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;
const OPTION = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;

const record = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : null);
const isPageKey = (key) => typeof key === 'string' && PAGE.test(key) && !key.includes('..') && !key.endsWith('/');

/** A note as it is kept, or undefined when it is not one. */
function noteOf(value) {
  const body = record(value);
  if (!body || typeof body.text !== 'string' || body.text.trim() === '' || body.text.length > COMMENT_LIMITS.text) return undefined;
  if (typeof body.name !== 'string' || typeof body.at !== 'string' || Number.isNaN(Date.parse(body.at))) return undefined;
  return { text: body.text, name: body.name, at: body.at };
}

/**
 * @param {string | null} [path] where the notes are kept; null: only while the server runs
 * @param {() => Date} [now]
 */
export async function createComments(path = null, now = () => new Date()) {
  /** @type {Record<string, Record<string, { text: string, name: string, at: string }>>} */
  let pages = {};
  if (path) {
    const stored = await readFile(path, 'utf8').then(JSON.parse).catch(() => null);
    for (const [key, options] of Object.entries(record(stored?.pages) ?? {})) {
      if (!isPageKey(key)) continue;
      for (const [option, value] of Object.entries(record(options) ?? {})) {
        const note = noteOf(value);
        if (OPTION.test(option) && note) pages[key] = { ...pages[key], [option]: note };
      }
    }
  }
  const count = () => Object.values(pages).reduce((sum, options) => sum + Object.keys(options).length, 0);

  async function store() {
    if (!path) return;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${JSON.stringify({ pages }, null, 2)}\n`);
  }

  return {
    /** Every note, by page, then by proposal. */
    all: () => pages,

    /**
     * What is wrong with a note, or null.
     * @param {(key: string) => boolean} exists whether the catalog has this page
     */
    invalid(page, option, name, text, exists = () => true) {
      if (!isPageKey(page) || !exists(page)) return `Not a page of the catalog: /${page}`;
      if (typeof option !== 'string' || !OPTION.test(option)) return 'The option is its key: letters, digits, "-" and "_", 40 at most.';
      if (typeof name !== 'string' || name.length > 120) return "The option's name, 120 characters at most.";
      if (typeof text !== 'string' || text.length > COMMENT_LIMITS.text) return `A note, ${COMMENT_LIMITS.text} characters at most.`;
      if (text.trim() !== '' && !pages[page]?.[option] && count() >= COMMENT_LIMITS.notes) return `${COMMENT_LIMITS.notes} notes at most.`;
      return null;
    },

    /** Keeps a proposal's note (checked with `invalid` first); an empty one takes it away. Gives every note back. */
    async set(page, option, name, text) {
      const { [option]: _gone, ...others } = pages[page] ?? {};
      if (text.trim() === '') {
        const { [page]: _page, ...rest } = pages;
        pages = Object.keys(others).length ? { ...rest, [page]: others } : rest;
      } else {
        pages = { ...pages, [page]: { ...others, [option]: { text, name: name.trim(), at: now().toISOString() } } };
      }
      await store();
      return pages;
    },
  };
}
