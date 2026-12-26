import { scorecard } from '../useLiveMatch.js';

export default function Scoreboard({ balls, target }) {
  if (!balls.length) {
    return <section className="card"><p className="muted">Waiting for the first ball...</p></section>;
  }
  const last = balls.at(-1);
  const s = scorecard(balls);
  const need = target ? target - s.runs : null;
  const ballsLeft = 120 - s.legal;

  return (
    <section className="card" aria-label="Scoreboard">
      <p className="muted">Demo XI vs Challengers · Innings {last.innings}</p>
      <p className="score" aria-label={`${s.runs} for ${s.wickets} after ${s.overs} overs`}>
        {s.runs}<span>/{s.wickets}</span>
      </p>
      <dl className="stats">
        <div><dt>Overs</dt><dd>{s.overs}</dd></div>
        <div><dt>Run rate</dt><dd>{s.runRate.toFixed(2)}</dd></div>
        <div><dt>Batting</dt><dd>{last.batter}</dd></div>
        <div><dt>Bowling</dt><dd>{last.bowler}</dd></div>
      </dl>
      {target && (
        <p className="chase">
          Target {target}. {need > 0 ? `Need ${need} from ${ballsLeft} balls.` : 'Target reached!'}
        </p>
      )}
    </section>
  );
}