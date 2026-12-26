import { scorecard } from '../useLiveMatch.js';

export default function Scoreboard({ balls, target }) {
  if (!balls.length) {
    return <section className="scorebug scorebug-empty" aria-label="Scoreboard"><p>Waiting for the first ball...</p></section>;
  }
  const last = balls.at(-1);
  const s = scorecard(balls);
  const need = target ? target - s.runs : null;
  const ballsLeft = 120 - s.legal;
  const rrr = need > 0 && ballsLeft > 0 ? (need * 6) / ballsLeft : 0;
  const progress = target ? Math.min(100, (s.runs / target) * 100) : 0;
  const currentOver = balls.filter((b) =>
    b.cycle === last.cycle && b.innings === last.innings && b.over_no === last.over_no
  );
  const outcome = (b) => {
    if (b.wicket) return 'W';
    if (b.extra_type === 'wide') return 'Wd';
    if (b.extra_type === 'noball') return 'Nb';
    return String(b.runs);
  };
  const outcomeKind = (b) => b.wicket ? 'wicket' : b.extra_type ? 'extra' : b.runs === 6 ? 'six' : b.runs === 4 ? 'four' : b.runs > 0 ? 'run' : 'dot';

  return (
    <section className="scorebug" aria-label="Scoreboard">
      <p className="match-line">Demo XI vs Challengers, innings {last.innings}</p>
      <div className="score-row">
        <p className="score" aria-label={`${s.runs} for ${s.wickets} after ${s.overs} overs`}>
          {s.runs}<span>/{s.wickets}</span>
        </p>
        <dl className="score-meta">
          <div><dt>Overs</dt><dd>{s.overs}</dd></div>
          <div><dt>Run rate</dt><dd>{s.runRate.toFixed(2)}</dd></div>
        </dl>
      </div>
      <dl className="player-row">
        <div><dt>Batting</dt><dd>{last.batter}</dd></div>
        <div><dt>Bowling</dt><dd>{last.bowler}</dd></div>
      </dl>
      <div className="current-over">
        <div className="over-label">This over</div>
        <div className="over-balls" aria-label="Current over balls">
          {Array.from({ length: 6 }, (_, i) => {
            const ball = currentOver.find((b) => b.ball_no === i + 1);
            return ball
              ? <span key={i} className={`over-ball ${outcomeKind(ball)}`} aria-label={outcomeKind(ball)}>{outcome(ball)}</span>
              : <span key={i} className="over-ball empty" aria-label="Ball not bowled" />;
          })}
        </div>
      </div>
      {target && last.innings === 2 && (
        <div className="chase">
          <p>{need > 0 ? `Need ${need} from ${Math.max(0, ballsLeft)} balls` : 'Target reached'}</p>
          {need > 0 && ballsLeft > 0 && <span>Required run rate {rrr.toFixed(2)}</span>}
          <div className="chase-track" role="progressbar" aria-label="Runs toward target" aria-valuemin="0" aria-valuemax={target} aria-valuenow={Math.min(s.runs, target)}>
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}
    </section>
  );
}