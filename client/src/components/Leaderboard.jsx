export default function Leaderboard({ leaderboard, meId }) {
  const palette = ['avatar-blue', 'avatar-saffron', 'avatar-purple', 'avatar-green', 'avatar-red', 'avatar-teal'];
  const initials = (name = '') => name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const avatarClass = (name = '') => palette[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % palette.length];
  return (
    <section className="panel" aria-label="Leaderboard">
      <h2>Leaderboard</h2>
      {!leaderboard.length ? (
        <p className="muted">No scores yet. Points appear when an over finishes.</p>
      ) : (
        <ol className="board">
          {leaderboard.slice(0, 10).map((r) => (
            <li key={r.user_id} className={r.user_id === meId ? 'me' : ''}>
              <span className={`rank rank-${r.rank}`}>{r.rank}</span>
              <span className={`user-avatar ${avatarClass(r.name)}`}>{initials(r.name)}</span>
              <span className="who">{r.name}{r.user_id === meId && <b>You</b>}</span>
              <strong>{r.points}<small> pts</small></strong>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}