import mongoose from 'mongoose';
import { Ball, InningsRecord, Match, OverResult } from '../../database/models.js';
import { HttpError } from '../../common/errors.js';
import { applyDelivery, createMatchState, currentInnings, nextOver, runRate, scoreOf } from '../cricket/engine.js';
import { generateDelivery } from '../cricket/generator.js';
import { DEMO_TEAMS } from '../cricket/teams.js';
import { toMessage } from './ballLog.js';

class StaleWrite extends Error {}

export async function ensureMatch(id = 'demo', { teams = DEMO_TEAMS, oversPerInnings = 20, title, venue = 'Marine Drive Oval, Mumbai' } = {}) {
  await Match.updateOne(
    { _id: id },
    { $setOnInsert: { title: title ?? `${teams[0].name} v ${teams[1].name}`, venue, seq: 0, state: createMatchState(teams, { oversPerInnings }) } },
    { upsert: true },
  );
}

export async function getMatch(id) {
  const match = typeof id === 'string' && id.length <= 64 ? await Match.findById(id).lean() : null;
  if (!match) throw new HttpError(404, 'match_not_found', 'There is no match with that id.');
  return match;
}

export class MatchService {
  constructor({ bus, log }) {
    this.bus = bus;
    this.log = log;
    this.queues = new Map();
  }

  /**
   * The only way a ball enters the system; the simulator and the admin
   * endpoint both use it. Calls for one match queue up in this process, and the
   * seq compare-and-set protects against any other process.
   */
  bowl(matchId, options = {}) {
    const run = (this.queues.get(matchId) ?? Promise.resolve()).then(() => this.#bowl(matchId, options));
    this.queues.set(matchId, run.catch(() => {}));
    return run;
  }

  async #bowl(matchId, { force, random, delivery } = {}) {
    for (let attempt = 1; ; attempt += 1) {
      const match = await getMatch(matchId);
      const { state: saved } = match;
      const before = saved.complete
        ? createMatchState(saved.teams, { oversPerInnings: saved.oversPerInnings, loop: saved.loop + 1 })
        : saved;
      const { state, ball } = applyDelivery(before, delivery ?? generateDelivery(before, { force, random }));
      const doc = { matchId, seq: match.seq + 1, loop: ball.loop, innings: ball.innings, over: ball.over, ts: Date.now(), data: ball };
      try {
        await this.#commit(match, state, doc);
        const message = toMessage(doc);
        this.bus.publish(message); // only ever after the commit
        return message;
      } catch (err) {
        if (!(err instanceof StaleWrite) || attempt >= 5) throw err;
        this.log?.warn({ matchId, seq: doc.seq }, 'another writer took this seq; retrying from the new state');
      }
    }
  }

  async #commit(match, state, doc) {
    const { matchId, loop, innings, over, seq, data: ball } = doc;
    await mongoose.connection.transaction(async (session) => {
      const r = await Match.updateOne({ _id: matchId, seq: match.seq }, { $set: { seq, state } }, { session });
      if (r.modifiedCount !== 1) throw new StaleWrite();
      await Ball.create([doc], { session });
      if (ball.overComplete || ball.inningsComplete) {
        await OverResult.create([{
          matchId, loop, innings, over, runs: ball.overRuns, wickets: ball.overWickets,
          inningsEnd: ball.inningsComplete, matchEnd: ball.matchComplete,
        }], { session });
      }
      if (ball.inningsComplete) {
        await InningsRecord.create([{
          matchId, loop, innings, seq, result: ball.result, card: publicInnings(state, state.innings[innings - 1]),
        }], { session });
      }
    }, { writeConcern: { w: 'majority' } });
  }
}

export function publicInnings(state, inn) {
  return {
    number: inn.number,
    ...scoreOf(state, inn),
    ended: inn.ended,
    extras: inn.extras,
    batters: inn.batters,
    yetToBat: state.teams.find((t) => t.id === inn.teamId).players.slice(inn.batters.length).map((p) => p.name),
    bowlers: inn.bowlers.map((b) => ({ ...b, economy: runRate(b.runs, b.balls) })),
    overs: inn.overs,
    partnership: inn.partnership,
    partnerships: inn.partnerships,
    fallOfWickets: inn.fallOfWickets,
  };
}

export function publicMatch(match) {
  const { state } = match;
  const inn = currentInnings(state);
  return {
    id: match._id,
    title: match.title,
    venue: match.venue,
    status: 'live',
    format: `T${state.oversPerInnings}`,
    seq: match.seq,
    loop: state.loop,
    innings: state.current,
    teams: state.teams.map(({ id, name, short, color }) => ({ id, name, short, color })),
    score: scoreOf(state),
    firstInnings: state.current === 2 ? scoreOf(state, state.innings[0]) : null,
    crease: { strikerId: inn.strikerId, nonStrikerId: inn.nonStrikerId },
    nextPrediction: nextOver(state),
    result: state.result,
  };
}

export const publicMatchDetail = (match) => ({
  ...publicMatch(match),
  scorecard: match.state.innings.map((i) => publicInnings(match.state, i)),
});
