import { Router } from 'express';
import { db } from './db.js';
import { events } from './events.js';
import { requireAuth } from './auth.js';
import { requireMatch } from './http.js';
import { moderate } from './moderation.js';

export const chat = Router();

const LIMIT = 5, WINDOW_MS = 10_000;
const hits = new Map(); // user id -> times of their recent messages

function secondsToWait(userId) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(userId, recent);
    return Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
  }
  recent.push(now);
  hits.set(userId, recent);
  return 0;
}

chat.post('/:id/chat', requireAuth, requireMatch, async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 300) {
    return res.status(400).json({ error: 'Message must be 1 to 300 characters' });
  }
  const wait = secondsToWait(req.user.id);
  if (wait) {
    return res.set('Retry-After', String(wait)).status(429)
      .json({ error: 'Too many messages, please slow down' });
  }
  const verdict = await moderate(text);
  if (!verdict.allowed) {
    return res.status(422).json({ error: `Message blocked: ${verdict.reason}` });
  }
  const { rows: [row] } = await db.query(
    `WITH m AS (INSERT INTO chat_messages (match_id, user_id, body) VALUES ($1,$2,$3)
                RETURNING id, user_id, created_at)
     SELECT m.id, m.created_at, u.id AS user_id, u.name FROM m JOIN users u ON u.id = m.user_id`,
    [req.params.id, req.user.id, text]);
  const message = { type: 'chat', match_id: req.params.id, id: row.id, user_id: row.user_id,
    name: row.name, text, created_at: row.created_at };
  events.emit('chat', message);
  res.status(201).json({ message });
});

chat.get('/:id/chat', requireMatch, async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.id, c.user_id, u.name, c.body AS text, c.created_at
     FROM chat_messages c JOIN users u ON u.id = c.user_id
     WHERE c.match_id=$1 ORDER BY c.id DESC LIMIT 50`, [req.params.id]);
  res.json({ messages: rows.reverse() });
});