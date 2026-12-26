import { WebSocketServer } from 'ws';
import { db } from './db.js';
import { events } from './events.js';
import { getLeaderboard } from './predictions.js';
import { presence } from './presence.js';

export function startHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  const toMatch = (matchId, message) => {
    for (const ws of wss.clients) {
      if (ws.matchId === matchId && ws.readyState === 1) ws.send(message);
    }
  };

  events.on('ball', (ball) => {
    const message = JSON.stringify(ball);
    for (const ws of wss.clients) {
      if (ws.matchId !== ball.match_id || ws.readyState !== 1) continue;
      if (ws.buffer) ws.buffer.push(ball); // still replaying missed balls
      else ws.send(message);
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
    presence.count++;
    ws.on('close', () => { presence.count--; });
    const params = new URL(req.url, 'http://localhost').searchParams;
    ws.matchId = params.get('matchId');
    ws.buffer = [];
    ws.on('error', () => {});
    try {
      let last = Number.parseInt(params.get('since'), 10) || 0;
      const { rows } = await db.query(
        'SELECT * FROM balls WHERE match_id=$1 AND seq>$2 ORDER BY seq', [ws.matchId, last]);
      for (const ball of [...rows.map((r) => ({ type: 'ball', ...r })), ...ws.buffer]) {
        if (ball.seq <= last) continue; // skip duplicates
        ws.send(JSON.stringify(ball));
        last = ball.seq;
      }
      ws.buffer = null;
    } catch {
      ws.close(1011, 'Replay failed');
    }
  });
}