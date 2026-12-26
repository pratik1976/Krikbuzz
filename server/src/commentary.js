import { db } from './db.js';
import { events } from './events.js';
import { callAI, makeLimiter } from './llm.js';
import { fallbackCommentary, isGroundedLine } from './grounding.js';

const SYSTEM = `You are a live cricket commentator. Write ONE short line (maximum 20 words) about the delivery in the JSON.
Use only the facts in the JSON. Do not mention scores, totals, records, milestones, counts, or any number that is not in the JSON.
No emojis, no hashtags. Output the line only.`;

export function startCommentary() {
  const allowed = makeLimiter(Number(process.env.AI_COMMENTARY_RPM) || 20);
  let warned = false;

  async function write(ball) {
    let line = null;
    if (allowed()) {
      try {
        const facts = { over: ball.over_no, ball: ball.ball_no, batter: ball.batter, bowler: ball.bowler,
          runs_off_bat: ball.runs, extras: ball.extras, extra_type: ball.extra_type, wicket: ball.wicket };
        const raw = await callAI(SYSTEM, JSON.stringify(facts),
  { timeoutMs: 4000, maxTokens: 60, model: process.env.AI_COMMENTARY_MODEL });
        const text = raw.split('\n')[0].replace(/^["'\s]+|["'\s]+$/g, '');
        if (text && text.length <= 160 && isGroundedLine(text, ball)) line = text;
        warned = false;
      } catch (e) {
        if (!warned) { warned = true; console.warn('AI commentary unavailable, using fallback lines:', e.message); }
      }
    }
    line ??= fallbackCommentary(ball);
    await db.query(
      'UPDATE balls SET commentary=$1 WHERE match_id=$2 AND seq=$3 AND commentary IS NULL',
      [line, ball.match_id, ball.seq]);
    events.emit('commentary', { type: 'commentary', match_id: ball.match_id, seq: ball.seq, commentary: line });
  }

  // Not awaited: the live feed has already been sent by the time this runs.
  events.on('ball', (ball) => {
    write(ball).catch((e) => console.error('Commentary failed:', e.message));
  });
}