import { z } from 'zod';
import { resolveFolders, resolveFolderArg } from '../folders.js';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'mailbox_stats',
    {
      title: 'Mailbox statistics',
      description:
        'Get message and unread counts per folder. Without arguments, covers every folder. ' +
        'Useful to scope an inbox-cleaning session.',
      inputSchema: {
        folders: z
          .array(z.string())
          .optional()
          .describe('Folder paths or role names (inbox, spam, trash...). Default: all folders.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ folders }) => {
      const stats = await ctx.conn.run(async (client) => {
        let paths;
        if (folders?.length) {
          paths = [];
          for (const f of folders) paths.push(await resolveFolderArg(ctx.conn, client, f));
        } else {
          const cache = await resolveFolders(ctx.conn, client);
          paths = cache.all.map((f) => f.path);
        }
        const out = [];
        for (const path of paths) {
          try {
            const s = await client.status(path, { messages: true, unseen: true });
            out.push({ path, messages: s.messages ?? 0, unseen: s.unseen ?? 0 });
          } catch {
            out.push({ path, error: 'STATUS failed' });
          }
        }
        return out;
      });
      const totals = stats.reduce(
        (acc, s) => ({
          messages: acc.messages + (s.messages || 0),
          unseen: acc.unseen + (s.unseen || 0),
        }),
        { messages: 0, unseen: 0 },
      );
      return jsonContent({ folders: stats, totals });
    },
  );
}
