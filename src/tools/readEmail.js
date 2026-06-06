import { z } from 'zod';
import { simpleParser } from 'mailparser';
import { textContent, stripHtml } from '../lib/format.js';

const MAX_BODY_CHARS = 20000;

export function register(server, ctx) {
  server.registerTool(
    'read_email',
    {
      title: 'Read email',
      description:
        'Read one email: key headers + text body. Attachments are listed (name, type, size) but not downloaded. ' +
        'If the message has no text part, set includeHtmlStripped to extract text from the HTML part.',
      inputSchema: {
        folder: z.string().describe('Folder path or role name the UID belongs to'),
        uid: z.number().int().describe('Message UID (from search_emails, same folder)'),
        includeHtmlStripped: z
          .boolean()
          .default(false)
          .describe('Extract text from HTML when no plain-text part exists'),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ folder, uid, includeHtmlStripped }) => {
      const out = await ctx.conn.withFolder(folder, async (client, mailbox, path) => {
        const msg = await client.fetchOne(uid, { uid: true, source: true }, { uid: true });
        if (!msg?.source) {
          throw new Error(`UID ${uid} not found in "${path}" (UIDs are per-folder — re-run search_emails).`);
        }
        const parsed = await simpleParser(msg.source);

        let body = parsed.text?.trim() || '';
        if (!body && includeHtmlStripped && parsed.html) body = stripHtml(parsed.html);
        if (!body) body = parsed.html ? '(HTML-only message — retry with includeHtmlStripped: true)' : '(empty body)';
        if (body.length > MAX_BODY_CHARS) {
          body = `${body.slice(0, MAX_BODY_CHARS)}\n[... truncated, ${body.length} chars total]`;
        }

        const attachments = (parsed.attachments || []).map(
          (a) => `- ${a.filename || '(unnamed)'} (${a.contentType}, ${a.size} bytes)`,
        );

        return [
          `Folder: ${path} | UID: ${uid}`,
          `From: ${parsed.from?.text || ''}`,
          `To: ${parsed.to?.text || ''}`,
          parsed.cc?.text ? `Cc: ${parsed.cc.text}` : null,
          `Date: ${parsed.date?.toISOString() || ''}`,
          `Subject: ${parsed.subject || '(no subject)'}`,
          `Message-ID: ${parsed.messageId || ''}`,
          '---',
          body,
          attachments.length ? `---\nAttachments (not downloaded):\n${attachments.join('\n')}` : null,
        ]
          .filter((line) => line !== null)
          .join('\n');
      });
      return textContent(out);
    },
  );
}
