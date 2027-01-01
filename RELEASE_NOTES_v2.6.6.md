# Alf v2.6.6 — Continuous Hands-Free Voice Conversation

## Improvements
- **Automatic follow-up listening (`src/App.tsx`, `src/components/ChatPanel.tsx`)**: After a voice conversation starts with **`Ctrl+Alt+Space`**, Alf now automatically reopens the microphone (with **0.8s** adaptive silence detection) right after finishing each spoken reply, so you can keep talking naturally without pressing the shortcut again.
- Cleanly exits the voice loop on **Escape**, typing/sending a text message, enabling **Focus Mode**, disabling voice, or when no speech is detected before timeout.
