import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const initials = (name = '') => name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();

export default function Chat({ messages, session, onSent, onLogin }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { message } = await api('/matches/demo/chat', { method: 'POST', body: { text } });
      onSent(message);
      setText('');
    } catch (err) {
      setError(err.status === 429
        ? 'Slow down a little: 5 messages every 10 seconds'
        : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel chat-panel" aria-label="Fan chat">
      <h2>Fan chat</h2>
      <ul className="chat" ref={box} role="log" aria-live="polite" aria-label="Chat messages">
        {!messages.length && <li className="muted">No messages yet. Say hello!</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.user_id === session?.user.id ? 'mine' : 'other'}>
            {m.user_id !== session?.user.id && <span className="chat-avatar">{initials(m.name)}</span>}
            <div className="chat-bubble">
              {m.user_id !== session?.user.id && <strong>{m.name}</strong>}
              <p>{m.text}</p>
            </div>
          </li>
        ))}
      </ul>
      {session ? (
        <>
          {error && <p role="alert" className="error chat-error">{error}</p>}
          <form className="chat-form" onSubmit={send}>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
              placeholder="Cheer the team on..." aria-label="Your message" />
            <button className="send-button" aria-label="Send" disabled={busy || !text.trim()}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20l18-8L3 4v6l11 2-11 2z" /></svg>
            </button>
          </form>
        </>
      ) : (
        <button className="primary-button" onClick={onLogin}>Log in to chat</button>
      )}
    </section>
  );
}