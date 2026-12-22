import { Link } from 'react-router';
import { Scoreboard } from '../components/Scoreboard.jsx';
import { Notice, Skeleton } from '../components/ui.jsx';
import { useMatch } from '../hooks/useMatch.js';

export function HomePage() {
  const m = useMatch('demo');
  return (
    <main className="home">
      <h1>Every ball. Every moment. Every fan.</h1>
      <p className="lede">Follow the match as it happens, call the next over, and argue about it with everyone else watching.</p>
      <h2 className="sr">Live match</h2>
      {m.match ? (
        <>
          <Scoreboard match={m.match} balls={m.balls} status={m.status} viewers={m.viewers} savedAt={m.savedAt} heading="h3" />
          <Link className="button primary big" to="/match/demo">Open the match</Link>
          <nav className="doors" aria-label="Jump into the match">
            <Link to="/match/demo?tab=predict"><b>Predict an over</b><span>10 points for the right bucket, 3 for the one beside it.</span></Link>
            <Link to="/match/demo?tab=ask"><b>Ask the match</b><span>Top scorer, best over, last wicket. Straight from the data.</span></Link>
            <Link to="/match/demo?tab=scorecard"><b>Read the scorecard</b><span>Saved on your phone, so it opens without a signal.</span></Link>
          </nav>
        </>
      ) : m.error ? <Notice title="The live match didn't load" action={<button type="button" className="primary" onClick={m.retry}>Try again</button>}>{m.error.message}</Notice> : <Skeleton lines={6} />}
    </main>
  );
}
