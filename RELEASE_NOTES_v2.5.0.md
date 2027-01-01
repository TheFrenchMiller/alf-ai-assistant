# Alf v2.5.0 — Jarvis Phases 1 & 2 (Mémoire FTS5, Briefing, Voix fluide, Raccourci global)

## Nouveautés
- **Mémoire structurée SQLite FTS5 (`server/memory-db.ts`)** : stockage local sans dépendance (`node:sqlite` + table virtuelle `memories_fts` avec triggers auto), catégories (`directives`, `projets`, `ecosysteme`, `jalons`, `faits`, `journal`), `tags`, TTL `expires_in_days`, migration douce depuis `MEMOIRE_ALF.md`, routes `GET /memory/search` & `DELETE /memory/:id`.
- **Briefing matinal automatique (`GET /jarvis/briefing` + `MorningBriefingCard.tsx`)** : synthèse lecture seule (zéro coût LLM) croisant CRM, emails non lus, mémoire structurée et santé MCP, affichée sur l'accueil du chat (masquable jusqu'au lendemain).
- **Mode Focus (Ne pas déranger)** : interrupteur persistant qui coupe les alertes et la voix non critiques tout en conservant les warnings et validations humaines.
- **Voix streaming phrase par phrase + barge-in** : file `enqueue()` dans `useSpeech.ts` lisant chaque phrase dès son arrivée dans le flux SSE, avec coupure immédiate à l'envoi d'un nouveau message.
- **Raccourci clavier global `Ctrl+Alt+Space`** (`tauri-plugin-global-shortcut`) : ramène Alf au premier plan, interrompt la voix en cours et place le focus sur la saisie.

## Compatibilité & sécurité
- Toutes les fonctionnalités et tous les onglets existants restent 100 % inchangés.
- Suite sécurité `npm run test:security` : **11/11 PASS**.
