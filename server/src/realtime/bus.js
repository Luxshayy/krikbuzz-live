import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';

/**
 * Live event fan-out between modules, and between instances when Redis is set.
 * This is a fast path only. MongoDB is the source of truth: if a message is
 * lost here, the hub finds the missing ball in the log.
 */
export class Bus extends EventEmitter {
  constructor({ pub = null, sub = null, log, channel = 'kb:events' } = {}) {
    super();
    this.setMaxListeners(50);
    this.id = randomUUID();
    this.pub = pub;
    this.sub = sub;
    this.log = log;
    this.channel = channel;
  }

  async start() {
    if (!this.sub) return;
    this.sub.on('message', (_ch, raw) => {
      try {
        const { from, message } = JSON.parse(raw);
        if (from !== this.id) this.emit('message', message);
      } catch (err) {
        this.log?.warn({ err }, 'bad bus message');
      }
    });
    await this.sub.subscribe(this.channel);
  }

  /** Never throws: a committed ball must not fail because Redis is down. */
  publish(message) {
    this.emit('message', message);
    this.pub?.publish(this.channel, JSON.stringify({ from: this.id, message }))
      .catch((err) => this.log?.warn({ err: err.message }, 'redis publish failed; other instances will catch up from the ball log'));
  }
}
