import { useEffect, useRef, useState } from 'react';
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

function TabIcon({ type }) {
  if (type === 'predict') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17l5-5 4 3 7-8M16 7h4v4" /></svg>;
  if (type === 'chat') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 01-8 8H6l-3 2 1-5a8 8 0 1117-5z" /></svg>;
  if (type === 'ask') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a8 8 0 018 8c0 5-4 8-8 10-4-2-8-5-8-10a8 8 0 018-8zM9.5 9.5a2.5 2.5 0 115-1c0 2-2.5 2-2.5 4M12 16h.01" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l2-5 4 10 3-7 2 2h3" /></svg>;
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

export default function App() {
  const live = useLiveMatch('demo');
  const [session, setSession] = useState(getSession());
  const [showLogin, setShowLogin] = useState(false);
  const [tab, setTab] = useState('live');
  const [compactScore, setCompactScore] = useState(false);
  const loginTrigger = useRef(null);

  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  useEffect(() => {
    const onScroll = () => setCompactScore(window.scrollY > 190);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const logout = () => { saveSession(null); setSession(null); };
  const askLogin = (event) => {
    loginTrigger.current = event?.currentTarget || document.activeElement;
    setShowLogin(true);
  };

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Krikbuzz live match">
          <span>Krīkbuzz</span><i aria-hidden="true" />
        </a>
        <div className="top-actions">
          <span className={`connection ${live.connection}`} role="status">
            <i aria-hidden="true" />{STATUS[live.connection].replace('...', '')}
          </span>
          {session ? (
            <button className="avatar" onClick={logout} aria-label={`Log out ${session.user.name}`} title="Log out">
              {initials(session.user.name)}
            </button>
          ) : (
            <button className="login-button" ref={loginTrigger} onClick={askLogin}>Log in</button>
          )}
        </div>
      </header>

      {compactScore && !live.loading && !live.error && (
        <div className="compact-score" role="status" aria-label="Compact score">
          <strong>{live.balls.length ? `${live.balls.reduce((n, b) => n + b.runs + b.extras, 0)}/${live.balls.filter((b) => b.wicket).length}` : '0/0'}</strong>
          <span>{live.balls.length ? (() => { let legal = 0; live.balls.forEach((b) => { if (b.extra_type !== 'wide' && b.extra_type !== 'noball') legal++; }); return `${Math.floor(legal / 6)}.${legal % 6} overs`; })() : '0.0 overs'}</span>
        </div>
      )}

      <main id="top" className="main-shell">
        {!online && (
          <p className="offline-banner" role="status">
            You're offline. Showing the last scorecard saved on this device.
          </p>
        )}
        {showLogin && !session && (
          <Login
            onDone={(s) => { setSession(s); setShowLogin(false); }}
            onClose={() => { setShowLogin(false); requestAnimationFrame(() => loginTrigger.current?.focus()); }}
          />
        )}
        {live.loading && (
          <div className="loading-shell" role="status" aria-label="Loading the match">
            <div className="score-skeleton" />
            {[1, 2, 3].map((n) => <div className="feed-skeleton" key={n}><i /><span /></div>)}
          </div>
        )}
        {live.error && (
          <div className="error-card" role="alert">
            <h2>We couldn't load the match.</h2>
            <p>Check your connection and try again.</p>
            <button className="primary-button" onClick={live.reload}>Try again</button>
          </div>
        )}
        {!live.loading && !live.error && (
          <div className="match-layout">
            <div className="main-column">
              <Scoreboard balls={live.balls} target={live.target} />
              <div className="mobile-view">
                {tab === 'live' && (<><AlertsButton /><BallFeed balls={live.balls} /><Summary summaries={live.summaries} /></>)}
                {tab === 'predict' && (<><Predictions session={session} last={live.balls.at(-1)} leaderboard={live.leaderboard} onLogin={askLogin} /><Leaderboard leaderboard={live.leaderboard} meId={session?.user.id} /></>)}
                {tab === 'chat' && <Chat messages={live.chat} session={session} onSent={live.addChat} onLogin={askLogin} />}
                {tab === 'ask' && <AskMatch />}
              </div>
              <div className="desktop-view">
                <AlertsButton />
                <BallFeed balls={live.balls} />
                <Summary summaries={live.summaries} />
              </div>
            </div>
            <aside className="right-column">
              <nav className="desktop-tabs" aria-label="Sections">
                {TABS.map(([id, name]) => (
                  <button key={id} className={tab === id ? 'tab on' : 'tab'}
                    aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                    <TabIcon type={id} /><span>{name}</span>
                  </button>
                ))}
              </nav>
              {tab === 'live' && (<><Predictions session={session} last={live.balls.at(-1)} leaderboard={live.leaderboard} onLogin={askLogin} /><Leaderboard leaderboard={live.leaderboard} meId={session?.user.id} /></>)}
              {tab === 'predict' && (<><Predictions session={session} last={live.balls.at(-1)} leaderboard={live.leaderboard} onLogin={askLogin} /><Leaderboard leaderboard={live.leaderboard} meId={session?.user.id} /></>)}
              {tab === 'chat' && <Chat messages={live.chat} session={session} onSent={live.addChat} onLogin={askLogin} />}
              {tab === 'ask' && <AskMatch />}
            </aside>
          </div>
        )}
      </main>

      {!live.loading && !live.error && (
        <nav className="bottom-tabs" aria-label="Sections">
          {TABS.map(([id, name]) => (
            <button key={id} className={tab === id ? 'tab on' : 'tab'}
              aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <TabIcon type={id} /><span>{name}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}