import { db } from './db.js';

export async function requireMatch(req, res, next) {
  const { rowCount } = await db.query('SELECT 1 FROM matches WHERE id=$1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Match not found' });
  next();
}