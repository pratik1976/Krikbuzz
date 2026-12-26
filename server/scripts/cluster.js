const urls = process.argv.slice(2);
if (urls.length < 2) urls.push('ws://localhost:4000', 'ws://localhost:4001');
const PER = 25, BALLS = 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const open = (url, since) => new Promise((resolve, reject) => {
  const ws = new WebSocket(`${url}/ws?matchId=demo&since=${since}`);
  ws.url2 = url; ws.seqs = []; ws.times = {};
  ws.onmessage = (e) => {
    const b = JSON.parse(e.data);
    if (b.type !== 'ball') return;
    ws.seqs.push(b.seq);
    ws.times[b.seq] = Date.now();
  };
  ws.onopen = () => resolve(ws);
  ws.onerror = reject;
});

const { lastSeq } = await (await fetch(urls[0].replace('ws', 'http') + '/api/matches/demo/score')).json();
const clients = (await Promise.all(urls.flatMap((u) => Array.from({ length: PER }, () => open(u, lastSeq))))).flat();
console.log(`${clients.length} clients connected across ${urls.length} instances, waiting for ${BALLS} balls...`);
while (clients.some((c) => c.seqs.length < BALLS)) await sleep(200);

const expected = clients[0].seqs.slice(0, BALLS);
const same = clients.every((c) => c.seqs.slice(0, BALLS).join() === expected.join());
const worst = Math.max(...expected.map((seq) => {
  const t = clients.map((c) => c.times[seq]);
  return Math.max(...t) - Math.min(...t);
}));
console.log(same ? 'PASS' : 'FAIL', '- every client on every instance got the same balls in order');
if (!same) {
  const bad = clients.find((c) => c.seqs.slice(0, BALLS).join() !== expected.join());
  console.log('  expected:', expected.join(','));
  console.log('  got     :', bad.seqs.slice(0, BALLS).join(','));
}
console.log(worst < 1000 ? 'PASS' : 'FAIL', `- slowest ball spread: ${worst} ms (limit 1000)`);
clients.forEach((c) => c.close());