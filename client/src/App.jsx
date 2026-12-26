import { useState } from 'react';
import { useLiveMatch } from './useLiveMatch.js';
import { getSession, saveSession } from './api.js';
import Scoreboard from './components/Scoreboard.jsx';
import BallFeed from './components/BallFeed.jsx';
import Login from './components/Login.jsx';

const STATUS = { connecting: 'Connecting...', live: 'Live', reconnecting: 'Reconnecting...' };

export default function App() {
  const { balls, target, loading, error, connection, reload } = useLiveMatch('demo');
  const [session, setSession] = useState(getSession());
  const [showLogin, setShowLogin] = useState(false);

  const logout = () => { saveSession(null); setSession(null); };

  return (
    <>
      <header className="top">
        <h1>Krikbuzz <span>Live</span></h1>
        <span className={`pill ${connection}`} role="status">{STATUS[connection]}</span>
        {session ? (
          <button className="link" onClick={logout}>Log out ({session.user.name})</button>
        ) : (
          <button className="link" onClick={() => setShowLogin(!showLogin)}>Log in</button>
        )}
      </header>

      <main>
        {showLogin && !session && (
          <Login onDone={(s) => { setSession(s); setShowLogin(false); }} />
        )}
        {loading && <p className="card muted" role="status">Loading the match...</p>}
        {error && (
          <div className="card" role="alert">
            <p className="error">{error}</p>
            <button className="primary" onClick={reload}>Try again</button>
          </div>
        )}
        {!loading && !error && (
          <>
            <Scoreboard balls={balls} target={target} />
            <BallFeed balls={balls} />
          </>
        )}
      </main>
    </>
  );
}