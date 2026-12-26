import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

const BUCKETS = ['0-5', '6-10', '11+'];

export default function Predictions({ session, last, leaderboard, onLogin }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const overKey = last ? `${last.cycle}-${last.innings}-${last.over_no}` : 'none';

  const load = useCallback(() => {
    if (!session) return;
    api('/matches/demo/predictions/mine').then(setInfo).catch((e) => setError(e.message));
  }, [session]);

  // Reload when a new over starts, or when scores change (leaderboard update)
  useEffect(() => { load(); }, [load, overKey, leaderboard]);

  if (!session) {
    return (
      <section className="card">
        <h2>Predict the next over</h2>
        <p className="muted">Log in to predict how many runs each over will bring and climb the leaderboard.</p>
        <button className="primary" onClick={onLogin}>Log in or sign up</button>
      </section>
    );
  }

  const next = info?.next;
  const mine = next && info.predictions.find((p) => p.innings === next.innings && p.over === next.over);

  async function predict(bucket) {
    setBusy(true);
    setError('');
    try {
      await api('/matches/demo/predictions', {
        method: 'POST', body: { innings: next.innings, over: next.over, bucket },
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      load();
    }
  }

  return (
    <section className="card" aria-label="Predictions">
      <h2>Predict the next over</h2>
      {!info && !error && <p className="muted" role="status">Loading...</p>}
      {next && (
        <>
          <p>How many runs in <strong>over {next.over}</strong> (innings {next.innings})?</p>
          <div className="buckets" role="group" aria-label="Choose a runs range">
            {BUCKETS.map((b) => (
              <button key={b} className={mine?.bucket === b ? 'bucket chosen' : 'bucket'}
                disabled={busy || !!mine} aria-pressed={mine?.bucket === b} onClick={() => predict(b)}>
                {b}
              </button>
            ))}
          </div>
          <p className="muted">
            {mine ? `Locked in: ${mine.bucket}. Good luck!` : 'Right range: 10 points. Next range up or down: 3 points. Locks when the over starts.'}
          </p>
        </>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      {info?.predictions.length > 0 && (
        <>
          <h3>Your recent predictions</h3>
          <ul className="plain">
            {[...info.predictions].reverse().slice(0, 6).map((p) => (
              <li key={`${p.innings}-${p.over}`}>
                Innings {p.innings}, over {p.over}: <strong>{p.bucket}</strong>{' '}
                <span className="muted">{p.points == null ? 'waiting for the over to finish' : `${p.points} points`}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}