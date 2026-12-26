import { Router } from 'express';
import * as webpushModule from 'web-push';
import { db } from './db.js';
import { events } from './events.js';
import { requireMatch } from './http.js';
import { isLeader } from './bus.js';

const webpush = webpushModule.default ?? webpushModule;

export const push = Router();

const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
const enabled = Boolean(pub && priv);
if (enabled) {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', pub, priv);
}

push.get('/push/key', (req, res) =>
  enabled
    ? res.json({ publicKey: pub })
    : res.status(503).json({ error: 'Push notifications are not set up' }));

push.post('/matches/:id/push/subscribe', requireMatch, async (req, res) => {
  const sub = req.body?.subscription;
  if (typeof sub?.endpoint !== 'string' || !sub.endpoint.startsWith('https://')
      || !sub.keys?.p256dh || !sub.keys?.auth) {
    return res.status(400).json({ error: 'A valid push subscription is required' });
  }
  await db.query(
    `INSERT INTO push_subscriptions (endpoint, match_id, subscription) VALUES ($1,$2,$3)
     ON CONFLICT (endpoint) DO UPDATE SET match_id=$2, subscription=$3`,
    [sub.endpoint, req.params.id, JSON.stringify(sub)]);
  res.status(201).json({ ok: true });
});

push.post('/push/unsubscribe', async (req, res) => {
  if (typeof req.body?.endpoint === 'string') {
    await db.query('DELETE FROM push_subscriptions WHERE endpoint=$1', [req.body.endpoint]);
  }
  res.json({ ok: true });
});

export function startPush() {
  if (!enabled) return console.warn('Push disabled: VAPID keys are not set');

  // Testing only: set PUSH_TEST=fours in .env to notify on every four, not only wickets
  const testFours = process.env.PUSH_TEST === 'fours';
  if (testFours) console.warn('PUSH_TEST is on: notifying on fours as well as wickets');

  events.on('ball', async (ball) => {
    if (!isLeader()) return;
    const isFour = testFours && ball.runs === 4;
    if (!ball.wicket && !isFour) return;
    console.log(`${ball.wicket ? 'Wicket' : 'Four'} at seq ${ball.seq}, sending push...`);

    const payload = JSON.stringify({
      title: ball.wicket ? 'WICKET!' : 'FOUR!',
      body: ball.wicket
        ? `${ball.bowler} gets ${ball.batter}. ${ball.score.runs}/${ball.score.wickets} after ${ball.score.overs} overs.`
        : `${ball.batter} finds the boundary. ${ball.score.runs}/${ball.score.wickets} after ${ball.score.overs} overs.`,
      url: '/',
    });

    try {
      const { rows } = await db.query(
        'SELECT endpoint, subscription FROM push_subscriptions WHERE match_id=$1', [ball.match_id]);
      await Promise.all(rows.map(async (r) => {
        try {
          await webpush.sendNotification(r.subscription, payload, { TTL: 60 });
        } catch (e) {
          console.warn('Push send failed:', e.statusCode, e.body || e.message);
          if (e.statusCode === 404 || e.statusCode === 410) {
            await db.query('DELETE FROM push_subscriptions WHERE endpoint=$1', [r.endpoint]);
          }
        }
      }));
      console.log(`Push sent to ${rows.length} device(s)`);
    } catch (e) { console.error('Push failed:', e.message); }
  });
}