import { ImapFlow } from 'imapflow';
import { Mutex } from './lib/mutex.js';
import { withRetry } from './lib/retry.js';
import { SETUP_INSTRUCTIONS } from './credentials.js';
import { resolveFolderArg } from './folders.js';

const IDLE_LOGOUT_MS = 5 * 60 * 1000; // logout after 5 min of inactivity

/**
 * Single persistent IMAP connection, lazily opened, with all operations
 * serialized through a mutex. Yahoo allows only ~3 concurrent connections
 * and rate-limits aggressively, so one serialized connection is the safe
 * shape. Generic over `account` so other IMAP accounts can be added later.
 */
export class ConnectionManager {
  /**
   * @param {{host: string, port: number, secure: boolean, user: string,
   *          getPassword: () => Promise<string>}} account
   */
  constructor(account) {
    this.account = account;
    this.client = null;
    this.mutex = new Mutex();
    this.idleTimer = null;
    /** Invalidated on reconnect — see folders.js */
    this.folderCache = null;
  }

  async getClient() {
    if (this.client?.usable) return this.client;

    this.client = null;
    this.folderCache = null;

    const pass = await this.account.getPassword();
    const client = new ImapFlow({
      host: this.account.host,
      port: this.account.port,
      secure: this.account.secure,
      auth: { user: this.account.user, pass },
      logger: false,
    });

    client.on('close', () => {
      if (this.client === client) {
        this.client = null;
        this.folderCache = null;
      }
    });
    client.on('error', (err) => {
      console.error(`[yahoo-mail-mcp] connection error: ${err.message}`);
      if (this.client === client) {
        this.client = null;
        this.folderCache = null;
      }
    });

    try {
      await client.connect();
    } catch (err) {
      const msg = `${err.responseText || ''} ${err.message || ''}`;
      if (/AUTHENTICATIONFAILED|LOGIN|invalid credentials/i.test(msg)) {
        throw new Error(
          `Yahoo IMAP authentication failed for ${this.account.user}. ` +
            `Check that the app password in the Keychain is valid (regenerate it if needed).\n${SETUP_INSTRUCTIONS}`,
        );
      }
      throw err;
    }

    this.client = client;
    return client;
  }

  resetIdleTimer() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.close().catch(() => {});
    }, IDLE_LOGOUT_MS);
    this.idleTimer.unref?.();
  }

  /**
   * Single entry point for every IMAP operation: serialized, retried on
   * transient errors (a fresh connection is acquired on each retry if the
   * previous one died).
   */
  async run(fn) {
    return this.mutex.runExclusive(async () => {
      this.resetIdleTimer();
      return withRetry(async () => {
        const client = await this.getClient();
        return fn(client);
      });
    });
  }

  /**
   * Resolve `folderArg` (role name or literal path), select + lock the
   * mailbox, then run `fn(client, mailbox, path)`. Everything happens in a
   * single mutex acquisition — never call run()/withFolder() from inside fn.
   */
  async withFolder(folderArg, fn) {
    return this.run(async (client) => {
      const path = await resolveFolderArg(this, client, folderArg);
      const lock = await client.getMailboxLock(path);
      try {
        return await fn(client, client.mailbox, path);
      } finally {
        lock.release();
      }
    });
  }

  async close() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    const client = this.client;
    this.client = null;
    this.folderCache = null;
    if (client?.usable) {
      try {
        await client.logout();
      } catch {
        client.close();
      }
    }
  }
}
