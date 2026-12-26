import { scorecard, isLegal } from './score.js';

export const INTENTS = ['current_score', 'run_rate', 'wickets', 'top_scorer', 'top_wicket_taker',
  'sixes', 'fours', 'extras', 'last_ball', 'player_runs', 'unknown'];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---------- commentary guard ----------
const STAT_WORDS = /\b(century|fifty|hundred|hat-?trick|maiden|record|milestone|career|season|average|strike rate|partnership|so far|total|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\b|\d+(st|nd|rd|th)\b/i;

export const numbersOk = (text, allowed) =>
  (text.match(/\d+/g) ?? []).every((n) => allowed.includes(Number(n)));

export function isGroundedLine(text, ball) {
  const allowed = [ball.over_no, ball.ball_no, ball.runs, ball.extras, ball.runs + ball.extras];
  return numbersOk(text, allowed) && !STAT_WORDS.test(text);
}

export function fallbackCommentary(b) {
  if (b.wicket) return `OUT! ${b.bowler} strikes and ${b.batter} has to go.`;
  if (b.extra_type === 'wide') return `Wide from ${b.bowler}, ${plural(b.extras, 'extra')}.`;
  if (b.extra_type === 'noball') {
    return `No-ball from ${b.bowler}` + (b.runs ? ` and ${b.batter} takes ${plural(b.runs, 'run')} off it.` : '.');
  }
  if (b.runs === 6) return `SIX! ${b.batter} sends ${b.bowler} over the rope.`;
  if (b.runs === 4) return `FOUR! ${b.batter} finds the boundary off ${b.bowler}.`;
  if (b.runs === 0) return `Dot ball. ${b.bowler} keeps ${b.batter} quiet.`;
  if (b.runs === 1) return `${b.batter} works it away for a single.`;
  return `${b.batter} picks up ${plural(b.runs, 'run')}.`;
}

// ---------- Ask the match ----------
const REFUSAL = "I can only answer from this match's recorded balls: score, run rate, wickets, "
  + "top scorer, fours, sixes, extras, the last ball and runs by a player. I don't have data for that.";

function leaders(rows, key, value) {
  const tally = new Map();
  for (const b of rows) tally.set(b[key], (tally.get(b[key]) ?? 0) + value(b));
  const best = Math.max(0, ...tally.values());
  return { best, names: [...tally].filter(([, v]) => v === best).map(([n]) => n) };
}

function describe(b) {
  const what = b.wicket ? 'OUT'
    : b.extra_type === 'wide' ? `a wide (${plural(b.extras, 'extra')})`
    : b.extra_type === 'noball' ? `a no-ball (${plural(b.extras, 'extra')}, ${b.runs} off the bat)`
    : b.runs === 0 ? 'no run' : plural(b.runs, 'run');
  return `${b.bowler} to ${b.batter}: ${what}`;
}

export function answerFrom(balls, intent, player) {
  if (!balls.length) return 'No balls have been bowled yet, so I have no data to answer that.';
  const last = balls.at(-1);
  const card = scorecard(balls.filter((b) => b.innings === last.innings));
  switch (intent) {
    case 'current_score': {
      const target = last.innings === 2
        ? scorecard(balls.filter((b) => b.innings === 1)).runs + 1 : null;
      return `Innings ${last.innings}: ${card.runs}/${card.wickets} after ${card.overs} overs.`
        + (target ? ` The target is ${target}.` : '');
    }
    case 'run_rate':
      return `The run rate in innings ${last.innings} is ${card.runRate.toFixed(2)} (${card.runs} runs after ${card.overs} overs).`;
    case 'wickets':
      return `${plural(card.wickets, 'wicket')} down in innings ${last.innings}.`;
    case 'top_scorer': {
      const { best, names } = leaders(balls, 'batter', (b) => b.runs);
      return best === 0 ? 'Nobody has scored off the bat yet.'
        : `${names.join(' and ')} ${names.length > 1 ? 'lead' : 'leads'} with ${plural(best, 'run')}.`;
    }
    case 'top_wicket_taker': {
      const { best, names } = leaders(balls, 'bowler', (b) => (b.wicket ? 1 : 0));
      return best === 0 ? 'No wickets have fallen yet.'
        : `${names.join(' and ')} ${names.length > 1 ? 'have' : 'has'} taken ${plural(best, 'wicket')}.`;
    }
    case 'sixes': {
      const n = balls.filter((b) => b.runs === 6).length;
      return `${n} ${n === 1 ? 'six' : 'sixes'} hit so far in this match.`;
    }
    case 'fours': {
      const n = balls.filter((b) => b.runs === 4).length;
      return `${plural(n, 'four')} hit so far in this match.`;
    }
    case 'extras':
      return `${plural(balls.reduce((s, b) => s + b.extras, 0), 'extra')} so far in this match.`;
    case 'last_ball':
      return `Last ball (over ${last.over_no}.${last.ball_no}, innings ${last.innings}): ${describe(last)}.`;
    case 'player_runs': {
      const name = [...new Set(balls.flatMap((b) => [b.batter, b.bowler]))]
        .find((n) => n.toLowerCase() === String(player ?? '').toLowerCase());
      if (!name) return "I don't have a player with that name in this match's data.";
      const batted = balls.filter((b) => b.batter === name);
      if (!batted.length) return `${name} has not batted yet in this match.`;
      return `${name} has scored ${plural(batted.reduce((s, b) => s + b.runs, 0), 'run')} off ${plural(batted.filter(isLegal).length, 'ball')}.`;
    }
    default:
      return REFUSAL;
  }
}

// Keyword backup, used when the AI is unavailable or over its limit.
export function guessIntent(question, names = []) {
  const q = question.toLowerCase();
  const player = names.find((n) => new RegExp(`\\b${n}\\b`, 'i').test(question)) ?? null;
  if (player && /run|score|bat/.test(q)) return { intent: 'player_runs', player };
  const rules = [
    ['top_wicket_taker', /(top|most|best).*(wicket|bowler)|who.*(took|taken).*wicket/],
    ['top_scorer', /top scorer|highest scor|most runs|who.*scored.*most|leading (run|bat)/],
    ['run_rate', /run ?rate|rpo/],
    ['sixes', /\bsix(es)?\b/],
    ['fours', /\bfours?\b|boundar/],
    ['wickets', /wicket|\bout\b/],
    ['extras', /extras?|\bwides?\b|no.?balls?/],
    ['last_ball', /last ball|previous ball|latest ball|last delivery/],
    ['current_score', /score|runs|target|overs|status/],
  ];
  const hit = rules.find(([, re]) => re.test(q));
  return { intent: hit ? hit[0] : 'unknown', player: null };
}

// ---------- innings summary ----------
export function factsOf(rows) {
  const card = scorecard(rows);
  const bat = leaders(rows, 'batter', (b) => b.runs);
  const bowl = leaders(rows, 'bowler', (b) => (b.wicket ? 1 : 0));
  return {
    runs: card.runs, wickets: card.wickets, overs: card.overs, runRate: card.runRate,
    topBatter: bat.names[0] ?? null, topRuns: bat.best,
    topBowler: bowl.names[0] ?? null, topWickets: bowl.best,
    fours: rows.filter((b) => b.runs === 4).length,
    sixes: rows.filter((b) => b.runs === 6).length,
    extras: rows.reduce((s, b) => s + b.extras, 0),
  };
}

export const headlineOf = (f, innings) =>
  `Innings ${innings}: ${f.runs}/${f.wickets} in ${f.overs} overs`;

export function fallbackHighlights(f) {
  return [
    f.topRuns > 0 ? `${f.topBatter} top-scored with ${plural(f.topRuns, 'run')}.` : 'No batter reached a run off the bat.',
    f.topWickets > 0 ? `${f.topBowler} took ${plural(f.topWickets, 'wicket')}.` : `The innings ended with ${plural(f.wickets, 'wicket')} down.`,
    `${plural(f.fours, 'four')} and ${f.sixes} ${f.sixes === 1 ? 'six' : 'sixes'} were hit, with ${plural(f.extras, 'extra')}.`,
  ];
}