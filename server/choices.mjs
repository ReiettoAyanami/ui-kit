// The designs lenzi chose on the mockups (lenzi, 2026-12-11: "quando mi fai i mockup ogni volta voglio un tasto che
// automaticamente di conferma il design che voglio"): for each mockup page, the proposal confirmed with its button,
// by its key and its name, and when. Everyone reads them (the page marks the chosen one), the admin chooses; Claude
// reads the file to know what was chosen. A page has one choice at a time: a new one replaces it, none takes it away.
// Kept in one JSON file (Docker: on the volume). A plain Node module, no dependencies.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** How many pages may have a choice. */
export const CHOICE_LIMITS = { pages: 200, name: 120 };

const PAGE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;
const OPTION = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;

const record = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : null);
const isPageKey = (key) => typeof key === 'string' && PAGE.test(key) && !key.includes('..') && !key.endsWith('/');
const isName = (name) => typeof name === 'string' && name.trim() !== '' && name.length <= CHOICE_LIMITS.name;

/** A choice as it is kept, or undefined when it is not one. */
function choiceOf(value) {
  const body = record(value);
  if (!body || typeof body.option !== 'string' || !OPTION.test(body.option) || !isName(body.name)) return undefined;
  if (typeof body.at !== 'string' || Number.isNaN(Date.parse(body.at))) return undefined;
  return { option: body.option, name: body.name.trim(), at: body.at };
}

/**
 * @param {string | null} [path] where the choices are kept; null: only while the server runs
 * @param {() => Date} [now]
 */
export async function createChoices(path = null, now = () => new Date()) {
  /** @type {Record<string, { option: string, name: string, at: string }>} */
  let pages = {};
  if (path) {
    const stored = await readFile(path, 'utf8').then(JSON.parse).catch(() => null);
    for (const [key, value] of Object.entries(record(stored?.pages) ?? {})) {
      const choice = choiceOf(value);
      if (isPageKey(key) && choice) pages[key] = choice;
    }
  }

  async function store() {
    if (!path) return;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${JSON.stringify({ pages }, null, 2)}\n`);
  }

  return {
    /** Every page's choice, by page. */
    all: () => pages,

    /**
     * What is wrong with a choice, or null. An option of null takes the page's choice away.
     * @param {(key: string) => boolean} exists whether the catalog has this page (every key, without its list)
     */
    invalid(page, option, name, exists = () => true) {
      if (!isPageKey(page) || !exists(page)) return `Not a page of the catalog: /${page}`;
      if (option === null) return null;
      if (typeof option !== 'string' || !OPTION.test(option)) return 'The option is its key: letters, digits, "-" and "_", 40 at most.';
      if (!isName(name)) return `The option's name, ${CHOICE_LIMITS.name} characters at most.`;
      if (!(page in pages) && Object.keys(pages).length >= CHOICE_LIMITS.pages) return `${CHOICE_LIMITS.pages} pages at most have a choice.`;
      return null;
    },

    /** Keeps a page's choice (checked with `invalid` first), or takes it away; gives every page's back. */
    async set(page, option, name) {
      if (option === null) {
        const { [page]: _gone, ...rest } = pages;
        pages = rest;
      } else {
        pages = { ...pages, [page]: { option, name: name.trim(), at: now().toISOString() } };
      }
      await store();
      return pages;
    },
  };
}
