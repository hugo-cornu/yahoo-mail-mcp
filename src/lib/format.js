/**
 * Output formatting helpers — compact JSON for list operations
 * (token-efficient), readable text for single-message reads.
 */

export function formatAddress(addr) {
  if (!addr) return '';
  const list = Array.isArray(addr) ? addr : [addr];
  return list
    .map((a) => (a.name ? `${a.name} <${a.address}>` : a.address || ''))
    .filter(Boolean)
    .join(', ');
}

/** Walk an IMAP bodyStructure and detect attachment parts. */
export function hasAttachments(struct) {
  if (!struct) return false;
  if (struct.disposition === 'attachment') return true;
  if (Array.isArray(struct.childNodes)) {
    return struct.childNodes.some((child) => hasAttachments(child));
  }
  return false;
}

/** Envelope + flags + size → compact summary object for search results. */
export function summarizeMessage(msg) {
  return {
    uid: msg.uid,
    date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : null,
    from: formatAddress(msg.envelope?.from),
    subject: msg.envelope?.subject || '(no subject)',
    seen: msg.flags?.has('\\Seen') ?? false,
    size: msg.size ?? null,
    hasAttachments: hasAttachments(msg.bodyStructure),
  };
}

export function jsonContent(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj) }] };
}

export function textContent(text) {
  return { content: [{ type: 'text', text }] };
}

export function errorContent(err) {
  const message = err instanceof Error ? err.message : String(err);
  return { content: [{ type: 'text', text: `Error: ${message}` }], isError: true };
}

/** Crude but dependency-free HTML → text for messages without a text part. */
export function stripHtml(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<(?:br|\/p|\/div|\/tr|\/li|\/h[1-6])\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
