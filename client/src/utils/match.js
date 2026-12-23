const upsert = (rows, row) => (rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? { ...r, ...row } : r)) : [...rows, row]);

/** Advance a match snapshot by one ball, using only values the server sent. */
export function applyBall(match, b) {
  if (b.seq <= match.seq) return match;
  const fresh = b.loop !== match.loop;
  let cards = fresh ? [] : match.scorecard;
  const card = cards.find((c) => c.number === b.innings) ?? {
    number: b.innings, batters: [], bowlers: [], overs: [], yetToBat: [], fallOfWickets: [], partnerships: [], partnership: { runs: 0, balls: 0, batters: [] }, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
  };
  const extras = Object.fromEntries(Object.entries(card.extras).map(([k, v]) => [k, v + b.extras[k]]));
  const next = {
    ...card, ...b.score, extras,
    ended: b.inningsComplete,
    batters: b.batters.reduce(upsert, card.batters),
    yetToBat: card.yetToBat.filter((n) => !b.batters.some((x) => x.name === n)),
    bowlers: upsert(card.bowlers, { ...b.bowling, economy: b.bowling.balls ? Math.round((b.bowling.runs * 600) / b.bowling.balls) / 100 : 0 }),
    overs: b.overComplete || b.inningsComplete ? [...card.overs, { over: b.over, runs: b.overRuns, wickets: b.overWickets, bowler: b.bowler.name }] : card.overs,
    fallOfWickets: b.wicket ? [...card.fallOfWickets, { wicket: b.score.wickets, runs: b.score.runs, overs: b.score.overs, player: b.wicket.player }] : card.fallOfWickets,
  };
  cards = [...cards.filter((c) => c.number !== b.innings), next].sort((x, y) => x.number - y.number);
  return {
    ...match, seq: b.seq, loop: b.loop, innings: b.innings, score: b.score, crease: b.crease, nextPrediction: b.nextPrediction, result: b.result, scorecard: cards,
    firstInnings: b.innings === 2 ? cards.find((c) => c.number === 1) ?? match.firstInnings : null,
  };
}

/** What goes inside a ball marker, and the words a screen reader hears. */
export function mark(b) {
  if (b.wicket) return { text: 'W', kind: 'wicket', label: `Wicket, ${b.wicket.player}` };
  if (b.kind === 'wide') return { text: b.runs > 1 ? `${b.runs}wd` : 'wd', kind: 'extra', label: `${b.runs} wide` };
  if (b.kind === 'noball') return { text: b.batRuns ? `${b.batRuns}nb` : 'nb', kind: b.boundary ? 'boundary' : 'extra', label: `No-ball, ${plural(b.runs, 'run')}` };
  if (b.extras.byes) return { text: `${b.extras.byes}b`, kind: 'extra', label: `${b.extras.byes} byes` };
  if (b.extras.legByes) return { text: `${b.extras.legByes}lb`, kind: 'extra', label: `${b.extras.legByes} leg byes` };
  if (b.boundary === 6) return { text: '6', kind: 'six', label: 'Six' };
  if (b.boundary === 4) return { text: '4', kind: 'boundary', label: 'Four' };
  return { text: b.batRuns ? String(b.batRuns) : '•', kind: b.batRuns ? 'run' : 'dot', label: b.batRuns ? `${b.batRuns} run${b.batRuns > 1 ? 's' : ''}` : 'Dot ball' };
}

export const overs = (balls) => `${Math.floor(balls / 6)}.${balls % 6}`;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const surname = (name) => name.split(' ').at(-1);
