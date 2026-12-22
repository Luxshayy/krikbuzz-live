import { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { plural } from '../utils/match.js';
import { Notice, Skeleton } from './ui.jsx';

const W = 640;
const H = 170;

/** Runs per over. One chart per innings on a shared scale, so the two compare directly. */
function OverChart({ card, color, max, total }) {
  const [hover, setHover] = useState(null);
  const slot = (W - 30) / total;
  const y = (r) => H - 22 - (r / max) * (H - 50);
  const o = hover !== null && card.overs[hover];
  const ticks = [0, Math.round(max / 2), max];
  return (
    <figure className="chart">
      <figcaption><b>{card.team}</b> <span className="muted" aria-live="off">{o ? `Over ${o.over}: ${plural(o.runs, 'run')}${o.wickets ? `, ${plural(o.wickets, 'wicket')}` : ''}, ${o.bowler}` : 'runs in each over'}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Runs per over for ${card.team}. The table below has every value.`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => <g key={t}><line x1="26" x2={W} y1={y(t)} y2={y(t)} className="grid" /><text x="20" y={y(t) + 4} textAnchor="end">{t}</text></g>)}
        {card.overs.map((v, i) => {
          const x = 30 + i * slot;
          const w = Math.min(24, slot - 4);
          const top = y(v.runs);
          const h = H - 22 - top;
          const r = Math.min(4, h);
          return (
            <g key={v.over} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={x} y="0" width={slot} height={H} fill="transparent" />
              {h > 0 && <path d={`M${x} ${H - 22}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} fill={color} opacity={hover === null || hover === i ? 1 : 0.5} />}
              {Array.from({ length: v.wickets }, (_, k) => <circle key={k} cx={x + w / 2} cy={top - 9 - k * 11} r="4.500" className="wkt" />)}
            </g>
          );
        })}
        {[1, 5, 10, 15, 20].filter((n) => n <= total).map((n) => <text key={n} x={30 + (n - 1) * slot + Math.min(24, slot - 4) / 2} y={H - 5} textAnchor="middle">{n}</text>)}
      </svg>
    </figure>
  );
}

function stats(balls) {
  const legal = balls.filter((b) => b.kind === 'legal');
  const runs = balls.reduce((n, b) => n + b.runs, 0);
  const inBoundaries = balls.reduce((n, b) => n + (b.boundary ?? 0), 0);
  return {
    dots: legal.length ? Math.round((legal.filter((b) => b.runs === 0).length * 100) / legal.length) : 0,
    boundaries: balls.filter((b) => b.boundary).length,
    share: runs ? Math.round((inBoundaries * 100) / runs) : 0,
    kinds: [['Dots', (b) => b.batRuns === 0 && b.kind !== 'wide'], ['Ones', (b) => b.batRuns === 1], ['Twos', (b) => b.batRuns === 2], ['Threes', (b) => b.batRuns === 3], ['Fours', (b) => b.batRuns === 4], ['Sixes', (b) => b.batRuns === 6]]
      .map(([k, f]) => [k, balls.filter(f).length]),
  };
}

export function Insights({ match, balls }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let on = true;
    setHistory(null);
    setError(null);
    api(`/matches/${match.id}/feed?scope=loop`).then((r) => on && setHistory(r.balls)).catch((e) => on && setError(e));
    return () => { on = false; };
  }, [match.id, match.loop]);

  const byInnings = useMemo(() => {
    if (!history) return {};
    const seen = new Map([...history, ...balls].filter((b) => b.loop === match.loop).map((b) => [b.seq, b]));
    return Object.fromEntries([1, 2].map((n) => [n, stats([...seen.values()].filter((b) => b.innings === n))]));
  }, [history, balls, match.loop]);

  if (error) return <Notice title="Insights didn't load">{error.message}</Notice>;
  if (!history) return <Skeleton lines={6} />;
  const cards = match.scorecard;
  const max = Math.max(12, ...cards.flatMap((c) => c.overs.map((o) => o.runs)));
  const total = parseInt(match.format.slice(1), 10);
  const color = (c) => match.teams.find((t) => t.id === c.teamId).color;
  const best = (c) => [...c.partnerships, c.partnership].reduce((a, p) => (p.runs > a.runs ? p : a), { runs: 0, batters: [] });
  const rows = [
    ['Run rate', (c) => c.runRate.toFixed(2)],
    ['Fours and sixes', (c) => byInnings[c.number].boundaries],
    ['Runs in boundaries', (c) => `${byInnings[c.number].share}%`],
    ['Dot balls', (c) => `${byInnings[c.number].dots}%`],
    ['Best partnership', (c) => best(c).runs],
  ];
  const kinds = byInnings[match.innings].kinds;
  const most = Math.max(1, ...kinds.map(([, n]) => n));
  return (
    <section className="insights" aria-label="Insights">
      <h2>Over by over</h2>
      {cards.some((c) => c.overs.length) ? (
        <>
          <p className="legend"><svg viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.500" className="wkt" /></svg> a wicket</p>
          {cards.filter((c) => c.overs.length).map((c) => <OverChart key={c.number} card={c} color={color(c)} max={max} total={total} />)}
          <details>
            <summary>Show as a table</summary>
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">Over</th>{cards.map((c) => <th scope="col" key={c.number}>{c.short}</th>)}</tr></thead>
              <tbody>{Array.from({ length: Math.max(...cards.map((c) => c.overs.length)) }, (_, i) => (
                <tr key={i}><th scope="row">{i + 1}</th>{cards.map((c) => <td key={c.number}>{c.overs[i] ? `${c.overs[i].runs}${c.overs[i].wickets ? ` (${c.overs[i].wickets}w)` : ''}` : ''}</td>)}</tr>
              ))}</tbody>
            </table></div>
          </details>
        </>
      ) : <Notice title="No completed overs yet">The chart starts after the first over.</Notice>}
      <h2>How {match.score.team} are scoring</h2>
      <dl className="bars">{kinds.map(([k, n]) => (
        <div key={k}><dt>{k}</dt><dd><span className="bar" style={{ width: `${(n / most) * 82}%`, background: color(match.score) }} /><b>{n}</b></dd></div>
      ))}</dl>
      <h2>Side by side</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col"><span className="sr">Measure</span></th>{cards.map((c) => <th scope="col" key={c.number}>{c.short}</th>)}</tr></thead>
        <tbody>{rows.map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{cards.map((c) => <td key={c.number}>{f(c)}</td>)}</tr>)}</tbody>
      </table></div>
    </section>
  );
}
