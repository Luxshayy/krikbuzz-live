import { useCallback, useEffect, useState } from 'react';
import { Notice, Skeleton } from '../components/ui.jsx';
import { useAuth } from '../context/auth.jsx';
import { api } from '../services/api.js';

const OUTCOMES = [['', 'Let the simulator decide'], ['dot', 'Dot ball'], ['one', 'Single'], ['four', 'Four'], ['six', 'Six'], ['two', 'Two'], ['three', 'Three'], ['wicket', 'Any wicket'],
  ['bowled', 'Bowled'], ['caught', 'Caught'], ['lbw', 'LBW'], ['run out', 'Run out'], ['stumped', 'Stumped'], ['hit wicket', 'Hit wicket'],
  ['wide', 'Wide'], ['noball', 'No-ball'], ['bye', 'Byes'], ['legbye', 'Leg byes']];
const MATCHES = [['demo', 'Demo match, fast'], ['feature', 'Feature match, paced']];

export function AdminPage() {
  const { user, askToLogin } = useAuth();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const admin = user?.role === 'admin';
  const load = useCallback(() => api('/admin/status').then((r) => { setS(r); setError(''); }).catch((e) => setError(e.message)), []);
  useEffect(() => {
    if (!admin) return undefined;
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [admin, load]);
  if (!admin) {
    return <main><Notice title="This page is for match admins" action={!user && <button type="button" className="primary" onClick={() => askToLogin('Log in with an admin account.')}>Log in</button>} /></main>;
  }

  async function bowl(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const r = await api(`/matches/${f.get('match')}/simulate`, { method: 'POST', body: { balls: Number(f.get('balls')), ...(f.get('outcome') ? { outcome: f.get('outcome') } : {}) } });
      setNote(`Bowled ${r.balls.length}, up to ball ${r.balls.at(-1).seq}.`);
      load();
    } catch (err) { setNote(err.message); } finally { setBusy(false); }
  }
  const sim = s?.simulator;
  return (
    <main className="admin">
      <h1>Match control</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!s ? <Skeleton /> : (
        <dl className="facts">
          <div><dt>Score</dt><dd>{s.match.score.short} {s.match.score.runs}/{s.match.score.wickets} ({s.match.score.overs})</dd></div>
          <div><dt>Simulator</dt><dd>{sim ? (sim.leader ? `Bowling every ${sim.intervalMs / 1000}s` : 'Standing by, another instance is bowling') : 'Runs in another process'}</dd></div>
          <div><dt>Fans watching</dt><dd>{s.viewers}</dd></div>
          <div><dt>Balls stored</dt><dd>{s.storedBalls.toLocaleString()}</dd></div>
          <div><dt>AI</dt><dd>{s.ai.provider === 'none' ? 'Not set up, using automatic lines' : s.ai.available ? `${s.ai.provider}, working` : `${s.ai.provider}, paused after errors`}</dd></div>
          <div><dt>Commentary since start</dt><dd>{sim ? `${sim.commentary.ai} AI, ${sim.commentary.auto} automatic` : 'Not known here'}</dd></div>
          <div><dt>Redis</dt><dd>{s.redis ? 'Connected' : 'Not used, one instance'}</dd></div>
          <div><dt>Memory</dt><dd>{s.memoryMb} MB</dd></div>
        </dl>
      )}
      <form className="control" onSubmit={bowl}>
        <h2>Bowl extra balls</h2>
        <label>Match<select name="match">{MATCHES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label>How many<input name="balls" type="number" min="1" max="30" defaultValue="1" required /></label>
        <label>Outcome<select name="outcome">{OUTCOMES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <button className="primary" disabled={busy}>{busy ? 'Bowling…' : 'Bowl'}</button>
        <p role="status" className="muted">{note}</p>
      </form>
    </main>
  );
}
