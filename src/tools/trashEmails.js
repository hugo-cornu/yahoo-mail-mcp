import { z } from 'zod';
import { resolveFolders } from '../folders.js';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'trash_emails',
    {
      title: 'Move to Trash',
      description:
        'Move messages to the Trash folder (recoverable for ~30 days). ' +
        'This is the safe way to delete — prefer it over delete_emails.',
      inputSchema: {
        folder: z.string().describe('Source folder path or role name'),
        uids: z.array(z.number().int()).min(1).max(1000).describe('Message UIDs in the source folder'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ folder, uids }) => {
      const result = await ctx.conn.withFolder(folder, async (client, mailbox, path) => {
        const { byRole } = await resolveFolders(ctx.conn, client);
        if (!byRole.trash) throw new Error('Trash folder not found — call list_folders.');
        if (byRole.trash === path) {
          throw new Error('Messages are already in Trash. To purge them permanently, use delete_emails.');
        }
        const res = await client.messageMove(uids, byRole.trash, { uid: true });
        return { moved: uids.length, from: path, to: byRole.trash, ok: Boolean(res) };
      });
      return jsonContent(result);
    },
  );
}
