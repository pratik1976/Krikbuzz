import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const isLegal = (b) => b.extra_type !== 'wide' && b.extra_type !== 'noball';

export function scorecard(balls) {
  let runs = 0, wickets = 0, legal = 0;
  for (const b of balls) {
    runs += b.runs + b.extras;
    if (b.wicket) wickets++;
    if (isLegal(b)) legal++;
  }
  return {
    runs, wickets, legal,
    overs: `${Math.floor(legal / 6)}.${legal % 6}`,
    runRate: legal ? (runs * 6) / legal : 0,
  };
}

export function useLiveMatch(matchId = 'demo') {
  const [balls, setBalls] = useState([]);
  const [target, setTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState('connecting'); // connecting | live | reconnecting
  const [attempt, setAttempt] = useState(0);
  const lastSeq = useRef(0);

  useEffect(() => {
    let ws, timer, closed = false, retries = 0;
    setLoading(true);
    setError('');

    const refreshTarget = () =>
      api(`/matches/${matchId}/score`).then((s) => setTarget(s.target)).catch(() => {});

    const onMessage = (msg) => {
      if (msg.type === 'commentary') {
        setBalls((all) => all.map((b) => (b.seq === msg.seq ? { ...b, commentary: msg.commentary } : b)));
        return;
      }
      if (msg.type !== 'ball' || msg.seq <= lastSeq.current) return; // ignore duplicates
      lastSeq.current = msg.seq;
      const { type, score, ...ball } = msg;
      setBalls((all) => {
        const last = all.at(-1);
        const newInnings = last && (last.cycle !== ball.cycle || last.innings !== ball.innings);
        if (newInnings) refreshTarget();
        return [...(newInnings ? [] : all), ball].slice(-150);
      });
    };

    const connect = () => {
      setConnection(retries ? 'reconnecting' : 'connecting');
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      // Send the last seq we saw, so the server replays everything we missed
      ws = new WebSocket(`${proto}://${location.host}/ws?matchId=${matchId}&since=${lastSeq.current}`);
      ws.onopen = () => { retries = 0; setConnection('live'); };
      ws.onmessage = (e) => onMessage(JSON.parse(e.data));
      ws.onclose = () => {
        if (closed) return;
        setConnection('reconnecting');
        retries++;
        timer = setTimeout(connect, Math.min(1000 * 2 ** retries, 10000));
      };
    };

    api(`/matches/${matchId}/score`)
      .then((s) => {
        if (closed) return;
        lastSeq.current = s.lastSeq;
        setBalls(s.balls);
        setTarget(s.target);
        setLoading(false);
        connect();
      })
      .catch(() => {
        if (closed) return;
        setError('Could not load the match. Check your connection and try again.');
        setLoading(false);
      });

    return () => { closed = true; clearTimeout(timer); ws?.close(); };
  }, [matchId, attempt]);

  return { balls, target, loading, error, connection, reload: () => setAttempt((n) => n + 1) };
}