import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { toast } from '../components/Toasts.jsx';
import { Button, Notice, Page, PageHead, Problem, Skeleton, Tag } from '../components/ui.jsx';
import { useAuth } from '../context/auth.jsx';
import { api } from '../services/api.js';
import { day } from './model.js';

/** Friendly matches people have reported. For the site's admins, and apart from match control. */
export function ReportsPage() {
  const { user, askToLogin } = useAuth();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api('/community/reports').then((r) => setList(r.reports)).catch((e) => setError(e.message)), []);
  const admin = user?.role === 'admin';
  useEffect(() => { if (admin) load(); }, [admin, load]);
  const settle = async ({ id, name, hidden }, what) => {
    setBusy(true);
    setError(null);
    try {
      await api(`/community/reports/${id}/${what}`, { method: 'POST', body: {} });
      toast(what === 'hide' ? `${name} is hidden.` : hidden ? `${name} is on the site again.` : `${name} stays on the site.`);
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Page className="community" title="Reported matches | Krikbuzz Live">
      <PageHead title="Reported matches" note="Friendly matches that people have reported. Hiding one takes it off the site until you show it again.">{admin && <Button to="/admin">Match control</Button>}</PageHead>
      {!admin && <Notice title="Only site admins can see this" action={user ? <Button to="/community">See friendly matches</Button> : <Button variant="primary" onClick={() => askToLogin('Use an admin account.', 'login')}>Log in</Button>}>{user ? 'Your account isn’t an admin of the site.' : 'Log in with an admin account.'}</Notice>}
      {error && <Problem>{error}</Problem>}
      {admin && !list && !error && <Skeleton lines={4} />}
      {list && !list.length && <Notice title="Nothing has been reported">Reports about public friendly matches show up here.</Notice>}
      <ul className="report-list">{list?.map((m) => (
        <li key={m.id}>
          <div className="row-head"><h2>{m.hidden ? m.name : <Link to={`/community/${m.id}`}>{m.name}</Link>}</h2>{m.hidden && <Tag tone="near">Hidden</Tag>}</div>
          <p className="muted">{m.teams.map((t) => t.name).join(' v ')}. Players: {m.players.join(', ')}.{m.description && ` “${m.description}”`}</p>
          <h3>{m.reasons.length === 1 ? 'What was reported' : `${m.reasons.length} reports`}</h3>
          <ul className="rules">{m.reasons.map((r, i) => <li key={i}>{r.text} <span className="muted small">{day(r.at)}</span></li>)}</ul>
          <div className="match-actions">
            {m.hidden ? <Button disabled={busy} onClick={() => settle(m, 'keep')}>Show it again</Button> : <><Button variant="danger" disabled={busy} onClick={() => settle(m, 'hide')}>Hide the match</Button><Button disabled={busy} onClick={() => settle(m, 'keep')}>Nothing wrong</Button></>}
          </div>
        </li>
      ))}</ul>
    </Page>
  );
}
