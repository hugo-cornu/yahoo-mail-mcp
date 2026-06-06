# yahoo-mail-mcp

Serveur MCP pour Yahoo Mail via IMAP. Lecture, recherche, tri, labels/dossiers, corbeille,
suppression définitive (avec garde-fou), création de brouillons. **N'envoie jamais d'email.**

## Pourquoi IMAP ?

Yahoo n'a pas d'API REST publique pour le mail et l'OAuth mail est fermé aux développeurs
individuels. La voie officielle est IMAP (`imap.mail.yahoo.com:993`) avec un **mot de passe
d'application**.

## Setup

```bash
# 1. Yahoo : activer la validation en 2 étapes (obligatoire), puis
#    Compte → Sécurité → "Générer un mot de passe d'application" → copier les 16 caractères.

# 2. Stocker le mot de passe dans le Keychain macOS (jamais en clair dans une config)
security add-generic-password -s yahoo-mail-mcp -a "<email-yahoo>" -w "<app-password>"

# 3. Installer les dépendances
cd ~/Tools/yahoo-mail-mcp && npm install

# 4. Enregistrer dans Claude Code (scope user → disponible partout)
claude mcp add --scope user yahoo-mail --env YAHOO_USER=<email-yahoo> \
  -- node /Users/hugocornu/Tools/yahoo-mail-mcp/src/server.js

# 5. Vérifier
claude mcp list   # yahoo-mail doit apparaître "connected"
```

## Outils exposés (11)

| Outil | Type | Description |
|---|---|---|
| `list_folders` | lecture | Dossiers + rôles (spam Yahoo = "Bulk Mail") |
| `mailbox_stats` | lecture | Compteurs messages/non-lus par dossier |
| `search_emails` | lecture | Recherche par dossier/from/subject/unseen/dates, paginée, récents d'abord |
| `read_email` | lecture | Headers + corps texte, pièces jointes listées (non téléchargées) |
| `mark_read` / `mark_unread` | écriture | Flag `\Seen` en batch |
| `move_emails` | écriture | Déplacement batch (archive, spam, dossier custom) |
| `create_folder` | écriture | Création de dossier |
| `trash_emails` | écriture | Vers la corbeille (récupérable ~30 j) |
| `delete_emails` | **destructif** | Suppression définitive — exige `confirm: true` |
| `create_draft` | écriture | Brouillon dans Drafts (aucun envoi possible) |

## Notes de conception

- **Une seule connexion IMAP** persistante, opérations sérialisées (mutex) — Yahoo limite à ~3
  connexions et rate-limite les FETCH en masse (fetch chunké à 50 + retry backoff).
- **UID par dossier** : les UID de `search_emails` ne valent que pour ce dossier et tant que
  `uidValidity` ne change pas. Toute opération batch prend `{folder, uids[]}`.
- Dossiers résolus explicitement via LIST (SPECIAL-USE Yahoo peu fiable) ; les noms de rôle
  `inbox/sent/drafts/trash/spam/archive` sont acceptés partout.
- Secret uniquement dans le Keychain (`security find-generic-password` au démarrage).
  Fallback dev : env `YAHOO_APP_PASSWORD`.
- Cœur IMAP générique (`connection.js` paramétré par un objet `account`) → multi-comptes
  possible plus tard.

## Dépannage

- **Auth échouée** : régénérer l'app password ; le mot de passe normal Yahoo ne marche pas en IMAP.
- **Rate-limit** : réduire `limit`, réessayer après quelques instants.
- Inspecter les logs : ils sortent sur stderr (visibles via `claude mcp logs yahoo-mail` ou en
  lançant `YAHOO_USER=<email> node src/server.js` à la main).
