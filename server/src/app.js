import express from 'express';
import cors from 'cors';
import { auth, requireAuth, requireRole } from './auth.js';
import { db } from './db.js';

export const app = express();
app.use(cors());
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', auth);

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

// The role check works now; the simulator logic comes in step 2.
app.post('/api/matches/:id/simulate', requireAuth, requireRole('admin'), (req, res) =>
  res.status(501).json({ error: 'Simulator not built yet' }));

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status ?? 500).json({ error: err.status ? 'Bad request' : 'Something went wrong' });
});