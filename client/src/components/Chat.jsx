import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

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
        ? 'Slow down a little: you can send 5 messages every 10 seconds.'
        : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-label="Fan chat">
      <h2>Fan chat</h2>
      <ul className="chat" ref={box} role="log" aria-live="polite" aria-label="Chat messages">
        {!messages.length && <li className="muted">No messages yet. Say hello!</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.user_id === session?.user.id ? 'mine' : ''}>
            <strong>{m.name}</strong> {m.text}
          </li>
        ))}
      </ul>
      {session ? (
        <form className="row" onSubmit={send}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
            placeholder="Cheer the team on..." aria-label="Your message" />
          <button className="primary" disabled={busy || !text.trim()}>Send</button>
        </form>
      ) : (
        <button className="primary" onClick={onLogin}>Log in to chat</button>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}