const label = (b) => {
  if (b.wicket) return 'W';
  if (b.extra_type === 'wide') return 'Wd';
  if (b.extra_type === 'noball') return b.runs ? `Nb+${b.runs}` : 'Nb';
  return String(b.runs);
};
const kind = (b) => (b.wicket ? 'wicket' : b.runs === 6 ? 'six' : b.runs === 4 ? 'four' : b.extras ? 'extra' : '');
const speak = (b) => (b.wicket ? 'Wicket' : b.extra_type ? `${b.extra_type} ${b.extras + b.runs} runs` : `${b.runs} runs`);

export default function BallFeed({ balls }) {
  return (
    <section className="card" aria-label="Ball by ball">
      <h2>Ball by ball</h2>
      {!balls.length ? (
        <p className="muted">No balls bowled yet.</p>
      ) : (
        <ol className="feed">
          {[...balls].reverse().slice(0, 40).map((b) => (
            <li key={b.seq}>
              <span className={`badge ${kind(b)}`} aria-label={speak(b)}>{label(b)}</span>
              <div>
                <strong>{b.over_no - 1}.{b.ball_no}</strong> {b.bowler} to {b.batter}
                <p className="muted">{b.commentary || 'Commentary on the way...'}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}