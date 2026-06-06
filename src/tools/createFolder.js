import { z } from 'zod';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'create_folder',
    {
      title: 'Create folder',
      description: 'Create a new folder (optionally under a parent folder).',
      inputSchema: {
        name: z.string().min(1).describe('Folder name'),
        parent: z.string().optional().describe('Parent folder path (optional)'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, parent }) => {
      const result = await ctx.conn.run(async (client) => {
        const path = parent ? `${parent}/${name}` : name;
        const res = await client.mailboxCreate(path);
        ctx.conn.folderCache = null; // new folder → invalidate cache
        return { created: Boolean(res), path: res?.path || path };
      });
      return jsonContent(result);
    },
  );
}
