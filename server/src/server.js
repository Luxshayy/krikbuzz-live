import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Redis } from 'ioredis';
import pino from 'pino';
import { loadEnv } from './config/env.js';
import { startRuntime } from './runtime.js';

let env;
try {
  env = loadEnv();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
const log = pino({ level: env.LOG_LEVEL, redact: ['req.headers.authorization', '*.password', '*.token'] });

let devMongo = null;
if (!env.MONGODB_URI) {
  const { startDevMongo } = await import('./database/devMongo.js');
  devMongo = await startDevMongo(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.data/mongo'));
  env.MONGODB_URI = devMongo.getUri();
  log.warn('MONGODB_URI is not set: using a local development database in .data/mongo');
}

let redis = null;
if (env.REDIS_URL) {
  const make = () => {
    const client = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 });
    client.on('error', (err) => log.warn({ err: err.message }, 'redis error'));
    return client;
  };
  redis = { pub: make(), sub: make() };
}

const runtime = await startRuntime({ env, log, redis, dbName: env.MONGODB_URI.match(/\/\/[^/]+\/([^?]+)/)?.[1] ?? 'krikbuzz' });
log.info({ port: runtime.port, role: env.ROLE, ai: env.AI_PROVIDER }, 'Krikbuzz Live is running');

let stopping = false;
async function shutdown(signal, code = 0) {
  if (stopping) return;
  stopping = true;
  log.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), 10_000).unref();
  await runtime.close().catch((err) => log.error({ err }, 'shutdown error'));
  await devMongo?.stop();
  process.exit(code);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => { log.fatal({ err }, 'unhandled rejection'); shutdown('unhandledRejection', 1); });
