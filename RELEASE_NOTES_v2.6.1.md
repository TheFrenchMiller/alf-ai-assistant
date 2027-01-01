# Alf v2.6.1 — Envoi vocal automatique sur `Ctrl+Alt+Space`

## Amélioration
- **Flux mains libres `Ctrl+Alt+Space`** (`src/components/ChatPanel.tsx`) : lorsque la dictée est démarrée via `Ctrl+Alt+Space`, l'arrêt de l'enregistrement (`Ctrl+Alt+Space` ou `⏹`) transcrit puis **envoie automatiquement** le message.
- Un clic manuel sur le bouton `🎤` conserve le comportement habituel (pré-remplissage éditable avant envoi).
