import { useEffect, useState } from 'react';
import { useLiveMatch } from './useLiveMatch.js';
import { getSession, saveSession } from './api.js';
import Scoreboard from './components/Scoreboard.jsx';
import BallFeed from './components/BallFeed.jsx';
import Summary from './components/Summary.jsx';
import Predictions from './components/Predictions.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import Chat from './components/Chat.jsx';
import AskMatch from './components/AskMatch.jsx';
import Login from './components/Login.jsx';
import AlertsButton from './components/AlertsButton.jsx';

const STATUS = { connecting: 'Connecting...', live: 'Live', reconnecting: 'Reconnecting...' };
const TABS = [['live', 'Live'], ['predict', 'Predict'], ['chat', 'Chat'], ['ask', 'Ask']];

export default function App() {
  const live = useLiveMatch('demo');
  const [session, setSession] = useState(getSession());
  const [showLogin, setShowLogin] = useState(false);
  const [tab, setTab] = useState('live');

  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const logout = () => { saveSession(null); setSession(null); };
  const askLogin = () => { setShowLogin(true); window.scrollTo({ top: 0 }); };

  return (
    <>
      <header className="top">
        <h1>Krikbuzz <span>Live</span></h1>
        <span className={`pill ${live.connection}`} role="status">{STATUS[live.connection]}</span>
        {session ? (
          <button className="link" onClick={logout}>Log out ({session.user.name})</button>
        ) : (
          <button className="link" onClick={() => setShowLogin(!showLogin)}>Log in</button>
        )}
      </header>

      <main>
        {!online && (
          <p className="card offline" role="status">
            You're offline. Showing the last scorecard saved on this device.
          </p>
        )}
        {showLogin && !session && (
          <Login onDone={(s) => { setSession(s); setShowLogin(false); }} />
        )}
        {live.loading && <p className="card muted" role="status">Loading the match...</p>}
        {live.error && (
          <div className="card" role="alert">
            <p className="error">{live.error}</p>
            <button className="primary" onClick={live.reload}>Try again</button>
          </div>
        )}
        {!live.loading && !live.error && (
          <>
            <Scoreboard balls={live.balls} target={live.target} />
            <nav className="tabs" aria-label="Sections">
              {TABS.map(([id, name]) => (
                <button key={id} className={tab === id ? 'tab on' : 'tab'}
                  aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                  {name}
                </button>
              ))}
            </nav>            
            {tab === 'live' && (<><AlertsButton /><BallFeed balls={live.balls} /><Summary summaries={live.summaries} /></>)}
            {tab === 'predict' && (
              <>
                <Predictions session={session} last={live.balls.at(-1)} leaderboard={live.leaderboard} onLogin={askLogin} />
                <Leaderboard leaderboard={live.leaderboard} meId={session?.user.id} />
              </>
            )}
            {tab === 'chat' && <Chat messages={live.chat} session={session} onSent={live.addChat} onLogin={askLogin} />}
            {tab === 'ask' && <AskMatch />}
          </>
        )}
      </main>
    </>
  );
}