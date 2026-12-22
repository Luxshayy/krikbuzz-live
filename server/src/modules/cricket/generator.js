import { currentInnings, eligibleBowlers, teamOf } from './engine.js';

/** [outcome, weight]. Tuned for a T20 total of roughly 150 to 180. */
const BASE = [
  ['dot', 31], ['one', 37], ['two', 7], ['three', 0.6], ['four', 11.5], ['six', 5],
  ['wicket', 4.6], ['wide', 3.4], ['noball', 0.6], ['bye', 0.6], ['legbye', 1.6],
];

function pick(weighted, random) {
  let r = random() * weighted.reduce((s, [, w]) => s + w, 0);
  for (const [value, w] of weighted) if ((r -= w) < 0) return value;
  return weighted.at(-1)[0];
}

function weightsFor(state) {
  const inn = currentInnings(state);
  const overs = inn.legalBalls / 6;
  const death = overs >= state.oversPerInnings * 0.8;
  const powerplay = overs < state.oversPerInnings * 0.3;
  const tail = inn.wickets >= 7;
  return BASE.map(([k, w]) => {
    if (death && (k === 'six' || k === 'four' || k === 'wicket')) return [k, w * 1.6];
    if (powerplay && k === 'four') return [k, w * 1.3];
    if (tail && (k === 'wicket' || k === 'dot')) return [k, w * 1.5];
    return [k, w];
  });
}

export const OUTCOMES = BASE.map(([k]) => k);

/** Choose a realistic next delivery. `force` fixes the outcome for admin demos. */
export function generateDelivery(state, { random = Math.random, force } = {}) {
  const inn = currentInnings(state);
  const d = { kind: 'legal' };
  if (!inn.over.started) {
    const pool = eligibleBowlers(state);
    // Use whoever has bowled least first, so nobody's quota runs out before the end.
    const used = (p) => inn.bowlers.find((b) => b.id === p.id)?.balls ?? 0;
    const least = Math.min(...pool.map(used));
    const fresh = pool.filter((p) => used(p) === least);
    d.bowlerId = fresh[Math.floor(random() * fresh.length)].id;
  }
  const fielders = teamOf(state, inn.bowlingId).players;
  const fielder = () => fielders[Math.floor(random() * fielders.length)].name;
  const outcome = force ?? pick(weightsFor(state), random);

  switch (outcome) {
    case 'one': d.batRuns = 1; break;
    case 'two': d.batRuns = 2; break;
    case 'three': d.batRuns = 3; break;
    case 'four': d.batRuns = 4; break;
    case 'six': d.batRuns = 6; break;
    case 'bye': d.byes = pick([[1, 8], [2, 1], [4, 1]], random); break;
    case 'legbye': d.legByes = pick([[1, 9], [2, 1]], random); break;
    case 'wide': d.kind = 'wide'; d.wideRuns = pick([[0, 9], [1, 1], [4, 0.5]], random); break;
    case 'noball': d.kind = 'noball'; d.batRuns = pick([[0, 4], [1, 4], [4, 1.5], [6, 1]], random); break;
    case 'wicket': {
      const type = inn.freeHit ? 'run out' : pick([['caught', 58], ['bowled', 20], ['lbw', 11], ['run out', 7], ['stumped', 4]], random);
      d.wicket = { type, fielder: type === 'stumped' ? fielders[2].name : fielder() };
      if (type === 'run out') {
        d.wicket.out = random() < 0.5 ? 'striker' : 'nonStriker';
        d.batRuns = random() < 0.4 ? 1 : 0;
      }
      break;
    }
    default: break;
  }
  return d;
}
