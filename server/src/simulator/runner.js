import { randomUUID } from 'node:crypto';
import { LeaseHolder } from './lease.js';

/**
 * Drives one match: bowls on a fixed beat, and runs the jobs that follow a ball
 * (prediction scoring, commentary, innings summary, push). Only the lease holder
 * works, so any number of instances may run this. The jobs never delay a ball.
 */
export class MatchRunner {
  constructor({ matchId = 'demo', teams, matches, predictions, commentary, summaries, push, hub, bus, log, intervalMs = 2500, jobsMs = 1000 }) {
    Object.assign(this, { matchId, teams, matches, predictions, commentary, summaries, push, hub, bus, log, intervalMs, jobsMs });
    this.lease = new LeaseHolder(`runner:${matchId}`, randomUUID());
    this.leader = false;
    this.running = false;
    this.lastBallAt = null;
    this.busy = {};
    this.timers = [];
  }

  async start() {
    this.running = true;
    await this.#renew();
    this.timers.push(setInterval(() => this.#renew(), 3000), setInterval(() => this.#jobs(), this.jobsMs));
    this.onBall = (m) => {
      if (m.type !== 'ball' || m.matchId !== this.matchId || !this.leader) return;
      if (m.overComplete || m.inningsComplete) this.#job('settle', () => this.predictions.settle(this.matchId));
      if (m.wicket) this.#job('push', () => this.push.onBall(m));
    };
    this.bus.on('message', this.onBall);
    this.loop = this.#bowlLoop();
  }

  async #renew() {
    try {
      const held = await this.lease.acquire();
      if (held !== this.leader) this.log.info({ matchId: this.matchId, leader: held }, 'match runner leadership changed');
      this.leader = held;
    } catch (err) {
      this.log.error({ err: err.message }, 'lease renewal failed');
      this.leader = false;
    }
  }

  async #bowlLoop() {
    let due = Date.now();
    while (this.running) {
      if (this.leader) {
        try {
          await this.matches.bowl(this.matchId);
          this.lastBallAt = Date.now();
        } catch (err) {
          this.log.error({ err: err.message }, 'ball not committed; trying again on the next beat');
        }
      }
      // Aim at the beat, not "interval after the last commit", so database latency doesn't stretch the gap.
      due = Math.max(due + (this.leader ? this.intervalMs : 500), Date.now());
      await new Promise((resolve) => {
        this.wake = resolve;
        this.sleep = setTimeout(resolve, due - Date.now());
      });
    }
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
    await Promise.allSettled(Object.values(this.busy).filter(Boolean));
    await this.lease.release().catch(() => {});
  }
}
