import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATABASE_URL ??= 'postgres://unused@localhost/unused';
const { buildOriginMatcher } = await import('../src/app.js');

test('CORS: orígenes exactos y comodín de subdominio', () => {
  const ok = buildOriginMatcher(['http://localhost:3000', 'https://*-equipo.vercel.app']);
  assert.equal(ok('http://localhost:3000'), true);
  assert.equal(ok('https://mi-app-git-main-equipo.vercel.app'), true);
  assert.equal(ok('https://evil.com'), false);
  assert.equal(ok('https://x-equipo.vercel.app.evil.com'), false);
});
