import { useEffect, useState } from 'react';
import { api } from '../api.js';

const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const toBytes = (b64) => {
  const raw = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export default function AlertsButton() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.getRegistration()
      .then((reg) => reg?.pushManager.getSubscription())
      .then((s) => setOn(!!s))
      .catch(() => {});
  }, []);

  if (!supported) return null;

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      if (!import.meta.env.PROD) throw new Error('Wicket alerts work in the built app (localhost:4000), not the dev server.');
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (on) {
        if (existing) {
          await api('/push/unsubscribe', { method: 'POST', body: { endpoint: existing.endpoint } });
          await existing.unsubscribe();
        }
        setOn(false);
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        throw new Error('Notifications are blocked. Allow them in your browser settings.');
      }
      const { publicKey } = await api('/push/key');
      const sub = existing || await reg.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: toBytes(publicKey),
      });
      await api('/matches/demo/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
      setOn(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel alerts-panel">
      <div className="alert-copy">
        <strong>Wicket alerts</strong>
        <span>Get a notification when a wicket falls</span>
      </div>
      <button className={`toggle ${on ? 'on' : ''}`} type="button" role="switch" aria-checked={on}
        aria-label="Wicket alerts" disabled={busy} onClick={toggle}><i /></button>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}