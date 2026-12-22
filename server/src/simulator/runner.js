import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';

const GRACE_MS = 250; // how late a ball may be before a standby bowls it
const RETRY_MS = 250;

/**
 * Drives one match: bowls on a fixed beat, and runs the jobs that follow a ball
 * (prediction scoring, commentary, innings summary, push). The jobs never delay a ball.
 *
 * Any number of instances may run this. The one that bowled last is in charge.
 * The others watch the time since the last ball, and when one is overdue the
 * first to bowl it takes over. So a crash costs a late beat, not a lease timeout,
 * and the seq guard means a wrong guess can never produce a duplicate ball.
 */
export class MatchRunner {
  constructor({ matchId = 'demo', teams, matches, predictions, commentary, summaries, push, hub, bus, log, intervalMs = 2250, jobsMs = 1000 }) {
    Object.assign(this, { matchId, teams, matches, predictions, commentary, summaries, push, hub, bus, log, intervalMs, jobsMs });
    this.id = `${hostname()}:${process.pid}:${randomUUID().slice(0, 8)}`;
    this.leader = false;
    this.running = false;
    this.lastBallAt = null;
    this.busy = {};
    this.timers = [];
  }

  async start() {
    this.running = true;
    this.timers.push(setInterval(() => this.#jobs(), this.jobsMs));
    this.onBall = (m) => {
      if (m.type !== 'ball' || m.matchId !== this.matchId || !this.leader) return;
      if (m.overComplete || m.inningsComplete) this.#job('settle', () => this.predictions.settle(this.matchId));
      if (m.wicket) this.#job('push', () => this.push.onBall(m));
    };
    this.bus.on('message', this.onBall);
    this.loop = this.#bowlLoop();
  }

  async #bowlLoop() {
    let due = Date.now();
    while (this.running) {
      let wait;
      try {
        wait = this.leader ? 0 : await this.#overdueIn();
        if (wait <= 0) {
          if (!this.leader) due = Date.now();
          const ball = await this.matches.bowl(this.matchId, { runner: { id: this.id, after: this.leader ? undefined : this.seen } });
          this.#lead(Boolean(ball));
          if (ball) this.lastBallAt = Date.now();
          // Aim at the beat, not "interval after the last commit", so database latency doesn't stretch the gap.
          due = Math.max(due + this.intervalMs, Date.now());
          wait = ball ? due - Date.now() : 0;
        }
      } catch (err) {
        this.log.error({ err: err.message }, 'ball not committed; trying again');
        wait = RETRY_MS;
      }
      if (!this.running) break;
      await new Promise((resolve) => {
        this.wake = resolve;
        this.sleep = setTimeout(resolve, wait);
      });
    }
  }

  /** Standby: how long until the next ball is late enough to take over (0 or less means now). */
  async #overdueIn() {
    const { seq, bowler, age } = await this.matches.pulse(this.matchId);
    this.seen = seq;
    return Math.min(this.intervalMs + (bowler ? GRACE_MS : 0) - age, 500);
  }

  #lead(leading) {
    if (leading !== this.leader) this.log.info({ matchId: this.matchId, leader: leading }, 'match runner leadership changed');
    this.leader = leading;
  }

  #jobs() {
    if (!this.leader) return;
    this.#job('settle', () => this.predictions.settle(this.matchId));
    // Small batches while fans are watching; larger ones, so fewer AI calls, when nobody is.
    const batch = !this.hub || this.hub.viewers(this.matchId) ? 5 : 24;
    this.#job('commentary', () => this.commentary.run(this.matchId, this.teams, { batch }));
    this.#job('summary', () => this.summaries.run(this.matchId, this.teams));
  }

  /** At most one of each job at a time; a failure is logged and retried on the next tick. */
  #job(name, fn) {
    if (this.busy[name]) return;
    this.busy[name] = fn()
      .catch((err) => this.log.error({ err: err.message, job: name }, 'job failed; will retry'))
      .finally(() => { this.busy[name] = null; });
  }

  status() {
    return { leader: this.leader, intervalMs: this.intervalMs, lastBallAt: this.lastBallAt, commentary: this.commentary.stats };
  }

  async stop() {
    this.running = false;
    this.timers.forEach(clearInterval);
    if (this.onBall) this.bus.off('message', this.onBall);
    clearTimeout(this.sleep);
    this.wake?.();
    await this.loop;
    this.leader = false;
    // Hand over before waiting for the jobs, which may be mid-AI-call.
    await this.matches.release(this.matchId, this.id).catch(() => {});
    await Promise.allSettled(Object.values(this.busy).filter(Boolean));
  }
}
