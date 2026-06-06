import { z } from 'zod';
import { jsonContent, summarizeMessage } from '../lib/format.js';

const FETCH_CHUNK = 50; // keep UID FETCH batches small — Yahoo rate-limits bulk fetches

export function register(server, ctx) {
  server.registerTool(
    'search_emails',
    {
      title: 'Search emails',
      description:
        'Search/list emails in a folder, most recent first. Returns compact summaries with UIDs. ' +
        'UIDs are only valid within this folder and while uidValidity is unchanged — never reuse ' +
        'UIDs across folders.',
      inputSchema: {
        folder: z.string().describe('Folder path or role name (inbox, spam, trash, archive, sent, drafts)'),
        from: z.string().optional().describe('Substring match on the From header'),
        to: z.string().optional().describe('Substring match on the To header'),
        subject: z.string().optional().describe('Substring match on the Subject header'),
        text: z.string().optional().describe('Substring match on message body (slower)'),
        unseen: z.boolean().optional().describe('true = only unread messages'),
        since: z.string().optional().describe('Only messages on/after this date (ISO, e.g. 2026-01-01)'),
        before: z.string().optional().describe('Only messages before this date (ISO)'),
        limit: z.number().int().min(1).max(100).default(25),
        offset: z.number().int().min(0).default(0),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ folder, from, to, subject, text, unseen, since, before, limit, offset }) => {
      const result = await ctx.conn.withFolder(folder, async (client, mailbox, path) => {
        const criteria = {};
        if (from) criteria.from = from;
        if (to) criteria.to = to;
        if (subject) criteria.subject = subject;
        if (text) criteria.body = text;
        if (unseen) criteria.seen = false;
        if (since) criteria.since = new Date(since);
        if (before) criteria.before = new Date(before);
        if (!Object.keys(criteria).length) criteria.all = true;

        const uids = (await client.search(criteria, { uid: true })) || [];
        // search returns ascending UIDs ~ oldest first; show most recent first
        const page = uids.slice().reverse().slice(offset, offset + limit);

        const byUid = new Map();
        for (let i = 0; i < page.length; i += FETCH_CHUNK) {
          const chunk = page.slice(i, i + FETCH_CHUNK);
          for await (const msg of client.fetch(
            chunk.join(','),
            { uid: true, envelope: true, flags: true, size: true, bodyStructure: true },
            { uid: true },
          )) {
            byUid.set(msg.uid, summarizeMessage(msg));
          }
        }

        return {
          folder: path,
          uidValidity: String(mailbox.uidValidity),
          total: uids.length,
          offset,
          items: page.map((uid) => byUid.get(uid)).filter(Boolean),
        };
      });
      return jsonContent(result);
    },
  );
}
