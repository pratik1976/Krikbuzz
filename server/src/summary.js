import { Router } from 'express';
import { db } from './db.js';
import { events } from './events.js';
import { requireMatch } from './http.js';
import { callAI, parseJson } from './llm.js';
import { publish, isLeader } from './bus.js';
import { factsOf, headlineOf, fallbackHighlights, numbersOk } from './grounding.js';

export const summaries = Router();

const SYSTEM = `You write cricket innings summaries. Return JSON only: {"highlights": ["...", "...", "..."]}.
Exactly three highlights, each one sentence under 20 words, based ONLY on the facts JSON.
Use only names and numbers that appear in the facts. Add no other statistics, records or opinions.`;

async function summariseInnings(matchId, cycle, innings) {
  const { rows } = await db.query(
    'SELECT * FROM balls WHERE match_id=$1 AND cycle=$2 AND innings=$3 ORDER BY seq',
    [matchId, cycle, innings]);
  if (!rows.length) return;
  const facts = factsOf(rows);
  let highlights = null;
  try {
    const raw = await callAI(SYSTEM, JSON.stringify(facts), { json: true, timeoutMs: 8000, maxTokens: 200 });
    const allowed = (JSON.stringify(facts).match(/\d+/g) ?? []).map(Number);
    const list = parseJson(raw).highlights;
    if (Array.isArray(list) && list.length >= 3
        && list.slice(0, 3).every((h) => typeof h === 'string' && h.length <= 200 && numbersOk(h, allowed))) {
      highlights = list.slice(0, 3);
    }
  } catch (e) { console.warn('AI summary unavailable, using template:', e.message); }
  highlights ??= fallbackHighlights(facts);

  const headline = headlineOf(facts, innings);
  await db.query(
    `INSERT INTO innings_summaries (match_id, cycle, innings, headline, highlights)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
    [matchId, cycle, innings, headline, JSON.stringify(highlights)]);
  publish('summary', {type: 'summary', match_id: matchId, cycle, innings, headline, highlights });
}

export function startSummaries() {
  if (!isLeader()) return;
  events.on('innings_end', (e) => {
    summariseInnings(e.match_id, e.cycle, e.innings)
      .catch((err) => console.error('Summary failed:', err.message));
  });
}

summaries.get('/:id/summaries', requireMatch, async (req, res) => {
  const { rows } = await db.query(
    `SELECT cycle, innings, headline, highlights FROM innings_summaries
     WHERE match_id=$1 AND cycle=(SELECT MAX(cycle) FROM innings_summaries WHERE match_id=$1)
     ORDER BY innings`, [req.params.id]);
  res.json({ summaries: rows });
});