import { WebSocketServer } from 'ws';
import { db } from './db.js';
import { events } from './simulator.js';

export function startHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  events.on('ball', (ball) => {
    const message = JSON.stringify(ball);
    for (const ws of wss.clients) {
      if (ws.matchId !== ball.match_id) continue;
      if (ws.buffer) ws.buffer.push(ball);
      else ws.send(message);
    }
  });

  wss.on('connection', async (ws, req) => {
    const params = new URL(req.url, 'http://localhost').searchParams;
    ws.matchId = params.get('matchId');
    ws.buffer = []; // holds live balls while missed ones are sent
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