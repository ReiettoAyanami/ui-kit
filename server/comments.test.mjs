import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createComments } from './comments.mjs';
import { buildServer } from './server.mjs';

const ADMIN = { adminUser: 'lenzi', adminPassword: 'correct horse' };

async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), 'kit-comments-'));
  const sitePagesPath = join(dir, 'site-pages.json');
  await writeFile(
    sitePagesPath,
    JSON.stringify({ pages: [{ key: '', title: 'ui-kit', always: true, resources: [] }, { key: 'spowk-recent', title: 'Spowk recently played', always: false, resources: [] }] }),
  );
  return { path: join(dir, 'data', 'comments.json'), options: { ...ADMIN, sitePagesPath, pagesPath: join(dir, 'data', 'pages.json'), commentsPath: join(dir, 'data', 'comments.json') } };
}

test('keeps a note a proposal, in its file; an empty one takes it away', async () => {
  const { path } = await scratch();
  const comments = await createComments(path, () => new Date('2026-12-11T20:00:00Z'));
  await comments.set('spowk-recent', 'hero', 'A · Hero', 'the lists a bit wider');
  await comments.set('spowk-recent', 'table', 'B · Table', 'too dense');
  const again = await createComments(path);
  assert.deepEqual(again.all()['spowk-recent'].hero, { text: 'the lists a bit wider', name: 'A · Hero', at: '2026-12-11T20:00:00.000Z' });
  await again.set('spowk-recent', 'hero', 'A · Hero', '  ');
  assert.deepEqual(Object.keys(again.all()['spowk-recent']), ['table']);
  await again.set('spowk-recent', 'table', 'B · Table', '');
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), { pages: {} });
});

test('only the admin reads and writes the notes; what is not a page is refused', async () => {
  const { options } = await scratch();
  const app = await buildServer(options);
  const note = { page: 'spowk-recent', option: 'hero', name: 'A · Hero', text: 'more air' };
  assert.equal((await app.inject({ method: 'GET', url: '/api/comments' })).statusCode, 401);
  assert.equal((await app.inject({ method: 'PUT', url: '/api/comments', payload: note })).statusCode, 401);
  const answer = await app.inject({ method: 'POST', url: '/api/session', payload: { user: 'lenzi', password: 'correct horse' } });
  const headers = { cookie: answer.headers['set-cookie'].split(';')[0] };
  assert.equal((await app.inject({ method: 'PUT', url: '/api/comments', headers, payload: note })).json().pages['spowk-recent'].hero.text, 'more air');
  assert.equal((await app.inject({ method: 'GET', url: '/api/comments', headers })).json().pages['spowk-recent'].hero.text, 'more air');
  const wrong = await app.inject({ method: 'PUT', url: '/api/comments', headers, payload: { ...note, page: 'nowhere' } });
  assert.equal(wrong.statusCode, 400);
  assert.equal(wrong.json().type, 'urn:ui-kit:problem:invalid-comment');
  assert.equal((await app.inject({ method: 'PUT', url: '/api/comments', headers, payload: { ...note, text: 'x'.repeat(4001) } })).statusCode, 400);
});
