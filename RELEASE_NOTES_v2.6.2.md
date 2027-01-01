# Alf v2.6.2 — Hands-Free Voice (0.8s VAD) & Dynamic Version

## Highlights
- **Hands-free voice capture**: Added local Web Audio silence detection (**0.8s** after speech ends, zero external dependencies) in `useAudioRecorder.ts`. Stopping automatically transcribes and sends the message when triggered via `Ctrl+Alt+Space`.
- **Dynamic version display**: Replaced hardcoded version strings with Vite `__APP_VERSION__` injected from `package.json` across `Sidebar`, `McpBottomBar`, and `FeedbackModal`.
