import * as listFolders from './listFolders.js';
import * as mailboxStats from './mailboxStats.js';
import * as searchEmails from './searchEmails.js';
import * as readEmail from './readEmail.js';
import * as markSeen from './markSeen.js';
import * as moveEmails from './moveEmails.js';
import * as createFolder from './createFolder.js';
import * as trashEmails from './trashEmails.js';
import * as deleteEmails from './deleteEmails.js';
import * as createDraft from './createDraft.js';

const MODULES = [
  listFolders,
  mailboxStats,
  searchEmails,
  readEmail,
  markSeen, // registers mark_read + mark_unread
  moveEmails,
  createFolder,
  trashEmails,
  deleteEmails,
  createDraft,
];

export function registerAllTools(server, ctx) {
  for (const mod of MODULES) mod.register(server, ctx);
}
