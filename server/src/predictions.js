import { Router } from 'express';
import { db } from './db.js';
import { events } from './events.js';
import { requireAuth } from './auth.js';
import { requireMatch } from './http.js';
import { BUCKETS, bucketOf, pointsFor } from './score.js';

export const predictions = Router();

async function lastBall(matchId) {
  const { rows } = await db.query(
    'SELECT cycle, innings, over_no FROM balls WHERE match_id=$1 ORDER BY seq DESC LIMIT 1', [matchId]);
  return rows[0] ?? { cycle: 1, innings: 1, over_no: 0 };
}

function nextOver(last) {
  const over = last.over_no + 1;
  return over > 20 && last.innings === 1 ? { innings: 2, over: 1 } : { innings: last.innings, over };
}

predictions.post('/:id/predictions', requireAuth, requireMatch, async (req, res) => {
  const innings = Number(req.body?.innings), over = Number(req.body?.over);
  const bucket = req.body?.bucket;
  if (![1, 2].includes(innings) || !Number.isInteger(over) || over < 1 || over > 20
      || !BUCKETS.includes(bucket)) {
    return res.status(400).json({ error: 'innings (1 or 2), over (1-20) and bucket (0-5, 6-10, 11+) are required' });
  }
  const last = await lastBall(req.params.id);
  const started = innings < last.innings || (await db.query(
    `SELECT 1 FROM balls WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND over_no=$4 LIMIT 1`,
    [req.params.id, last.cycle, innings, over])).rowCount > 0;
  if (started) return res.status(423).json({ error: 'This over has started, predictions are locked' });

  const { rowCount } = await db.query(
    `INSERT INTO predictions (user_id, match_id, cycle, innings, over_no, bucket)
     VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
    [req.user.id, req.params.id, last.cycle, innings, over, bucket]);
  if (!rowCount) return res.status(409).json({ error: 'You already predicted this over' });
  res.status(201).json({ prediction: { innings, over, bucket } });
});

predictions.get('/:id/predictions/mine', requireAuth, requireMatch, async (req, res) => {
  const last = await lastBall(req.params.id);
  const { rows } = await db.query(
    `SELECT innings, over_no AS over, bucket, points FROM predictions
     WHERE user_id=$1 AND match_id=$2 AND cycle=$3 ORDER BY innings, over_no`,
    [req.user.id, req.params.id, last.cycle]);
  res.json({ next: nextOver(last), predictions: rows });
});

export async function getLeaderboard(matchId) {
  const { rows } = await db.query(
    `SELECT u.id AS user_id, u.name, COALESCE(SUM(p.points),0)::int AS points,
            COUNT(p.points)::int AS scored
     FROM predictions p JOIN users u ON u.id = p.user_id
     WHERE p.match_id=$1
     GROUP BY u.id, u.name ORDER BY points DESC, scored DESC, u.name LIMIT 50`, [matchId]);
  return rows.map((r, i) => ({ rank: i + 1, ...r }));
}

predictions.get('/:id/leaderboard', requireMatch, async (req, res) => {
  res.json({ leaderboard: await getLeaderboard(req.params.id) });
});

// Called by the simulator when an over finishes. Safe to call twice.
export async function scoreOver(matchId, cycle, innings, over) {
  const { rows: [{ runs }] } = await db.query(
    `SELECT COALESCE(SUM(runs+extras),0)::int AS runs FROM balls
     WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND over_no=$4`, [matchId, cycle, innings, over]);
  const actual = bucketOf(runs);
  const { rows } = await db.query(
    `SELECT user_id, bucket FROM predictions
     WHERE match_id=$1 AND cycle=$2 AND innings=$3 AND over_no=$4 AND points IS NULL`,
    [matchId, cycle, innings, over]);
  if (!rows.length) return;
  await db.query(
    `UPDATE predictions p SET points = v.points
     FROM (SELECT unnest($1::int[]) AS user_id, unnest($2::int[]) AS points) v
     WHERE p.user_id = v.user_id AND p.match_id=$3 AND p.cycle=$4 AND p.innings=$5 AND p.over_no=$6`,
    [rows.map((r) => r.user_id), rows.map((r) => pointsFor(r.bucket, actual)),
      matchId, cycle, innings, over]);
  events.emit('leaderboard', matchId);
}