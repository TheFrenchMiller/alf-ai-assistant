# Alf v2.6.5 — Live MCP LED Sync & Adaptive Voice Silence Detection

## Fixes
- **Instant MCP status refresh after `gerer_mcp`** (`src/App.tsx`): Automatically refreshes `serverStatus` right after Alf enables or disables an MCP server via chat/voice — no manual F5 required.
- **Adaptive Web Audio VAD fix** (`src/hooks/useAudioRecorder.ts`): Explicitly resumes suspended `AudioContext` on Windows WebView2, calibrates room noise floor during the first 300ms (`threshold = max(0.028, noiseFloor * 2.5)`), polls every 80ms for accurate **0.8s** end-of-speech stop, and adds a 15s safety timeout if no speech is detected.
