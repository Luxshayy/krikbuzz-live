import { z } from 'zod';
import { Ball, Commentary, Match } from '../../database/models.js';
import { isGrounded, rosterWords } from './grounding.js';

const SYSTEM = `You write live cricket commentary. For each ball in the input write ONE lively line of at most 22 words.
Rules:
- Use only the facts given for that ball. Name the batter, or the bowler when a wicket falls.
- Never mention where the ball went, the shot, the delivery type, its speed, the crowd, the weather or records: you were not told them.
- Never add a number, score, milestone or player that is not in that ball's facts.
- Return exactly one line per ball, each with its id.`;

const schema = {
  type: 'object',
  properties: {
    lines: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, text: { type: 'string' } }, required: ['id', 'text'] } },
  },
  required: ['lines'],
};
const validate = z.object({ lines: z.array(z.object({ id: z.coerce.number(), text: z.string() })) });

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function describe(b) {
  if (b.wicket) return `WICKET, ${b.wicket.player} is out ${b.wicket.text} for ${b.wicket.runs} from ${plural(b.wicket.balls, 'ball')}${b.runs ? `, ${plural(b.runs, 'run')} completed` : ''}`;
  if (b.kind === 'wide') return b.runs > 1 ? `wide, ${b.runs} runs in total` : 'wide, 1 run';
  if (b.kind === 'noball') return `no-ball${b.batRuns ? `, plus ${b.batRuns} off the bat` : ''}, free hit next`;
  if (b.extras.byes) return plural(b.extras.byes, 'bye');
  if (b.extras.legByes) return plural(b.extras.legByes, 'leg bye');
  if (b.batRuns === 6) return 'SIX runs';
  if (b.batRuns === 4) return 'FOUR runs';
  return b.batRuns ? plural(b.batRuns, 'run') : 'dot ball, no run';
}

function facts(seq, b) {
  const bat = b.batters.find((x) => x.id === b.batter.id);
  return {
    id: seq, bowler: b.bowler.name, batter: b.batter.name, result: describe(b),
    batterNow: `${bat.runs} off ${bat.balls}`,
    score: `${b.score.team} ${b.score.runs}/${b.score.wickets}`,
    ...(b.overComplete ? { endOfOver: `${b.overRuns} runs from over ${b.over}` } : {}),
    ...(b.matchComplete ? { matchResult: b.result.text } : {}),
  };
}

/** Built from the ball itself; used when the AI is off, over quota, or wrong. */
export function autoLine(seq, b) {
  const { batter, bowler, score } = b;
  const v = (...options) => options[seq % options.length];
  const total = `${score.short} ${score.runs}/${score.wickets}`;
  let line;
  if (b.wicket) line = v(`Gone! ${b.wicket.player} ${b.wicket.text}, out for ${b.wicket.runs}. ${total}.`, `Wicket! ${b.wicket.player} departs for ${b.wicket.runs}, ${b.wicket.text}. ${total}.`);
  else if (b.kind === 'wide') line = v(`${bowler.name} strays and gives away ${plural(b.runs, 'wide')}.`, `Wide called against ${bowler.name}. ${total}.`);
  else if (b.kind === 'noball') line = `No-ball from ${bowler.name}${b.batRuns ? `, and ${batter.name} adds ${b.batRuns}` : ''}. Free hit to come.`;
  else if (b.batRuns === 6) line = v(`Six! ${batter.name} takes on ${bowler.name} and clears the rope.`, `Maximum for ${batter.name}! ${total}.`);
  else if (b.batRuns === 4) line = v(`Four! ${batter.name} finds the boundary off ${bowler.name}.`, `${batter.name} picks up four. ${total}.`);
  else if (b.extras.byes || b.extras.legByes) line = `${describe(b)[0].toUpperCase()}${describe(b).slice(1)} added to the total. ${total}.`;
  else if (b.batRuns) line = v(`${batter.name} takes ${b.batRuns} off ${bowler.name}.`, `${plural(b.batRuns, 'run')} to ${batter.name}. ${total}.`);
  else line = v(`Dot ball. ${bowler.name} keeps ${batter.name} quiet.`, `No run. ${bowler.name} to ${batter.name}.`, `${batter.name} can't score off ${bowler.name}.`);
  if (b.matchComplete) line += ` ${b.result.text}!`;
  else if (b.overComplete) line += ` ${plural(b.overRuns, 'run')} from the over.`;
  return line;
}

export const commentaryRequest = (balls) => ({ system: SYSTEM, schema, validate, prompt: JSON.stringify(balls.map((d) => facts(d.seq, d.data))) });

const INVENTED = /\b(covers?|mid-?(on|off|wicket)|long-?(on|off)|square leg|fine leg|third man|deep|slips?|gully|yorker|bouncer|googly|full toss|short ball|good length|off[- ]?stump|leg[- ]?stump|outside off|spin(s|ning)?|swing(s|ing)?|drives?|pulls?|hooks?|sweeps?|flicks?|cuts?|km\/?h|kph|mph|crowd|stadium|hat-?trick|maiden|record|milestone)\b/i;
const CLAIMS = [
  [/\b(six|sixer|maximum)\b/i, (b) => b.batRuns === 6 || /\b6\b/.test(JSON.stringify(facts(0, b))) ],
  [/\b(boundary|four)\b/i, (b) => Boolean(b.boundary) || /\b4\b/.test(JSON.stringify(facts(0, b))) || b.wicket],
  [/\b(wicket falls|gone|departs|dismissed|is out|bowled him|caught|lbw|stumped)\b/i, (b) => Boolean(b.wicket)],
  [/\b(dot ball|no run)\b/i, (b) => b.runs === 0],
  [/\b(caught and bowled|c ?(&|and) ?b)\b/i, (b) => /^c & b/.test(b.wicket?.text ?? '')],
  [/\bhit[- ]wicket\b/i, (b) => b.wicket?.type === 'hit wicket'],
  [/\b(caught|catch)\b/i, (b) => b.wicket?.type === 'caught'],
  [/\b(lbw|leg before)\b/i, (b) => b.wicket?.type === 'lbw'],
  [/\bstump(ed|ing)\b/i, (b) => b.wicket?.type === 'stumped'],
  [/\brun[- ]out\b/i, (b) => b.wicket?.type === 'run out'],
  [/\b(clean bowled|bowled (him|out)|(is|was|been) bowled|castled|timber)\b/i, (b) => b.wicket?.type === 'bowled'],
  [/\bwide\b/i, (b) => b.kind === 'wide'],
];

/** Reject a line that adds anything the ball data does not say. */
export function acceptLine(text, seq, b, roster) {
  if (typeof text !== 'string' || text.length < 8 || text.length > 200 || /[<>\n]/.test(text)) return false;
  if (INVENTED.test(text)) return false;
  if (CLAIMS.some(([re, ok]) => re.test(text) && !ok(b))) return false;
  if (b.wicket && !text.includes(b.wicket.player.split(' ').at(-1))) return false;
  const { id, ...own } = facts(seq, b);
  return isGrounded(text, Object.values(own).join('. '), { roster });
}

export class CommentaryService {
  constructor({ ai, bus, log }) {
    Object.assign(this, { ai, bus, log });
    this.stats = { ai: 0, auto: 0 };
  }

  /** Write lines for the next uncommented balls. Runs beside the feed, never inside it. */
  async run(matchId, teams, { batch = 6 } = {}) {
    const last = await Commentary.findOne({ matchId }).sort({ seq: -1 }).select('seq').lean();
    // Compare numbers first: this runs every second, and fetching balls just to
    // count them would use up a free Atlas cluster's transfer allowance.
    const { seq: latest } = await Match.findById(matchId).select('seq').lean();
    if (latest - (last?.seq ?? 0) < batch) return 0;
    const balls = await Ball.find({ matchId, seq: { $gt: last?.seq ?? 0, $lte: latest } }).sort({ seq: 1 }).limit(120).lean();
    // After downtime, clear the backlog without spending AI quota on old balls.
    const useAi = balls.length <= 30;
    const chunk = balls.slice(0, useAi ? 24 : 120);
    const lines = new Map();
    if (useAi && this.ai.available) {
      try {
        const out = await this.ai.generateJson({
          ...commentaryRequest(chunk), retries: 1, timeoutMs: Math.max(20_000, this.ai.timeoutMs),
        });
        out.lines.forEach((l) => lines.set(l.id, l.text.trim()));
      } catch (err) {
        this.log?.info({ err: err.message }, 'commentary fell back to automatic lines');
      }
    }
    const roster = rosterWords(teams);
    for (const { seq, data } of chunk) {
      const ok = lines.has(seq) && acceptLine(lines.get(seq), seq, data, roster);
      const source = ok ? 'ai' : 'auto';
      const text = ok ? lines.get(seq) : autoLine(seq, data);
      this.stats[source] += 1;
      try {
        await Commentary.create({ matchId, seq, text, source });
      } catch (err) {
        if (err.code === 11000) continue; // another worker already wrote this one
        throw err;
      }
      this.bus.publish({ type: 'commentary', matchId, ballSeq: seq, text, source });
    }
    return chunk.length;
  }
}
