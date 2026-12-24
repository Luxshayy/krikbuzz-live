import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Summary } from '../components/Feed.jsx';
import { Kit } from '../components/icons.jsx';
import { Equation, Scoreboard } from '../components/Scoreboard.jsx';
import { BoardSkeleton, Boundary, Button, Notice, Page, Tag } from '../components/ui.jsx';
import { useMatch } from '../hooks/useMatch.js';
import { api } from '../services/api.js';
import { Stage } from '../stage/Stage.jsx';
import { usePresentation } from '../stage/usePresentation.js';

const CommunitySection = lazy(() => import('../community/HomeSection.jsx').then((m) => ({ default: m.CommunitySection })));
const REFRESH = 15_000;

/** The match that isn't featured. A glance is enough here, so it is asked for now and then instead of over a live connection. */
function useOtherMatch(featured) {
  const [match, setMatch] = useState(null);
  useEffect(() => {
    let on = true;
    const load = () => document.visibilityState === 'visible' && api('/matches').then((r) => on && setMatch(r.matches.find((m) => m.id !== featured) ?? null)).catch(() => {});
    load();
    const timer = setInterval(load, REFRESH);
    document.addEventListener('visibilitychange', load);
    return () => { on = false; clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [featured]);
  return match;
}

function OtherMatch({ match }) {
  const { score, teams } = match;
  return (
    <section className="other" aria-labelledby="other-title">
      <h2 id="other-title">Also live</h2>
      <article className="match-card">
        <div className="match-card-head"><h3><Link to={`/match/${match.id}`}>{match.title}</Link></h3><Tag tone="live"><span className="lamp" aria-hidden="true" />Live</Tag></div>
        <p className="muted small">{match.format}, {match.venue}</p>
        <p className="match-card-score">
          <span><Kit color={teams.find((t) => t.id === score.teamId).color} />{score.team}</span>
          <span className="num"><b>{score.runs}/{score.wickets}</b> <span className="muted">{score.overs} overs</span></span>
        </p>
        <Equation match={match} />
        <p className="muted small">A quick match, with a ball every two seconds.</p>
      </article>
    </section>
  );
}

const DOORS = [
  ['predict', 'Call the next over', 'Pick how many runs it goes for. 10 points for the right range, 3 for the one beside it.'],
  ['ask', 'Ask the match', 'Top scorer, best over, last wicket: ask in your own words and get the figures.'],
  ['scorecard', 'Read the scorecard', 'Every batter, bowler and stand. It stays on your device, so it opens without a signal.'],
];

export function HomePage() {
  const m = useMatch('feature');
  const p = usePresentation(m);
  const other = useOtherMatch('feature');
  const lastResult = m.summaries.find((s) => s.innings === 2 && s.seq <= (p.balls.at(-1)?.seq ?? 0));
  return (
    <Page className="home" title="Krikbuzz Live: cricket, ball by ball">
      <div className="hero">
        <h1>Every ball. Every moment. Every fan.</h1>
        <p>Watch it live, call the next over, and talk about it with everyone watching.</p>
      </div>
      {m.match ? (
        <Scoreboard match={p.match} balls={p.balls} status={m.status} viewers={m.viewers} savedAt={m.savedAt} heading="h2" to="/match/feature" stage={<Boundary><Stage match={p.match} balls={p.balls} p={p} /></Boundary>}>
          <Button className="open" variant="primary" size="lg" to="/match/feature">Open the match</Button>
        </Scoreboard>
      ) : m.error ? <Notice title="The live match didn’t load" action={<Button variant="primary" onClick={m.retry}>Try again</Button>}>{m.error.message}</Notice> : <BoardSkeleton />}
      <div className="home-more">
        {other && <OtherMatch match={other} />}
        <Summary summary={lastResult} title="Last result" />
      </div>
      <nav className="doors" aria-label="What you can do in the match">
        {DOORS.map(([tab, title, text]) => <Link key={tab} to={`/match/feature?tab=${tab}`}><b>{title}</b><span>{text}</span></Link>)}
      </nav>
      <Boundary><Suspense fallback={null}><CommunitySection /></Suspense></Boundary>
    </Page>
  );
}
