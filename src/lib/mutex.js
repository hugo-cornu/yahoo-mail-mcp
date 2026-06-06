/**
 * Minimal mutex by promise chaining. Guarantees a single IMAP operation
 * runs at a time on the shared connection (Yahoo allows ~3 connections
 * total — we use exactly one and serialize everything).
 */
export class Mutex {
  constructor() {
    this.queue = Promise.resolve();
  }

  runExclusive(fn) {
    const result = this.queue.then(fn, fn);
    // Keep the chain alive even if fn rejects.
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}
