import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { db, initDb } from '../src/db.js';

let server, base;
before(async () => {
  await initDb();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await db.end(); });

const post = (path, body, token) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
  body: JSON.stringify(body),
});

test('health', async () => {
  assert.deepEqual(await (await fetch(base + '/health')).json(), { status: 'ok' });
});

test('signup, login and role checks', async () => {
  const user = { email: `fan${Date.now()}@test.com`, password: 'secret123', name: 'Fan', role: 'admin' };
  assert.equal((await post('/auth/signup', user)).status, 201);
  assert.equal((await post('/auth/signup', user)).status, 409);
  assert.equal((await post('/auth/login', { ...user, password: 'nope' })).status, 401);
  const { token, user: saved } = await (await post('/auth/login', user)).json();
  assert.equal(saved.role, 'fan');
  assert.equal((await post('/matches/demo/simulate', {})).status, 401);
  assert.equal((await post('/matches/demo/simulate', {}, token)).status, 403);
});

test('balls replay endpoint', async () => {
  const body = await (await fetch(base + '/matches/demo/balls?since=0')).json();
  assert.ok(Array.isArray(body.balls));
});