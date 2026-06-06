import { z } from 'zod';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'delete_emails',
    {
      title: 'Permanently delete emails',
      description:
        'PERMANENTLY delete messages (flag \\Deleted + expunge). IRREVERSIBLE — intended for purging ' +
        'Trash or Bulk Mail. Requires confirm: true. For normal deletion, use trash_emails instead.',
      inputSchema: {
        folder: z.string().describe('Folder path or role name (typically "trash" or "spam")'),
        uids: z.array(z.number().int()).min(1).max(1000).describe('Message UIDs in that folder'),
        confirm: z
          .boolean()
          .describe('Must be true. Safety latch: only set it after the user explicitly confirmed permanent deletion.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    },
    async ({ folder, uids, confirm }) => {
      if (confirm !== true) {
        throw new Error(
          'Permanent deletion is irreversible. Ask the user for explicit confirmation, then retry with confirm: true — or use trash_emails for a recoverable delete.',
        );
      }
      const result = await ctx.conn.withFolder(folder, async (client, mailbox, path) => {
        const res = await client.messageDelete(uids, { uid: true });
        return { deleted: uids.length, folder: path, ok: Boolean(res) };
      });
      return jsonContent(result);
    },
  );
}
