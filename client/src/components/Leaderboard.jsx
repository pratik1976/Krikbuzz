export default function Leaderboard({ leaderboard, meId }) {
  return (
    <section className="card" aria-label="Leaderboard">
      <h2>Leaderboard</h2>
      {!leaderboard.length ? (
        <p className="muted">No scores yet. Predictions are scored when an over finishes.</p>
      ) : (
        <ol className="board">
          {leaderboard.slice(0, 10).map((r) => (
            <li key={r.user_id} className={r.user_id === meId ? 'me' : ''}>
              <span className="rank">{r.rank}</span>
              <span className="who">{r.name}{r.user_id === meId && ' (you)'}</span>
              <strong>{r.points} pts</strong>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}