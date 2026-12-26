const label = (b) => {
  if (b.wicket) return 'W';
  if (b.extra_type === 'wide') return 'Wd';
  if (b.extra_type === 'noball') return b.runs ? `Nb+${b.runs}` : 'Nb';
  return String(b.runs);
};
const kind = (b) => (b.wicket ? 'wicket' : b.runs === 6 ? 'six' : b.runs === 4 ? 'four' : b.extras ? 'extra' : '');
const speak = (b) => (b.wicket ? 'Wicket' : b.extra_type ? `${b.extra_type} ${b.extras + b.runs} runs` : `${b.runs} runs`);

export default function BallFeed({ balls }) {
  const [limit, setLimit] = useState(30);
  const latest = [...balls].reverse().slice(0, limit);
  const newestSeq = balls.at(-1)?.seq;
  const overs = latest.reduce((map, b) => {
    const key = `${b.cycle}-${b.innings}-${b.over_no}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(b);
    return map;
  }, new Map());

  return (
    <section className="panel ball-feed" aria-label="Ball by ball">
      <h2>Ball by ball</h2>
      {!balls.length ? (
        <p className="muted">No balls bowled yet.</p>
      ) : (
        <>
          {[...overs.entries()].map(([, overBalls]) => {
            const over = overBalls[0];
            const runs = overBalls.reduce((n, b) => n + b.runs + b.extras, 0);
            const wickets = overBalls.filter((b) => b.wicket).length;
            return (
              <div className="over-feed" key={`${over.cycle}-${over.innings}-${over.over_no}`}>
                <div className="over-header">
                  <h3>Over {over.over_no - 1}</h3>
                  <span>{runs} runs{wickets ? `, ${wickets} wicket${wickets === 1 ? '' : 's'}` : ''}</span>
                </div>
                <ol className="feed">
                  {overBalls.map((b) => (
                    <li key={b.seq} className={`${b.seq === newestSeq ? 'new-ball' : ''} ${b.wicket ? 'wicket-row' : ''}`}>
                      <span className={`badge ${kind(b)}`} aria-label={speak(b)}>{label(b)}</span>
                      <div className="ball-copy">
                        <strong>{b.over_no - 1}.{b.ball_no}</strong>
                        <span>{b.bowler} to {b.batter}</span>
                        {b.wicket && <b className="wicket-label">Wicket</b>}
                        {b.commentary
                          ? <p>{b.commentary}</p>
                          : <p className="commentary-skeleton" aria-label="Loading commentary"><i /></p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
          {balls.length > limit && (
            <button className="show-more" onClick={() => setLimit((n) => n + 30)}>Show more</button>
          )}
        </>
      )}
    </section>
  );
}
import { useState } from 'react';
