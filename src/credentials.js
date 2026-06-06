import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const KEYCHAIN_SERVICE = 'yahoo-mail-mcp';

export const SETUP_INSTRUCTIONS = `Yahoo Mail MCP setup:
  1. Enable two-step verification on your Yahoo account (required for app passwords).
  2. Yahoo Account Security -> "Generate app password" -> copy the 16-char password.
  3. Store it in the macOS Keychain:
     security add-generic-password -s ${KEYCHAIN_SERVICE} -a "<your-yahoo-email>" -w "<app-password>"
  4. Make sure YAHOO_USER is set to your Yahoo email in the MCP server config.
Note: your regular Yahoo password does NOT work over IMAP.`;

/**
 * Resolve the Yahoo app password:
 *   1. YAHOO_APP_PASSWORD env var (dev convenience)
 *   2. macOS Keychain (service "yahoo-mail-mcp", account = YAHOO_USER)
 * Never log the password.
 */
export async function getAppPassword(user) {
  if (process.env.YAHOO_APP_PASSWORD) return process.env.YAHOO_APP_PASSWORD;

  try {
    const { stdout } = await execFileAsync('security', [
      'find-generic-password',
      '-w',
      '-s',
      KEYCHAIN_SERVICE,
      '-a',
      user,
    ]);
    const password = stdout.trim();
    if (password) return password;
  } catch {
    // fall through to the error below
  }

  throw new Error(
    `No app password found in the macOS Keychain for "${user}" (service "${KEYCHAIN_SERVICE}").\n${SETUP_INSTRUCTIONS}`,
  );
}
