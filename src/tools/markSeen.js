import { z } from 'zod';
import { jsonContent } from '../lib/format.js';

const inputSchema = {
  folder: z.string().describe('Folder path or role name the UIDs belong to'),
  uids: z.array(z.number().int()).min(1).max(1000).describe('Message UIDs (from search_emails, same folder)'),
};

function makeHandler(ctx, seen) {
  return async ({ folder, uids }) => {
    const result = await ctx.conn.withFolder(folder, async (client, mailbox, path) => {
      const method = seen ? 'messageFlagsAdd' : 'messageFlagsRemove';
      const ok = await client[method](uids, ['\\Seen'], { uid: true });
      return { folder: path, requested: uids.length, ok: Boolean(ok) };
    });
    return jsonContent(result);
  };
}

export function register(server, ctx) {
  server.registerTool(
    'mark_read',
    {
      title: 'Mark as read',
      description: 'Mark messages as read (adds the \\Seen flag). Batch by UIDs within one folder.',
      inputSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    makeHandler(ctx, true),
  );

  server.registerTool(
    'mark_unread',
    {
      title: 'Mark as unread',
      description: 'Mark messages as unread (removes the \\Seen flag). Batch by UIDs within one folder.',
      inputSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    makeHandler(ctx, false),
  );
}
