import { db } from './db.js';
import { publish, isLeader } from './bus.js';
import { scorecard, isLegal } from './score.js';
import { scoreOver } from './predictions.js';

const teams = [
  ['Arjun', 'Vikram', 'Rahul', 'Sameer', 'Dev', 'Kabir', 'Imran', 'Nikhil', 'Farhan', 'Joseph', 'Manav'],
  ['Rohan', 'Aditya', 'Karan', 'Yash', 'Harsh', 'Omkar', 'Zaid', 'Pranav', 'Sahil', 'Tejas', 'Ankit'],
];

const safeScore = (...args) =>
  scoreOver(...args).catch((e) => console.error('Scoring failed:', e.message));

const inningsBalls = async (cycle, innings) => (await db.query(
  `SELECT * FROM balls WHERE match_id='demo' AND cycle=$1 AND innings=$2 ORDER BY seq`,
  [cycle, innings])).rows;

export async function getScore() {
  const { rows: [last] } = await db.query(
    `SELECT * FROM balls WHERE match_id='demo' ORDER BY seq DESC LIMIT 1`);
  const cycle = last?.cycle ?? 1;
  const innings = last?.innings ?? 1;
  const balls = await inningsBalls(cycle, innings);
  const target = innings === 2 ? scorecard(await inningsBalls(cycle, 1)).runs + 1 : null;
  return { cycle, innings, target, lastSeq: last?.seq ?? 0, ...scorecard(balls), balls };
}

function striker(balls, team) {
  let on = 0, off = 1, next = 2, legal = 0;
  for (const b of balls) {
    const ran = b.extra_type === 'wide' ? b.extras - 1 : b.runs;
    if (b.wicket) on = next++;
    else if (ran % 2) [on, off] = [off, on];
    if (isLegal(b) && ++legal % 6 === 0) [on, off] = [off, on];
  }
  return team[on];
}

function outcome() {
  const r = Math.random() * 100;
  if (r < 5) return { runs: 0, extras: 0, type: null, wicket: true };
  if (r < 9) return { runs: 0, extras: 1, type: 'wide', wicket: false };
  const runs = r < 42 ? 0 : r < 74 ? 1 : r < 83 ? 2 : r < 85 ? 3 : r < 95 ? 4 : 6;
  const noball = r >= 99;
  return { runs, extras: noball ? 1 : 0, type: noball ? 'noball' : null, wicket: false };
}

async function bowl() {
  let { cycle, innings, target, lastSeq, balls, runs, wickets, legal } = await getScore();
  if (wickets >= 10 || legal >= 120 || (target && runs >= target)) {
    if (balls.length) {
      await safeScore('demo', cycle, innings, balls.at(-1).over_no);
      publish('innings_end', { match_id: 'demo', cycle, innings });
    }
    if (innings === 1) innings = 2;
    else { cycle++; innings = 1; }
    balls = [];
    legal = 0;
    await db.query(`UPDATE matches SET cycle=$1 WHERE id='demo'`, [cycle]);
  }
  const over = Math.floor(legal / 6) + 1;
  const o = outcome();
  const { rows: [ball] } = await db.query(
    `INSERT INTO balls (match_id, seq, cycle, innings, over_no, ball_no, batter, bowler,
       runs, extras, extra_type, wicket)
     VALUES ('demo',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [lastSeq + 1, cycle, innings, over, (legal % 6) + 1,
      striker(balls, teams[innings - 1]), teams[2 - innings][6 + ((over - 1) % 5)],
      o.runs, o.extras, o.type, o.wicket]);
  publish('ball', { type: 'ball', ...ball, score: scorecard([...balls, ball]) });
  if (isLegal(ball) && ball.ball_no === 6) await safeScore('demo', cycle, innings, ball.over_no);
  return ball;
}

// Runs one delivery at a time on this instance
let queue = Promise.resolve();
export function nextBall() {
  const result = queue.then(async () => {
    // Another instance may insert the same seq first; the database refuses the duplicate, so try again
    for (let i = 0; i < 3; i++) {
      try { return await bowl(); } catch (e) { if (e.code !== '23505') throw e; }
    }
    throw new Error('Could not place the ball, please try again');
  });
  queue = result.catch(() => {});
  return result;
}
export function startSimulator() {
  const loop = async () => {
    const started = Date.now();
    if (isLeader()) await nextBall().catch((e) => console.error('Simulator:', e.message));
    setTimeout(loop, Math.max(0, 2500 - (Date.now() - started)));
  };
  loop();
}