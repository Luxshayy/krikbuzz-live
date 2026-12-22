import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/auth.jsx';
import { api } from '../services/api.js';
import { plural } from '../utils/match.js';
import { Notice, Skeleton } from './ui.jsx';

export const BUCKETS = ['0-5', '6-10', '11+'];

export function usePredictions(match, settled) {
  const { user } = useAuth();
  const [mine, setMine] = useState([]);
  const id = match?.id;
  const load = useCallback(() => (user && id ? api(`/matches/${id}/predictions/me`).then((r) => setMine(r.predictions)).catch(() => {}) : setMine([])), [id, user]);
  useEffect(() => {
    const t = setTimeout(load, settled ? Math.random() * 800 : 0);
    return () => clearTimeout(t);
  }, [load, settled]);
  return { mine, add: (p) => setMine((m) => [p, ...m.filter((x) => x.id !== p.id)]), reload: load };
}

export function PredictCard({ match, predictions, live }) {
  const { user, askToLogin } = useAuth();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const next = match.nextPrediction;
  const key = next && `${match.loop}.${next.innings}.${next.over}`;
  useEffect(() => setError(''), [key]);
  if (!next) return <section className="predict"><h2>Predictions open when the next match starts</h2></section>;
  const same = (p) => p.loop === match.loop && p.innings === next.innings && p.over === next.over;
  const placed = predictions.mine.find(same);
  const latest = predictions.mine.find((p) => p.status === 'scored');
  const inPlay = predictions.mine.find((p) => p.status === 'pending' && !same(p) && p.loop === match.loop);

  async function choose(bucket) {
    if (!user) { askToLogin('Create an account to predict overs and earn points.'); return; }
    setBusy(bucket);
    setError('');
    try {
      const r = await api(`/matches/${match.id}/predictions`, { method: 'POST', body: { ...next, bucket } });
      predictions.add(r.prediction);
    } catch (e) {
      setError(e.message);
      if (e.code === 'already_predicted') predictions.reload();
    } finally { setBusy(null); }
  }
  return (
    <section className="predict" aria-labelledby="predict-title">
      <h2 id="predict-title">How many runs in over {next.over}{next.innings !== match.innings ? ' of the chase' : ''}?</h2>
      <div className="buckets" role="group" aria-label="Runs">
        {BUCKETS.map((b) => (
          <button type="button" key={b} disabled={Boolean(placed) || busy !== null || !live} aria-pressed={placed?.bucket === b} onClick={() => choose(b)}>
            <b>{b.replace('-', '–')}</b><span>{placed?.bucket === b ? 'Your pick' : busy === b ? 'Saving…' : 'runs'}</span>
          </button>
        ))}
      </div>
      <p className="muted" role="status">
        {error ? <span className="error">{error}</span>
          : !live ? 'Predictions need a live connection.'
            : placed ? `Locked in. Over ${next.over} is scored when it ends.`
              : inPlay ? `Over ${inPlay.over} is in play: you said ${inPlay.bucket}.`
                : latest ? `Over ${latest.over} went for ${latest.runs}: you earned ${plural(latest.points, 'point')}.`
                  : 'Right bucket 10 points, the one beside it 3. Closes when the over starts.'}
      </p>
    </section>
  );
}

const outcome = (p) => (p.status === 'pending' ? 'In play' : p.status === 'void' ? 'Not bowled' : `${plural(p.runs, 'run')}`);

export function Leaderboard({ match, live, settled }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api(`/matches/${match.id}/leaderboard`).then((d) => { setData(d); setError(null); }).catch(setError), settled ? Math.random() * 800 : 0);
    return () => clearTimeout(t);
  }, [match.id, user, settled]);
  const rows = data?.leaderboard;
  return (
    <section aria-label="Leaderboard">
      <h2>Leaderboard</h2>
      {!data && !error && <Skeleton />}
      {error && !data && <Notice title="The leaderboard didn't load">{error.message}</Notice>}
      {rows?.length === 0 && <Notice title="Nobody has predicted yet">Pick a bucket above and you go straight to the top.</Notice>}
      {rows?.length > 0 && (
        <div className="table-wrap"><table className="board-table">
          <thead><tr><th scope="col">Rank</th><th scope="col">Fan</th><th scope="col">Exact</th><th scope="col">Points</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.userId} className={r.userId === user?.id ? 'me' : ''}><td>{r.rank}</td><th scope="row">{r.name}{r.userId === user?.id && ' (you)'}</th><td>{r.exact}</td><td><b>{r.points}</b></td></tr>)}
            {data.me && !rows.some((r) => r.userId === data.me.userId) && <tr className="me"><td>{data.me.rank}</td><th scope="row">{data.me.name} (you)</th><td>{data.me.exact}</td><td><b>{data.me.points}</b></td></tr>}
          </tbody>
        </table></div>
      )}
      {!live && data && <p className="muted">Reconnecting. Points may be behind.</p>}
    </section>
  );
}

export function PredictionHistory({ mine }) {
  if (!mine.length) return null;
  return (
    <section aria-label="Your predictions">
      <h2>Your predictions</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Over</th><th scope="col">Your pick</th><th scope="col">Result</th><th scope="col">Points</th></tr></thead>
        <tbody>{mine.slice(0, 12).map((p) => (
          <tr key={p.id}><th scope="row">{p.over}<small>Innings {p.innings}</small></th><td>{p.bucket}</td><td>{outcome(p)}</td><td><b>{p.points ?? ''}</b></td></tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}
