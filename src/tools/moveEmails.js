import { z } from 'zod';
import { resolveFolderArg } from '../folders.js';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'move_emails',
    {
      title: 'Move emails',
      description:
        'Move messages to another folder (use toFolder: "archive" to archive, "spam" for Bulk Mail, or any folder path). ' +
        'Source UIDs become invalid after the move.',
      inputSchema: {
        folder: z.string().describe('Source folder path or role name'),
        uids: z.array(z.number().int()).min(1).max(1000).describe('Message UIDs in the source folder'),
        toFolder: z.string().describe('Destination: folder path or role name (archive, spam, trash...)'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ folder, uids, toFolder }) => {
      const result = await ctx.conn.withFolder(folder, async (client, mailbox, path) => {
        const destination = await resolveFolderArg(ctx.conn, client, toFolder);
        if (destination === path) throw new Error('Source and destination folders are the same.');
        const res = await client.messageMove(uids, destination, { uid: true });
        return { moved: uids.length, from: path, to: destination, ok: Boolean(res) };
      });
      return jsonContent(result);
    },
  );
}
