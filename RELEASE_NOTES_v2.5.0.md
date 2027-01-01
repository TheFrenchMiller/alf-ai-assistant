# Alf v2.5.0 — SQLite FTS5 Memory, Morning Briefing & Global Shortcut

## Highlights
- **Structured SQLite FTS5 Memory** (`server/memory-db.ts`): Built-in `node:sqlite` store with FTS5 triggers, categories (`directives`, `projets`, `ecosysteme`, `jalons`, `faits`, `journal`), tags, optional TTL expiration, and non-destructive migration from `MEMOIRE_ALF.md`. Added `GET /memory/search` and `DELETE /memory/:id`.
- **Read-Only Morning Briefing** (`GET /jarvis/briefing` + `MorningBriefingCard`): Zero-LLM-cost home card summarizing CRM follow-ups, unread emails, recent notes, and MCP server health (dismissible per day).
- **Focus Mode**: Persistent toggle filtering non-critical toasts and voice output while keeping warnings and Human-in-the-Loop approvals visible.
- **Streaming TTS & Barge-In**: Sentence-by-sentence speech queue wired to SSE deltas, with immediate interruption when sending a new message.
- **Global Shortcut `Ctrl+Alt+Space`** (`tauri-plugin-global-shortcut`): Brings Alf to front, cuts speech, and focuses chat input.
