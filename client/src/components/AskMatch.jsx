import { useState } from 'react';
import { api } from '../api.js';

const IDEAS = ['Who is the top scorer?', 'What is the run rate?', 'How many sixes so far?', 'Who has taken the most wickets?'];
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function AskMatch() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(true);

  async function ask(q) {
    const text = (q ?? question).trim();
    if (!text) return;
    setQuestion(text);
    setBusy(true);
    setError('');
    try {
      const res = await api('/matches/demo/ask', { method: 'POST', body: { question: text } });
      setAnswer(res.answer);
      if (speak && 'speechSynthesis' in window) {
        speechSynthesis.cancel();
        const voice = new SpeechSynthesisUtterance(res.answer);
        voice.lang = 'en-IN';
        speechSynthesis.speak(voice);
      }
    } catch (err) {
      setAnswer('');
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function listen() {
    setError('');
    const r = new Recognition();
    r.lang = 'en-IN';
    r.interimResults = false;
    r.onresult = (e) => ask(e.results[0][0].transcript);
    r.onerror = (e) => setError(e.error === 'not-allowed'
      ? 'Microphone access is blocked. Allow it in your browser settings.'
      : 'Could not hear that. Please try again.');
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  }

  return (
    <section className="card" aria-label="Ask the match">
      <h2>Ask the match</h2>
      <p className="muted">Answers come from the recorded balls of this match only.</p>
      <form className="row" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200}
          placeholder="Ask anything about the match" aria-label="Your question" />
        {Recognition && (
          <button type="button" className="mic" onClick={listen} disabled={busy || listening}
            aria-label={listening ? 'Listening' : 'Ask by voice'}>{listening ? '...' : '🎤'}</button>
        )}
        <button className="primary" disabled={busy || !question.trim()}>{busy ? '...' : 'Ask'}</button>
      </form>
      {listening && <p className="muted" role="status">Listening... ask your question now.</p>}
      <label className="check">
        <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} />
        Read answers aloud
      </label>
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