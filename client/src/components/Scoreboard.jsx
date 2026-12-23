import { overs, surname } from '../utils/match.js';
import { BallMark } from './ui.jsx';

const LABEL = { live: 'Live', connecting: 'Connecting', reconnecting: 'Reconnecting', offline: 'Offline' };

export function LiveStatus({ status, viewers, savedAt }) {
  const saved = status !== 'live' && savedAt;
  return (
    <p className={`status ${status}`} role="status">
      <span className="lamp" aria-hidden="true" />
      {LABEL[status]}
      {status === 'live' && viewers > 0 && <span className="muted"> with {viewers} watching</span>}
      {saved && <span className="muted">Score saved at {new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
      {!saved && (status === 'offline' || status === 'reconnecting') && <span className="muted">Missed balls will catch up</span>}
    </p>
  );
}

/** The over in progress: six numbered places on the pitch that fill as balls land. */
export function OverRail({ balls }) {
  const last = balls.at(-1);
  if (!last) return null;
  const over = balls.filter((b) => b.loop === last.loop && b.innings === last.innings && b.over === last.over);
  const left = last.overComplete || last.inningsComplete ? 0 : 6 - over.filter((b) => b.kind === 'legal').length;
  return (
    <div className="rail">
      <p><b>Over {last.over}</b> <span className="muted">{surname(last.bowler.name)} bowling</span></p>
      <ol aria-label={`Balls in over ${last.over}`}>
        {over.map((b) => <li key={b.seq}><BallMark ball={b} fresh={b === last} /></li>)}
        {Array.from({ length: left }, (_, i) => <li key={`e${i}`} aria-hidden="true"><span className="ball empty" /></li>)}
      </ol>
      <p className="rail-runs"><b>{last.overRuns}</b> <span className="muted">from it</span></p>
    </div>
  );
}

export function Scoreboard({ match, balls, status, viewers, savedAt, stage, heading: Heading = 'h1' }) {
  const { score, firstInnings, teams, result } = match;
  const team = teams.find((t) => t.id === score.teamId);
  const other = teams.find((t) => t.id !== score.teamId);
  return (
    <section className={`board${stage ? ' staged' : ''}`} style={{ '--team': team.color }} aria-label="Scoreboard">
      <div className="board-top">
        <Heading>{match.title}</Heading>
        <LiveStatus status={status} viewers={viewers} savedAt={savedAt} />
      </div>
      {stage}
      <div className="board-main">
        <div>
          <p className="batting">{score.team}</p>
          <p className="total"><span className="digits" key={score.runs}>{score.runs}</span><span className="slash">/</span><span className="digits fell" key={`w${score.wickets}`}>{score.wickets}</span></p>
        </div>
        <dl>
          <div><dt>Overs</dt><dd>{score.overs}</dd></div>
          <div><dt>Run rate</dt><dd>{score.runRate.toFixed(2)}</dd></div>
          {score.requiredRate !== null && !result && <div><dt>Need per over</dt><dd>{score.requiredRate.toFixed(2)}</dd></div>}
        </dl>
      </div>
      <p className="equation">
        {result ? <b>{result.text}. Next match starts now.</b>
          : firstInnings ? <><b>{score.required} needed from {score.ballsLeft}</b> <span className="muted">{other.name} made {firstInnings.runs}/{firstInnings.wickets}</span></>
            : <span className="muted">First innings. {other.name} to bat next.</span>}
      </p>
      {balls && <OverRail balls={balls} />}
    </section>
  );
}

export function AtCrease({ match }) {
  const card = match.scorecard.find((c) => c.number === match.innings);
  if (!card) return null;
  const { strikerId, nonStrikerId } = match.crease;
  const bats = [strikerId, nonStrikerId].map((id) => card.batters.find((b) => b.id === id)).filter((b) => b && !b.out);
  const bowler = card.bowlers.find((b) => b.id === match.bowlerId);
  return (
    <section className="crease" aria-label="At the crease">
      {bats.map((b) => (
        <p key={b.id}><span>{b.name}{b.id === strikerId && <span className="strike" role="img" aria-label="on strike" />}</span><span><b>{b.runs}</b> <span className="muted">({b.balls})</span></span></p>
      ))}
      {bowler && <p className="bowling"><span>{bowler.name}</span><span><b>{bowler.wickets}/{bowler.runs}</b> <span className="muted">({overs(bowler.balls)})</span></span></p>}
    </section>
  );
}
