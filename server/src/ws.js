import { WebSocketServer } from 'ws';
import { db } from './db.js';
import { events } from './events.js';
import { getLeaderboard } from './predictions.js';
import { presence } from './presence.js';
import { publish, INSTANCE } from './bus.js';

export function startHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  const toMatch = (matchId, message) => {
    for (const ws of wss.clients) {
      if (ws.matchId === matchId && ws.readyState === 1) ws.send(message);
    }
  };

  // Sends a ball once, in order: anything at or below the last seq sent is skipped
  const sendBall = (ws, ball) => {
    if (ball.seq <= ws.lastSeq || ws.readyState !== 1) return;
    ws.lastSeq = ball.seq;
    ws.send(JSON.stringify(ball));
  };

  events.on('ball', (ball) => {
    for (const ws of wss.clients) {
      if (ws.matchId !== ball.match_id) continue;
      if (ws.buffer) ws.buffer.push(ball); // still replaying missed balls
      else sendBall(ws, ball);
    }
  });

  for (const type of ['chat', 'commentary', 'summary']) {
    events.on(type, (msg) => toMatch(msg.match_id, JSON.stringify(msg)));
  }

  events.on('leaderboard', async (matchId) => {
    try {
      const leaderboard = await getLeaderboard(matchId);
      toMatch(matchId, JSON.stringify({ type: 'leaderboard', leaderboard }));
    } catch (e) { console.error('Leaderboard push failed:', e.message); }
  });

  wss.on('connection', async (ws, req) => {
    // Tell the other instances when this one gets its first fan or loses its last
    if (++presence.count === 1) publish('presence', { id: INSTANCE, active: true });
    ws.on('close', () => {
      if (--presence.count === 0) publish('presence', { id: INSTANCE, active: false });
    });

    const params = new URL(req.url, 'http://localhost').searchParams;
    ws.matchId = params.get('matchId');
    ws.lastSeq = Number.parseInt(params.get('since'), 10) || 0;
    ws.buffer = [];
    ws.on('error', () => {});
    try {
      const { rows } = await db.query(
        'SELECT * FROM balls WHERE match_id=$1 AND seq>$2 ORDER BY seq', [ws.matchId, ws.lastSeq]);
      const missed = [...rows.map((r) => ({ type: 'ball', ...r })), ...ws.buffer]
        .sort((a, b) => a.seq - b.seq);
      for (const ball of missed) sendBall(ws, ball);
      ws.buffer = null;
    } catch {
      ws.close(1011, 'Replay failed');
    }
  });
}