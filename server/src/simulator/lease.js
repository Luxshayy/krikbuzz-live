import { Lease } from '../database/models.js';

/** Renewable ownership record, timed by MongoDB's clock so server clock drift doesn't matter. */
export class LeaseHolder {
  constructor(name, owner, ttlMs = 9000) {
    Object.assign(this, { name, owner, ttlMs });
  }

  async acquire() {
    const claim = [{ $set: { owner: this.owner, expiresAt: { $add: ['$$NOW', this.ttlMs] } } }];
    const mineOrExpired = { _id: this.name, $or: [{ owner: this.owner }, { $expr: { $lt: ['$expiresAt', '$$NOW'] } }] };
    if ((await Lease.collection.updateOne(mineOrExpired, claim)).matchedCount) return true;
    try {
      // First claim ever, or since a release. The _id index lets only one rival in.
      return (await Lease.collection.updateOne({ _id: this.name, owner: this.owner }, claim, { upsert: true })).upsertedCount > 0;
    } catch (err) {
      if (err.code === 11000) return false; // held by someone else
      throw err;
    }
  }

  async release() {
    await Lease.deleteOne({ _id: this.name, owner: this.owner });
  }
}
