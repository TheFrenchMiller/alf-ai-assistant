# Alf v2.4.1 — Correctif chargement serveurs MCP core

## Correctif
- **CRM / serveurs MCP core (`Outil inconnu : briefing_du_jour`)** : chargement optionnel de `%APPDATA%\Alf\data\runtime.local.json` (ou `ALF_RUNTIME_CONFIG_PATH`) au démarrage de `server/index.ts`, avant `dotenv.config` et `new McpManager()`.
  - Restaure le chargement des 8 serveurs MCP core (`prospection`, `email`, `dev`, `websearch`, `wordpress`, `analytics`, `instagram`, `google-workspace`) sur les postes locaux sans coder aucun chemin personnel en dur dans le dépôt public ou l'installeur.
  - Les variables d'environnement déjà définies gardent la priorité.
- **Tests sécurité** : isolation de `ALF_RUNTIME_CONFIG_PATH` dans `tests/security.test.mjs` (**11/11 PASS**).
