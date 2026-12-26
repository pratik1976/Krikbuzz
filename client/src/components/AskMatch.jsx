import { useState } from 'react';
import { api } from '../api.js';

const IDEAS = ['Who is the top scorer?', 'What is the run rate?', 'How many sixes so far?', 'Who has taken the most wickets?'];

export default function AskMatch() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(q) {
    const text = (q ?? question).trim();
    if (!text) return;
    setQuestion(text);
    setBusy(true);
    setError('');
    try {
      const res = await api('/matches/demo/ask', { method: 'POST', body: { question: text } });
      setAnswer(res.answer);
    } catch (err) {
      setAnswer('');
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-label="Ask the match">
      <h2>Ask the match</h2>
      <p className="muted">Answers come from the recorded balls of this match only.</p>
      <form className="row" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200}
          placeholder="Ask anything about the match" aria-label="Your question" />
        <button className="primary" disabled={busy || !question.trim()}>{busy ? '...' : 'Ask'}</button>
      </form>
      <div className="chips">
        {IDEAS.map((q) => <button key={q} className="chip" disabled={busy} onClick={() => ask(q)}>{q}</button>)}
      </div>
      <div aria-live="polite">
        {answer && <p className="answer">{answer}</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </section>
  );
}