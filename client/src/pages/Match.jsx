import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Ask } from '../components/Ask.jsx';
import { Chat } from '../components/Chat.jsx';
import { Feed, Summary } from '../components/Feed.jsx';
import { Insights } from '../components/Insights.jsx';
import { Leaderboard, PredictCard, PredictionHistory, usePredictions } from '../components/Predict.jsx';
import { AtCrease, Scoreboard } from '../components/Scoreboard.jsx';
import { Scorecard } from '../components/Scorecard.jsx';
import { Boundary, Notice, Skeleton } from '../components/ui.jsx';
import { WicketAlerts } from '../components/WicketAlerts.jsx';
import { useMatch } from '../hooks/useMatch.js';
import { Stage } from '../stage/Stage.jsx';
import { usePresentation } from '../stage/usePresentation.js';
import { mark } from '../utils/match.js';

const TABS = [['live', 'Live'], ['scorecard', 'Scorecard'], ['predict', 'Predict'], ['ask', 'Ask'], ['insights', 'Insights'], ['chat', 'Chat']];

function useWide() {
  const [wide, setWide] = useState(() => matchMedia('(min-width: 1040px)').matches);
  useEffect(() => {
    const q = matchMedia('(min-width: 1040px)');
    const f = () => setWide(q.matches);
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return wide;
}

/** Only the moments worth interrupting for; reading out every ball would drown the page. */
function Announcer({ ball }) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (!ball) return;
    const score = `${ball.score.team} ${ball.score.runs} for ${ball.score.wickets}`;
    if (ball.wicket || ball.boundary) setText(`${mark(ball).label}. ${score}.`);
    else if (ball.overComplete) setText(`End of over ${ball.over}. ${score}.`);
  }, [ball]);
  return <p className="sr" aria-live="polite">{text}</p>;
}

export function MatchPage() {
  const { id } = useParams();
  const m = useMatch(id);
  const p = usePresentation(m);
  const [params, setParams] = useSearchParams();
  const wide = useWide();
  const tabs = wide ? TABS.filter(([k]) => k !== 'chat') : TABS;
  const wanted = params.get('tab');
  const tab = tabs.some(([k]) => k === wanted) ? wanted : 'live';
  const predictions = usePredictions(m.match, m.settled);
  const refs = useRef({});
  const go = (k) => setParams(k === 'live' ? {} : { tab: k }, { replace: true });

  useEffect(() => {
    if (p.match) document.title = `${p.match.score.short} ${p.match.score.runs}/${p.match.score.wickets} (${p.match.score.overs}) | Krikbuzz Live`;
  }, [p.match]);

  if (!m.match) {
    if (m.error?.status === 404) return <main><Notice title="There is no match here" action={<Link className="button primary" to="/match/demo">Open the live match</Link>} /></main>;
    if (m.error) return <main><Notice title="The match didn't load" action={<button type="button" className="primary" onClick={m.retry}>Try again</button>}>{m.error.message}</Notice></main>;
    return <main><Skeleton lines={8} /></main>;
  }
  // What fans read follows the stage. Predictions use the live match, so an over locks on time.
  const { balls } = p;
  const last = balls.at(-1);
  const match = { ...p.match, bowlerId: last?.bowler.id };
  const live = m.status === 'live';

  function onKey(e) {
    const i = tabs.findIndex(([k]) => k === tab);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const [k] = tabs[(to + tabs.length) % tabs.length];
    go(k);
    refs.current[k].focus();
  }
  return (
    <main className="match">
      <Announcer ball={last} />
      <div className="main-col">
        <Scoreboard match={match} balls={balls} status={m.status} viewers={m.viewers} savedAt={m.savedAt} stage={<Boundary><Stage match={match} balls={balls} p={p} /></Boundary>} />
        <div className="tabs" role="tablist" aria-label="Match sections" onKeyDown={onKey}>
          {tabs.map(([k, label]) => (
            <button type="button" key={k} ref={(el) => { refs.current[k] = el; }} role="tab" id={`tab-${k}`} aria-controls="panel" aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} onClick={() => go(k)}>{label}</button>
          ))}
        </div>
        <div className="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
          <Boundary key={tab}>
          {tab === 'live' && <>
            <AtCrease match={match} />
            <PredictCard match={m.match} predictions={predictions} live={live} />
            <WicketAlerts matchId={id} />
            <Summary summary={m.summary} />
            <Feed balls={balls} />
          </>}
          {tab === 'scorecard' && <Scorecard match={match} />}
          {tab === 'predict' && <>
            <PredictCard match={m.match} predictions={predictions} live={live} />
            <PredictionHistory mine={predictions.mine} />
            <Leaderboard match={match} live={live} settled={m.settled} />
          </>}
          {tab === 'ask' && <Ask match={match} />}
          {tab === 'insights' && <Insights match={match} balls={balls} />}
          {tab === 'chat' && <Chat matchId={id} messages={m.chat} addChat={m.addChat} live={live} />}
          </Boundary>
        </div>
      </div>
      {wide && <aside><Chat matchId={id} messages={m.chat} addChat={m.addChat} live={live} /></aside>}
    </main>
  );
}
