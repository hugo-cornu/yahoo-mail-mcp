/**
 * Folder resolution for Yahoo. Yahoo's SPECIAL-USE support is unreliable
 * (e.g. Archive often lacks the \Archive flag) and the spam folder is named
 * "Bulk Mail", so we resolve folders explicitly via LIST: special-use flags
 * first when present, then well-known Yahoo names as fallback.
 */

const ROLE_FLAG = {
  sent: '\\Sent',
  drafts: '\\Drafts',
  trash: '\\Trash',
  spam: '\\Junk',
  archive: '\\Archive',
};

const ROLE_NAMES = {
  inbox: ['INBOX'],
  sent: ['Sent', 'Sent Items'],
  drafts: ['Draft', 'Drafts'],
  trash: ['Trash', 'Deleted Items'],
  spam: ['Bulk Mail', 'Bulk', 'Spam', 'Junk'],
  archive: ['Archive', 'Archives'],
};

export const ROLES = Object.keys(ROLE_NAMES);

/** LIST all folders and build { all, byRole } (cached on the connection). */
export async function resolveFolders(conn, client) {
  if (conn.folderCache) return conn.folderCache;

  const list = await client.list();
  const byRole = {};

  for (const role of ROLES) {
    let match = null;
    if (role === 'inbox') {
      match = list.find((f) => f.path.toUpperCase() === 'INBOX');
    } else {
      match =
        list.find((f) => f.flags?.has(ROLE_FLAG[role])) ||
        list.find((f) =>
          ROLE_NAMES[role].some((n) => f.path.toLowerCase() === n.toLowerCase()),
        );
    }
    if (match) byRole[role] = match.path;
  }

  const roleOf = (path) =>
    Object.entries(byRole).find(([, p]) => p === path)?.[0];

  conn.folderCache = {
    all: list.map((f) => ({ path: f.path, role: roleOf(f.path) })),
    byRole,
  };
  return conn.folderCache;
}

/**
 * Accept either a role name ("inbox", "spam", "trash", "drafts", "archive",
 * "sent") or a literal folder path; return the real folder path.
 */
export async function resolveFolderArg(conn, client, name) {
  const cache = await resolveFolders(conn, client);
  const lower = name.toLowerCase();

  if (cache.byRole[lower]) return cache.byRole[lower];

  const literal = cache.all.find(
    (f) => f.path === name || f.path.toLowerCase() === lower,
  );
  if (literal) return literal.path;

  const available = cache.all.map((f) => f.path).join(', ');
  throw new Error(
    `Folder "${name}" not found. Available folders: ${available}. ` +
      `You can also use role names: ${ROLES.join(', ')}. Call list_folders for details.`,
  );
}
