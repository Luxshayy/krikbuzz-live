import { useMemo, useState } from 'react';
import { plural } from '../utils/match.js';
import { BallMark, Notice } from './ui.jsx';

export function Summary({ summary }) {
  if (!summary) return null;
  return (
    <section className="summary" aria-label="Innings summary">
      <h2>{summary.team}, innings {summary.innings}</h2>
      <p>{summary.headline}</p>
      <ul>{summary.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
    </section>
  );
}

const FILTERS = [['all', 'Every ball'], ['key', 'Boundaries and wickets']];

export function Feed({ balls }) {
  const [filter, setFilter] = useState('all');
  const [count, setCount] = useState(40);
  const rows = useMemo(() => balls.filter((b) => filter === 'all' || b.boundary || b.wicket).reverse(), [balls, filter]);
  return (
    <section aria-label="Ball by ball">
      <div className="row-head">
        <h2>Ball by ball</h2>
        <div className="segmented" role="group" aria-label="Show">
          {FILTERS.map(([k, t]) => <button type="button" key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t}</button>)}
        </div>
      </div>
      {!rows.length && <Notice title="Nothing here yet">{filter === 'all' ? 'The first ball is on its way.' : 'The next boundary or wicket will show up here.'}</Notice>}
      <ol className="feed">
        {rows.slice(0, count).map((b) => (
          <li key={b.seq} className={b.wicket ? 'is-wicket' : ''}>
            {(b.overComplete || b.inningsComplete) && filter === 'all' && (
              <p className="over-end"><b>End of over {b.over}</b> {plural(b.overRuns, 'run')}, {b.score.short} {b.score.runs}/{b.score.wickets}{b.result && `. ${b.result.text}`}</p>
            )}
            <div className="feed-ball">
              <span className="when">{b.label}</span>
              <BallMark ball={b} />
              <div>
                <p className="line">{b.bowler.name} to {b.batter.name}</p>
                {b.commentary
                  ? <p className="say">{b.commentary.text}{b.commentary.source === 'ai' && <span className="ai" title="Written by AI from this ball's data">AI</span>}</p>
                  : <p className="say pending">{b.wicket ? `${b.wicket.player} ${b.wicket.text} ${b.wicket.runs}` : 'Commentary on its way'}</p>}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {rows.length > count && <button type="button" className="secondary wide" onClick={() => setCount((n) => n + 40)}>Show earlier balls</button>}
    </section>
  );
}
