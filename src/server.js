#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ConnectionManager } from './connection.js';
import { getAppPassword, SETUP_INSTRUCTIONS } from './credentials.js';
import { registerAllTools } from './tools/index.js';

// stdout is reserved for the MCP protocol — log to stderr only.

const user = process.env.YAHOO_USER;
if (!user) {
  console.error(`[yahoo-mail-mcp] YAHOO_USER env var is required (your Yahoo email).\n${SETUP_INSTRUCTIONS}`);
  process.exit(1);
}

const account = {
  host: process.env.YAHOO_IMAP_HOST || 'imap.mail.yahoo.com',
  port: Number(process.env.YAHOO_IMAP_PORT || 993),
  secure: true,
  user,
  getPassword: () => getAppPassword(user),
};

const conn = new ConnectionManager(account);
const ctx = { conn, account };

const server = new McpServer({ name: 'yahoo-mail-mcp', version: '0.1.0' });
registerAllTools(server, ctx);

async function shutdown() {
  await conn.close().catch(() => {});
  process.exit(0);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, shutdown);
}
// When the MCP client disconnects (stdin closes), the open IMAP socket would
// otherwise keep the process alive forever.
process.stdin.on('end', shutdown);
process.stdin.on('close', shutdown);
process.on('uncaughtException', (err) => {
  console.error(`[yahoo-mail-mcp] uncaught: ${err.stack || err}`);
});
process.on('unhandledRejection', (err) => {
  console.error(`[yahoo-mail-mcp] unhandled rejection: ${err?.stack || err}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[yahoo-mail-mcp] ready (account: ${user})`);
