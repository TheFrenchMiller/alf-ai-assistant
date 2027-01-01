# Alf v2.4.0 — Double couche persona locale & socle public neutre

## Nouveautés
- **Double couche de personnalité locale privée** : `server/prompts/index.ts` charge désormais optionnellement `%APPDATA%\Alf\data\persona.local.md` (ou `ALF_LOCAL_PERSONA_PATH`) juste après `security.md`. Ce fichier reste strictement local et hors Git (`*.local.md`, `persona.local.md` ajoutés au `.gitignore`).
- **Socle de prompts public neutre** : retrait des références personnelles/agence/média spécifiques des prompts embarqués (`core.md`, `security.md`, `dev.md`, `dossiers.md`, `prospection.md`, `reporting.md`).
- **Mode rédactionnel générique** : remplacement de l'ancien module privé par `server/prompts/editorial.md`, générique et réutilisable par tout utilisateur.

## Sécurité & qualité
- **S-01** : fichiers de mémoire et d'historique de conversation retirés de l'index Git (`SAUVEGARDE_CONVERSATION_*.md` ignoré).
- **S-02** : suppression des chemins locaux codés en dur dans `src/hooks/useBackend.ts` (`VITE_*` optionnels) et `server/social-planner.ts` (`ALF_SOCIAL_CLIENTS_ROOT` requis).
- **S-03** : validation regex stricte des paramètres Sanity (`project_id`, `dataset`, `doc_type`) dans `server/site-connectors.ts`.
- **S-05** : ajout de timeouts `AbortSignal.timeout(10000)` sur les appels `fetch` externes et locaux.
- **S-06** : suppression du composant inutilisé `src/components/UpdateBanner.tsx`.
- **Suite sécurité isolée** : correction de `tests/security.test.mjs` (`ALF_MCP_CONFIG_PATH`, `ALF_PLUGINS_DIR`, `ALF_USER_MCP_PATH`, `ALF_LOCAL_PERSONA_PATH`) — **11/11 PASS**.
