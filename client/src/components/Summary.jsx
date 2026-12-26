export default function Summary({ summaries }) {
  return (
    <section className="panel" aria-label="Innings summary">
      <h2>Innings summary</h2>
      {!summaries.length ? (
        <p className="muted">The summary appears when an innings ends.</p>
      ) : (
        summaries.map((s) => (
          <div key={`${s.cycle}-${s.innings}`} className="summary">
            <h3>{s.headline}</h3>
            <ul>{s.highlights.map((h, i) => <li key={i}><i aria-hidden="true">✓</i><span>{h}</span></li>)}</ul>
          </div>
        ))
      )}
    </section>
  );
}