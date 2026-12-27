const WS_URL = process.argv[2] ?? 'ws://localhost:4000';
const HTTP_URL = WS_URL.replace('ws', 'http');
const CLIENTS = 50, BALLS = 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const open = (since) => new Promise((resolve, reject) => {
  const ws = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${since}`);
  ws.seqs = [];
  ws.times = {};
  ws.onmessage = (e) => {
    const b = JSON.parse(e.data);
    if (b.type !== 'ball') return; // commentary, chat and leaderboard messages also arrive
    ws.seqs.push(b.seq);
    ws.times[b.seq] = Date.now();
  };
  ws.onopen = () => resolve(ws);
  ws.onerror = reject;
});

const { lastSeq } = await (await fetch(`${HTTP_URL}/api/matches/demo/score`)).json();
const clients = await Promise.all(Array.from({ length: CLIENTS }, () => open(lastSeq)));
console.log(`${CLIENTS} clients connected, waiting for ${BALLS} balls...`);
while (clients[0].seqs.length < BALLS) await sleep(200);
await sleep(1000);

// 1. Every client got the same balls in the same order
const expected = clients[0].seqs.slice(0, BALLS);
const sameBalls = clients.every((c) => c.seqs.slice(0, BALLS).join() === expected.join());

// 2. Gap between the first and last client receiving each ball
const worst = Math.max(...expected.map((seq) => {
  const t = clients.map((c) => c.times[seq]);
  return Math.max(...t) - Math.min(...t);
}));

console.log(sameBalls ? 'PASS' : 'FAIL', '- all clients received the same balls in order');
console.log(worst < 1000 ? 'PASS' : 'FAIL', `- slowest ball spread: ${worst} ms (limit 1000)`);

// 3. Reconnect: leave, miss some balls, come back with the last seq
const last = clients[0].seqs.at(-1);
clients[0].close();
console.log('One client disconnected, waiting 8 seconds...');
await sleep(8000);
const back = await open(last);
await sleep(1500);
const ordered = back.seqs.every((s, i) => s === last + 1 + i);
console.log(ordered && back.seqs.length >= 3 ? 'PASS' : 'FAIL',
  `- reconnect replay: got ${back.seqs.length} balls, in order, no gaps or duplicates`);

clients.forEach((c) => c.close());
back.close();