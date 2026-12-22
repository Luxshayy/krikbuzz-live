import { useState } from 'react';
import { overs } from '../utils/match.js';

const rate = (r, b) => (b ? ((r * 100) / b).toFixed(0) : '0');

function Card({ card }) {
  const e = card.extras;
  return (
    <>
      <div className="table-wrap">
        <table>
          <caption className="sr">{card.team} batting</caption>
          <thead><tr><th scope="col">Batter</th><th scope="col">R</th><th scope="col">B</th><th scope="col">4s</th><th scope="col">6s</th><th scope="col"><abbr title="Strike rate">SR</abbr></th></tr></thead>
          <tbody>{card.batters.map((b) => (
            <tr key={b.id} className={b.out ? '' : 'in'}>
              <th scope="row">{b.name}<small>{b.out ? b.dismissal : 'not out'}</small></th>
              <td><b>{b.runs}</b></td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td><td>{rate(b.runs, b.balls)}</td>
            </tr>
          ))}</tbody>
          <tfoot>
            <tr><th scope="row">Extras<small>{e.wides} wd, {e.noBalls} nb, {e.byes} b, {e.legByes} lb</small></th><td><b>{e.wides + e.noBalls + e.byes + e.legByes}</b></td><td colSpan={4} /></tr>
          </tfoot>
        </table>
      </div>
      {card.yetToBat.length > 0 && !card.ended && <p className="aside"><b>Yet to bat</b> {card.yetToBat.join(', ')}</p>}
      <div className="table-wrap">
        <table>
          <caption className="sr">Bowling against {card.team}</caption>
          <thead><tr><th scope="col">Bowler</th><th scope="col">O</th><th scope="col">M</th><th scope="col">R</th><th scope="col">W</th><th scope="col"><abbr title="Economy: runs per over">Econ</abbr></th></tr></thead>
          <tbody>{card.bowlers.map((b) => (
            <tr key={b.id}><th scope="row">{b.name}</th><td>{overs(b.balls)}</td><td>{b.maidens}</td><td>{b.runs}</td><td><b>{b.wickets}</b></td><td>{b.economy.toFixed(1)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      {card.fallOfWickets.length > 0 && <p className="aside"><b>Fall of wickets</b> {card.fallOfWickets.map((w) => `${w.runs}/${w.wicket} ${w.player} (${w.overs})`).join(', ')}</p>}
    </>
  );
}

export function Scorecard({ match }) {
  const [picked, setPicked] = useState(null);
  const n = picked && match.scorecard.some((c) => c.number === picked) ? picked : match.innings;
  const card = match.scorecard.find((c) => c.number === n) ?? match.scorecard[0];
  return (
    <section aria-label="Scorecard">
      <div className="row-head">
        <h2>{card.team} {card.runs}/{card.wickets} <span className="muted">({overs(card.legalBalls)})</span></h2>
        {match.scorecard.length > 1 && (
          <div className="segmented" role="group" aria-label="Innings">
            {match.scorecard.map((c) => <button type="button" key={c.number} aria-pressed={c.number === card.number} onClick={() => setPicked(c.number)}>{c.short}</button>)}
          </div>
        )}
      </div>
      <Card card={card} />
    </section>
  );
}
