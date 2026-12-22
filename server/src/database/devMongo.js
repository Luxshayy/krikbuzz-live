// Local-only convenience: a real single-node MongoDB replica set (transactions
// need one) so the project runs without installing MongoDB or creating Atlas.
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { MongoBinary, MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';

const VERSION = '7.0.24';
const PORT = 27027; // saved in the replica set config, so it must not change between runs

/** Throwaway database for tests. Launch takes 5 to 7 s on a slow disk, too near the default limit of 10. */
export const startTestMongo = () => MongoMemoryReplSet.create({ binary: { version: VERSION }, instanceOpts: [{ launchTimeout: 60_000 }], replSet: { count: 1, storageEngine: 'wiredTiger' } });

/** Database for `npm start` without MONGODB_URI. Its data survives restarts. */
export async function startDevMongo(dbPath) {
  await mkdir(dbPath, { recursive: true });
  const child = spawn(await MongoBinary.getPath({ version: VERSION }), [
    '--dbpath', dbPath, '--port', String(PORT), '--bind_ip', '127.0.0.1', '--replSet', 'dev', '--quiet', '--wiredTigerCacheSizeGB', '0.25',
  ], { stdio: 'ignore', windowsHide: true });
  // If a killed run left its database behind, this child exits and we use that one.
  const exit = new Promise((r) => { child.once('exit', r); });

  const client = new mongoose.mongo.MongoClient(`mongodb://127.0.0.1:${PORT}/?directConnection=true`, { serverSelectionTimeoutMS: 20_000 });
  const admin = client.db('admin');
  await admin.command({ replSetInitiate: { _id: 'dev', members: [{ _id: 0, host: `127.0.0.1:${PORT}` }] } })
    .catch((err) => { if (err.codeName !== 'AlreadyInitialized') throw err; });
  // Not a primary for the first moments after a restart.
  while (!(await admin.command({ hello: 1 })).isWritablePrimary) await new Promise((r) => { setTimeout(r, 100); });
  return {
    getUri: () => `mongodb://127.0.0.1:${PORT}/krikbuzz?replicaSet=dev`,
    async stop() {
      await admin.command({ shutdown: 1 }).catch(() => {}); // the connection drops as it stops
      await client.close();
      await exit;
    },
  };
}
