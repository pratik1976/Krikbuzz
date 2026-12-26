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

const signup = async () => {
  const r = await post('/auth/signup', {
    email: `t${Date.now()}${Math.random().toString(36).slice(2)}@test.com`,
    password: 'secret123', name: 'Tester',
  });
  return (await r.json()).token;
};

test('predictions: validation, duplicates and locking', async () => {
  const token = await signup();
  const { innings, balls } = await (await fetch(base + '/matches/demo/score')).json();
  const p = (body, t) => post('/matches/demo/predictions', body, t);
  assert.equal((await p({ innings, over: 20, bucket: '0-5' })).status, 401);
  assert.equal((await p({ innings, over: 20, bucket: 'abc' }, token)).status, 400);
  assert.equal((await p({ innings, over: 20, bucket: '0-5' }, token)).status, 201);
  assert.equal((await p({ innings, over: 20, bucket: '6-10' }, token)).status, 409);
  const last = balls.at(-1);
  if (last) assert.equal((await p({ innings: last.innings, over: last.over_no, bucket: '0-5' }, token)).status, 423);
});

test('leaderboard', async () => {
  const body = await (await fetch(base + '/matches/demo/leaderboard')).json();
  assert.ok(Array.isArray(body.leaderboard));
});

test('chat: moderation and rate limit', async () => {
  const token = await signup();
  const c = (text) => post('/matches/demo/chat', { text }, token);
  assert.equal((await post('/matches/demo/chat', { text: 'hi' })).status, 401);
  assert.equal((await c('What a mishit!')).status, 201);
  assert.equal((await c('you bastard')).status, 422);
  const statuses = [];
  for (let i = 0; i < 5; i++) statuses.push((await c(`Nice over ${i}`)).status);
  assert.ok(statuses.includes(429), `expected a 429, got ${statuses}`);
});

test('ask the match', async () => {
  assert.equal((await post('/matches/demo/ask', {})).status, 400);
  const ok = await post('/matches/demo/ask', { question: 'Who is the top scorer?' });
  assert.equal(ok.status, 200);
  assert.equal(typeof (await ok.json()).answer, 'string');
  const refused = await (await post('/matches/demo/ask', { question: 'What is the weather in Mumbai?' })).json();
  assert.match(refused.answer, /only answer/);
});

test('push subscription validation', async () => {
  assert.equal((await post('/matches/demo/push/subscribe', { subscription: {} })).status, 400);
  const sub = { endpoint: `https://example.com/push/${Date.now()}`, keys: { p256dh: 'a', auth: 'b' } };
  assert.equal((await post('/matches/demo/push/subscribe', { subscription: sub })).status, 201);
  assert.equal((await post('/push/unsubscribe', { endpoint: sub.endpoint })).status, 200);
});