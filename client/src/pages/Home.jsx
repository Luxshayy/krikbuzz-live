import { Link } from 'react-router';
import { Scoreboard } from '../components/Scoreboard.jsx';
import { Boundary, Notice, Skeleton } from '../components/ui.jsx';
import { useMatch } from '../hooks/useMatch.js';
import { Stage } from '../stage/Stage.jsx';
import { usePresentation } from '../stage/usePresentation.js';

export function HomePage() {
  const m = useMatch('feature');
  const p = usePresentation(m);
  return (
    <main className="home">
      <h1>Every ball. Every moment. Every fan.</h1>
      <p className="lede">Follow the match as it happens, call the next over, and argue about it with everyone else watching.</p>
      <h2 className="sr">Live match</h2>
      {m.match ? (
        <>
          <Scoreboard match={p.match} balls={p.balls} status={m.status} viewers={m.viewers} savedAt={m.savedAt} heading="h3" stage={<Boundary><Stage match={p.match} balls={p.balls} p={p} /></Boundary>} />
          <div className="go"><Link className="button primary big" to="/match/feature">Open the match</Link><Link className="button big" to="/match/demo">Watch the fast demo match</Link></div>
          <nav className="doors" aria-label="Jump into the match">
            <Link to="/match/feature?tab=predict"><b>Predict an over</b><span>10 points for the right bucket, 3 for the one beside it.</span></Link>
            <Link to="/match/feature?tab=ask"><b>Ask the match</b><span>Top scorer, best over, last wicket. Straight from the data.</span></Link>
            <Link to="/match/feature?tab=scorecard"><b>Read the scorecard</b><span>Saved on your phone, so it opens without a signal.</span></Link>
          </nav>
        </>
      ) : m.error ? <Notice title="The live match didn't load" action={<button type="button" className="primary" onClick={m.retry}>Try again</button>}>{m.error.message}</Notice> : <Skeleton lines={6} />}
    </main>
  );
}
