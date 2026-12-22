import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/auth.jsx';
import { api } from '../services/api.js';
import { Notice } from './ui.jsx';

export function Chat({ matchId, messages, addChat, live }) {
  const { user, askToLogin } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const list = useRef(null);
  const stick = useRef(true);

  useEffect(() => { if (stick.current && list.current) list.current.scrollTop = list.current.scrollHeight; }, [messages]);
  useEffect(() => {
    if (!wait) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(event) {
    event.preventDefault();
    if (!user) { askToLogin('Create an account to join the chat.'); return; }
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const r = await api(`/matches/${matchId}/chat`, { method: 'POST', body: { text } });
      stick.current = true;
      addChat(r.message);
      setText('');
    } catch (e) {
      setError(e.message);
      if (e.status === 429) setWait(e.retryAfter ?? 5);
    } finally { setBusy(false); }
  }
  return (
    <section className="chat" aria-label="Fan chat">
      <h2>Fan chat</h2>
      <div className="messages" ref={list} role="log" aria-label="Messages" tabIndex={0}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        {!messages.length && <Notice title="Quiet in the stands">Say something about the match to start the chat.</Notice>}
        {messages.map((m) => (
          <p key={m.id} className={m.userId === user?.id ? 'mine' : ''}>
            <span className="meta"><b>{m.name}</b> <time dateTime={m.at}>{new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></span>
            {m.text}
          </p>
        ))}
      </div>
      <form onSubmit={send}>
        <label className="sr" htmlFor="chat-text">Message</label>
        <input id="chat-text" value={text} maxLength={280} onChange={(e) => setText(e.target.value)} placeholder={user ? 'Message the stands' : 'Log in to chat'} autoComplete="off" />
        <button className="primary" disabled={busy || wait > 0 || !live}>{wait > 0 ? `Wait ${wait}s` : busy ? 'Sending…' : 'Send'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {!live && <p className="muted">Sending is paused until you reconnect.</p>}
    </section>
  );
}
