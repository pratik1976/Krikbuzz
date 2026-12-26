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
      <section className="panel">
        <h2>Predict the next over</h2>
        <p className="muted">Log in to predict how many runs each over will bring and climb the leaderboard.</p>
          <button className="primary-button" onClick={onLogin}>Log in or sign up</button>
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
    <section className="panel" aria-label="Predictions">
      <h2>Predict the next over</h2>
      {!info && !error && <p className="muted" role="status">Loading...</p>}
      {next && (
        <>
          <p className="prediction-context">Innings {next.innings} · Over {next.over}</p>
          <p>How many runs will this over bring?</p>
          <div className="buckets" role="group" aria-label="Choose a runs range">
            {BUCKETS.map((b, i) => (
              <button key={b} className={`bucket ${mine?.bucket === b ? 'chosen' : ''} ${mine && mine.bucket !== b ? 'dimmed' : ''}`}
                disabled={busy || !!mine} aria-pressed={mine?.bucket === b} onClick={() => predict(b)}>
                <strong>{b}</strong>
                <span>{['Quiet over', 'Solid over', 'Big over'][i]}</span>
                {mine?.bucket === b && <i aria-hidden="true">✓</i>}
              </button>
            ))}
          </div>
          <p className="points-hint">10 points if right, 3 if close</p>
          {mine
            ? <p className="lock-message">Locked in. Good luck!</p>
            : <p className="muted">Locks when the over starts.</p>}
        </>
      )}
      {!next && info && <p className="muted">Predictions lock when the over starts.</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {info?.predictions.length > 0 && (
        <>
          <h3>Your recent predictions</h3>
          <ul className="prediction-list">
            {[...info.predictions].reverse().slice(0, 6).map((p) => (
              <li key={`${p.innings}-${p.over}`}>
                <span>Innings {p.innings} · Over {p.over}</span>
                <strong>{p.bucket}</strong>
                <b className={p.points == null ? 'waiting' : p.points === 10 ? 'result-good' : p.points === 3 ? 'result-close' : 'result-zero'}>
                  {p.points == null ? 'Waiting' : `+${p.points}`}
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}