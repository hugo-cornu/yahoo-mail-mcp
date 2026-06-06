import { z } from 'zod';
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import { resolveFolders } from '../folders.js';
import { jsonContent } from '../lib/format.js';

export function register(server, ctx) {
  server.registerTool(
    'create_draft',
    {
      title: 'Create draft',
      description:
        'Compose an email and save it to the Drafts folder. NEVER sends anything — the user reviews and ' +
        'sends from the Yahoo Mail app/webmail.',
      inputSchema: {
        to: z.array(z.string()).min(1).describe('Recipient email addresses'),
        cc: z.array(z.string()).optional(),
        bcc: z.array(z.string()).optional(),
        subject: z.string(),
        text: z.string().describe('Plain-text body'),
        html: z.string().optional().describe('Optional HTML body'),
        inReplyTo: z.string().optional().describe('Message-ID being replied to (sets In-Reply-To/References)'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ to, cc, bcc, subject, text, html, inReplyTo }) => {
      const result = await ctx.conn.run(async (client) => {
        const { byRole } = await resolveFolders(ctx.conn, client);
        if (!byRole.drafts) throw new Error('Drafts folder not found — call list_folders.');

        const composer = new MailComposer({
          from: ctx.account.user,
          to: to.join(', '),
          cc: cc?.join(', '),
          bcc: bcc?.join(', '),
          subject,
          text,
          html,
          inReplyTo,
          references: inReplyTo,
        });
        const raw = await composer.compile().build();

        const res = await client.append(byRole.drafts, raw, ['\\Draft']);
        return {
          saved: true,
          folder: byRole.drafts,
          uid: res?.uid ?? null,
          note: 'Draft saved — review and send it from Yahoo Mail. This server cannot send.',
        };
      });
      return jsonContent(result);
    },
  );
}
