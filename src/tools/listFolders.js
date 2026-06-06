import { resolveFolders } from '../folders.js';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'list_folders',
    {
      title: 'List folders',
      description:
        'List all Yahoo Mail folders with their role when known (inbox, sent, drafts, trash, spam, archive). ' +
        'Note: the Yahoo spam folder is named "Bulk Mail".',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async () => {
      const folders = await ctx.conn.run(async (client) => {
        const cache = await resolveFolders(ctx.conn, client);
        return cache.all;
      });
      return jsonContent({ folders });
    },
  );
}
