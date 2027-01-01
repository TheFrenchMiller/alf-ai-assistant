# Alf v2.6.0 — Audit Log, Local Scheduler, System Tray & Auto-Mic

## Highlights
- **Unified SQLite Audit Log** (`server/audit-log.ts`): Tracks executed, rejected, and failed Human-in-the-Loop actions locally in `%APPDATA%\Alf\data\audit.db` with automatic secret/token redaction (`[REDACTED]`). Added `GET /audit` and `DELETE /audit`.
- **Local Maintenance Scheduler** (`server/scheduler.ts`): Zero-dependency background routines (`mcp-health` every 30 min, `memory-purge` every 6 h), persisted in `%APPDATA%\Alf\data\schedules.json`. Added `GET /scheduler/jobs`, `POST /scheduler/toggle`, and `POST /scheduler/run-now`.
- **Windows System Tray**: Closing the window (`X`) hides Alf to the tray so `Ctrl+Alt+Space` stays available at all times. Tray menu provides **Open Alf** and **Quit**.
- **Auto-mic on `Ctrl+Alt+Space`**: Restores Alf to the foreground, interrupts ongoing speech, and starts/stops recording automatically.
