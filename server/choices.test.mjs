import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createChoices } from './choices.mjs';
import { buildServer } from './server.mjs';

const ADMIN = { adminUser: 'lenzi', adminPassword: 'correct horse' };

/** A folder of its own, with the catalog's pages as its build writes them. */
async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), 'kit-choices-'));
  const sitePagesPath = join(dir, 'site-pages.json');
  await writeFile(
    sitePagesPath,
    JSON.stringify({
      pages: [
        { key: '', title: 'ui-kit', always: true, resources: [] },
        { key: 'player-spacing', title: 'Player spacing', always: false, resources: [] },
        { key: 'home-frost', title: 'Home frost', always: false, resources: [] },
      ],
    }),
  );
  return {
    path: join(dir, 'data', 'choices.json'),
    options: { ...ADMIN, sitePagesPath, pagesPath: join(dir, 'data', 'pages.json'), choicesPath: join(dir, 'data', 'choices.json') },
  };
}

async function signIn(app) {
  const answer = await app.inject({ method: 'POST', url: '/api/session', payload: { user: 'lenzi', password: 'correct horse' } });
  return { cookie: answer.headers['set-cookie'].split(';')[0] };
}

test('keeps one choice a page, in its file, with when; a new one replaces it, none takes it away', async () => {
  const { path } = await scratch();
  const choices = await createChoices(path, () => new Date('2026-12-11T18:00:00Z'));
  assert.deepEqual(choices.all(), {});
  await choices.set('player-spacing', 'h', 'H · Two lines');
  await choices.set('home-frost', 'plain', ' Plain blur ');
  await choices.set('player-spacing', 'h2', 'H2 · Calmer');
  const again = await createChoices(path);
  assert.deepEqual(again.all(), {
    'player-spacing': { option: 'h2', name: 'H2 · Calmer', at: '2026-12-11T18:00:00.000Z' },
    'home-frost': { option: 'plain', name: 'Plain blur', at: '2026-12-11T18:00:00.000Z' },
  });
  await again.set('home-frost', null);
  assert.deepEqual(Object.keys(JSON.parse(await readFile(path, 'utf8')).pages), ['player-spacing']);

  // what is not a choice is dropped when read again
  await writeFile(path, JSON.stringify({ pages: { 'player-spacing': { option: 'h' }, '../x': { option: 'h', name: 'H', at: '2026-12-11T18:00:00Z' } } }));
  assert.deepEqual((await createChoices(path)).all(), {});
});

test('everyone reads the choices, a hidden page\'s only the admin; only the admin chooses', async () => {
  const { options } = await scratch();
  const app = await buildServer(options);
  assert.deepEqual((await app.inject({ method: 'GET', url: '/api/choices' })).json(), { pages: {} });

  const choice = { page: 'player-spacing', option: 'h', name: 'H · Two lines' };
  assert.equal((await app.inject({ method: 'PUT', url: '/api/choices', payload: choice })).statusCode, 401);

  const headers = await signIn(app);
  const saved = await app.inject({ method: 'PUT', url: '/api/choices', headers, payload: choice });
  assert.equal(saved.statusCode, 200);
  assert.equal(saved.json().pages['player-spacing'].option, 'h');
  assert.equal((await app.inject({ method: 'GET', url: '/api/choices' })).json().pages['player-spacing'].name, 'H · Two lines');

  await app.inject({ method: 'PUT', url: '/api/pages', headers, payload: { hidden: ['player-spacing'] } });
  assert.equal('player-spacing' in (await app.inject({ method: 'GET', url: '/api/choices' })).json().pages, false);
  assert.equal('player-spacing' in (await app.inject({ method: 'GET', url: '/api/choices', headers })).json().pages, true);

  // kept across a restart; taken away with no option
  const later = await buildServer(options);
  const again = await signIn(later);
  assert.equal((await later.inject({ method: 'GET', url: '/api/choices', headers: again })).json().pages['player-spacing'].option, 'h');
  await later.inject({ method: 'PUT', url: '/api/choices', headers: again, payload: { page: 'player-spacing', option: null } });
  assert.deepEqual((await later.inject({ method: 'GET', url: '/api/choices', headers: again })).json(), { pages: {} });
});

test('what is not a page, or not an option, is refused in the API\'s words', async () => {
  const { options } = await scratch();
  const app = await buildServer(options);
  const headers = await signIn(app);
  const put = (payload) => app.inject({ method: 'PUT', url: '/api/choices', headers, payload });
  for (const [payload, words] of [
    [{ page: 'nowhere', option: 'h', name: 'H' }, /Not a page/],
    [{ page: '../admin', option: 'h', name: 'H' }, /Not a page/],
    [{ page: 'player-spacing', option: 'H two!', name: 'H' }, /The option is its key/],
    [{ page: 'player-spacing', option: 'h', name: '   ' }, /name/],
    [{ page: 'player-spacing', option: 'h', name: 'x'.repeat(121) }, /name/],
  ]) {
    const answer = await put(payload);
    assert.equal(answer.statusCode, 400, JSON.stringify(payload));
    assert.equal(answer.json().type, 'urn:ui-kit:problem:invalid-choice');
    assert.match(answer.json().detail, words);
  }
  assert.equal((await put({ page: 'player-spacing' })).statusCode, 400);
});
