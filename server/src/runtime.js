import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { MemoryRateLimiter, RedisRateLimiter } from './common/rateLimit.js';
import { connectDb } from './database/models.js';
import { AiProvider } from './modules/ai/provider.js';
import { AskService } from './modules/ai/ask.js';
import { CommentaryService } from './modules/ai/commentary.js';
import { Moderator } from './modules/ai/moderation.js';
import { SummaryService } from './modules/ai/summary.js';
import { AuthService } from './modules/auth/auth.js';
import { ChatService } from './modules/chat/chat.js';
import { DEMO_TEAMS } from './modules/cricket/teams.js';
import { ReplayCache } from './modules/matches/ballLog.js';
import { ensureMatch, MatchService } from './modules/matches/match.service.js';
import { PredictionService } from './modules/predictions/predictions.js';
import { PushService } from './modules/push/push.js';
import { Bus } from './realtime/bus.js';
import { Hub } from './realtime/hub.js';
import { MatchRunner } from './simulator/runner.js';

/** Wire everything together. Tests call this too, so they exercise the real app. */
export async function startRuntime({ env, log, dbName, redis, aiCall, runner: runSimulator = env.ROLE !== 'web', listen = env.ROLE !== 'worker' }) {
  await connectDb(env.MONGODB_URI, dbName);
  await ensureMatch('demo');

  const bus = new Bus({ pub: redis?.pub, sub: redis?.sub, log });
  await bus.start();
  const limiter = redis ? new RedisRateLimiter(redis.pub) : new MemoryRateLimiter();
  const ai = new AiProvider(env, { log, call: aiCall });
  const auth = new AuthService({ secret: env.JWT_SECRET, limiter });
  await auth.ensureAdmin(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  const push = new PushService({ log, subject: env.PUBLIC_URL ?? env.RENDER_EXTERNAL_URL });
  await push.init();
  const matches = new MatchService({ bus, log });
  const predictions = new PredictionService({ bus, log });
  const chat = new ChatService({ bus, limiter, moderator: new Moderator({ ai, log }) });
  const ask = new AskService({ ai, log });
  const replay = new ReplayCache();
  const hub = listen ? new Hub({ bus, log, replay }) : null;

  let runner = null;
  if (runSimulator) {
    runner = new MatchRunner({
      teams: DEMO_TEAMS, matches, predictions, push, hub, bus, log, intervalMs: env.BALL_INTERVAL_MS,
      commentary: new CommentaryService({ ai, bus, log }), summaries: new SummaryService({ ai, bus, log }),
    });
    await runner.start();
  }

  let server = null;
  if (listen) {
    const status = () => ({ simulator: runner?.status() ?? null, ai: { provider: env.AI_PROVIDER, available: ai.available }, redis: Boolean(redis) });
    const app = createApp({ env, log, auth, limiter, matches, predictions, chat, ask, push, hub, replay, status });
    server = http.createServer(app);
    hub.attach(server);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(env.PORT, resolve);
    });
  }

  let closing = null;
  const close = () => {
    closing ??= (async () => {
      await runner?.stop(); // steps down, so another instance takes over on the next beat
      hub?.close();
      if (server) await new Promise((r) => { server.close(r); setTimeout(() => server.closeAllConnections(), 1500).unref(); });
      limiter.close();
      redis?.pub.disconnect();
      redis?.sub.disconnect();
      await mongoose.disconnect();
    })();
    return closing;
  };
  return { server, port: server?.address().port, bus, hub, runner, matches, predictions, auth, ai, chat, ask, push, limiter, close };
}
