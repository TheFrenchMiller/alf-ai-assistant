# Alf v2.6.2 — Détection de silence auto (1,6 s) & version dynamique

## Améliorations
- **100 % mains libres sur `Ctrl+Alt+Space`** (`src/hooks/useAudioRecorder.ts` + `src/components/ChatPanel.tsx`) : détection automatique de fin de parole (**1,6 s de silence** via Web Audio `AnalyserNode`, zéro dépendance) → arrêt automatique, transcription et envoi immédiat du message sans clic supplémentaire.
- **Version dynamique `__APP_VERSION__`** (`vite.config.ts` + `Sidebar.tsx`, `McpBottomBar.tsx`, `FeedbackModal.tsx`) : la version affichée partout provient désormais automatiquement de `package.json` (plus aucune version `2.3.13` codée en dur).
