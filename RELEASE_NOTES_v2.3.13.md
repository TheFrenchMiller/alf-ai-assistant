# Alf v2.3.13 — Streaming SSE, Dynamic MCP Routing, French TTS & Auto-Updater

## Highlights
- **SSE streaming & dynamic tool routing**: Added `POST /chat/stream`, keyword/mode-based MCP tool filtering (`selectRelevantTools`), and automatic model tier selection (`selectModelForTurn`).
- **French TTS normalizer** (`server/french-tts-normalizer.ts`): Converts numbers, currencies, times, versions, ratios, units, and common symbols into natural spoken French before synthesis.
- **Persistent MCP ON/OFF preferences**: Added `POST /mcp/toggle` backed by `%APPDATA%\Alf\data\mcp-prefs.json`.
- **Signed Tauri v2 Auto-Updater**: Integrated Windows NSIS update checks and passive installation with strict CSP and safe backend shutdown before update restart.
