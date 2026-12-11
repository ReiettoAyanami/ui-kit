// The image has every module the server imports (2026-12-11: server/comments.mjs was left out of the Dockerfile's COPY,
// and the container on kit.lenzi.dev would not start).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

test('the Dockerfile copies every module of the server', async () => {
  const dockerfile = await readFile(new URL('../Dockerfile', import.meta.url), 'utf8');
  const copied = new Set(
    dockerfile
      .split('\n')
      .filter((line) => line.startsWith('COPY server/'))
      .flatMap((line) => line.split(/\s+/).slice(1, -1)),
  );
  const modules = (await readdir(new URL('../server/', import.meta.url))).filter((name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs'));
  for (const name of modules) assert.ok(copied.has(`server/${name}`), `the Dockerfile does not copy server/${name}`);
});
