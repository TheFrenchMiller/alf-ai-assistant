# Alf v2.6.0 — Jarvis Phase 3 (Journal d'audit, Planificateur local, Tray & Micro auto)

## Nouveautés
- **Journal d'audit unifié (`server/audit-log.ts`)** : base SQLite locale (`%APPDATA%\Alf\data\audit.db`, sans dépendance) traçant les actions exécutées, refusées et en erreur (`POST /execute-action`, `POST /reject-action`), avec masquage automatique `[REDACTED]` des secrets/tokens. Routes `GET /audit` & `DELETE /audit`.
- **Planificateur local (`server/scheduler.ts`)** : état persisté dans `%APPDATA%\Alf\data\schedules.json`, routines de maintenance non destructives par défaut (`mcp-health` toutes les 30 min, `memory-purge` toutes les 6 h). Routes `GET /scheduler/jobs`, `POST /scheduler/toggle`, `POST /scheduler/run-now`.
- **Icône dans la zone de notification (tray)** : menu **Ouvrir Alf** / **Quitter** ; fermer la fenêtre (`X`) cache Alf en arrière-plan afin que **`Ctrl+Alt+Space`** reste disponible en permanence.
- **Démarrage micro auto sur `Ctrl+Alt+Space`** : ramène Alf au premier plan (`always_on_top` toggle), coupe la voix en cours et démarre/arrête l'enregistrement micro automatiquement.

## Vérifications
- `tsc && vite build` : OK.
- `npm run test:security` : **11/11 PASS**.
