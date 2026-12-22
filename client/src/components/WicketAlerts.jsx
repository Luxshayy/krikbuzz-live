import { useEffect, useState } from 'react';
import { useAuth } from '../context/auth.jsx';
import { api } from '../services/api.js';

const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = (key) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export function WicketAlerts({ matchId }) {
  const { user, askToLogin } = useAuth();
  const [on, setOn] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (supported) navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => setOn(Boolean(s))).catch(() => {});
  }, []);
  if (!supported) return null;

  async function toggle() {
    if (!user) { askToLogin('Create an account to get wicket alerts.'); return; }
    setNote('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const current = await reg.pushManager.getSubscription();
      if (current) {
        await api(`/matches/${matchId}/push`, { method: 'DELETE', body: { endpoint: current.endpoint } });
        await current.unsubscribe();
        setOn(false);
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        setNote('Notifications are blocked for this site. Allow them in your browser settings.');
        return;
      }
      const { key } = await api('/push/key');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
      const { endpoint, keys } = sub.toJSON();
      await api(`/matches/${matchId}/push`, { method: 'POST', body: { endpoint, keys } });
      setOn(true);
      setNote('On for the next three hours, at most one alert a minute.');
    } catch (e) { setNote(e.message || "Alerts couldn't be turned on in this browser."); }
  }
  return (
    <p className="alerts">
      <button type="button" className="quiet" aria-pressed={on} onClick={toggle}>{on ? 'Turn off wicket alerts' : 'Get wicket alerts'}</button>
      {note && <span className="muted" role="status">{note}</span>}
    </p>
  );
}
