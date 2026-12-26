import express from 'express';
import cors from 'cors';
import { auth, requireAuth, requireRole } from './auth.js';
import { db } from './db.js';
import { nextBall, getScore } from './simulator.js';
import { predictions } from './predictions.js';
import { chat } from './chat.js';
import { ask } from './ask.js';
import { summaries } from './summary.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { push } from './push.js';
import { INSTANCE, isLeader, redisOn } from './bus.js';

export const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/instance', (req, res) =>
  res.json({ instance: INSTANCE.slice(0, 8), leader: isLeader(), redis: redisOn }));
app.use('/api/auth', auth);
app.use('/api', push);

app.get('/api/matches', async (req, res) => {
  const { rows } = await db.query('SELECT id, title FROM matches');
  res.json({ matches: rows });
});

app.get('/api/matches/:id/balls', async (req, res) => {
  const since = Number.parseInt(req.query.since, 10) || 0;
  const { rows } = await db.query(
    'SELECT * FROM balls WHERE match_id=$1 AND seq>$2 ORDER BY seq', [req.params.id, since]);
  res.json({ balls: rows });
});
app.get('/api/matches/:id/score', async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' });
  res.json(await getScore());
});

app.post('/api/matches/:id/simulate', requireAuth, requireRole('admin'), async (req, res) => {
  if (req.params.id !== 'demo') return res.status(404).json({ error: 'Match not found' });
  res.json({ ball: await nextBall() });
});

app.use('/api/matches', predictions, chat, ask, summaries);

// Serve the built React app, if it exists (production)
const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|ws).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status ?? 500).json({ error: err.status ? 'Bad request' : 'Something went wrong' });
});