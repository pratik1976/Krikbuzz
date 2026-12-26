import { useEffect, useRef, useState } from 'react';
import { api, saveSession } from '../api.js';

export default function Login({ onDone, onClose }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const set = (k) => (e) => setForm((current) => ({ ...current, [k]: e.target.value }));

  useEffect(() => {
    dialog.current?.querySelector('input')?.focus();
    const keydown = (event) => {
      if (event.key === 'Escape') onCloseRef.current();
      if (event.key !== 'Tab') return;
      const items = [...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
      if (!items.length) return;
      const firstItem = items[0], lastItem = items.at(-1);
      if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
      if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = mode === 'signup' ? form : { email: form.email, password: form.password };
      const session = await api(`/auth/${mode}`, { method: 'POST', body });
      saveSession(session);
      onDone(session);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="login-sheet" role="dialog" aria-modal="true" aria-label={mode === 'login' ? 'Log in' : 'Create account'} ref={dialog}>
        <button className="sheet-close" type="button" aria-label="Close" onClick={onClose}>×</button>
        <h2>{mode === 'login' ? 'Log in' : 'Create account'}</h2>
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <label>Name<input name="name" value={form.name} onChange={set('name')} required autoComplete="name" /></label>
          )}
          <label>Email<input name="email" type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
          <label>Password<input name="password" type="password" value={form.password} onChange={set('password')} required minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="primary-button" disabled={busy}>{busy ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Sign up'}</button>
        </form>
        <button className="mode-button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </section>
    </div>
  );
}