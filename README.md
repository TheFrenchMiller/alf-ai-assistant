# Alf — Local-First Autonomous Desktop AI Assistant

![Version](https://img.shields.io/badge/version-2.6.8-712882.svg?style=for-the-badge)
![Stack](https://img.shields.io/badge/Tauri%20v2%20%7C%20Rust%20%7C%20React%2019-24C8D8.svg?style=for-the-badge)
![Protocol](https://img.shields.io/badge/MCP-On--Demand%20Lazy%20Loading-22C55E.svg?style=for-the-badge)
![Security](https://img.shields.io/badge/Security%20Tests-11%2F11%20Passing-10B981.svg?style=for-the-badge)
[![CI](https://github.com/TheFrenchMiller/alf-ai-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/TheFrenchMiller/alf-ai-assistant/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg?style=for-the-badge)

**Alf** is a **local-first, extensible, voice-enabled desktop AI assistant** built with **Tauri v2, Rust, React 19, TypeScript, and the Model Context Protocol (MCP)**. Your files, SQLite databases, memory, audit logs, and voice synthesis stay on your machine, while model inference can switch between **Google Gemini API** and **local offline LLMs (`Ollama` / `LM Studio` / `vLLM`)**.

- **[Download latest Windows installer (`Alf_2.6.8_x64-setup.exe`)](https://github.com/TheFrenchMiller/alf-ai-assistant/releases/latest)**
- **Website:** https://alf.thefrenchmiller.com
- **Changelog:** [`CHANGELOG.md`](./CHANGELOG.md)

---

## Key Features (`v2.6.8`)

- **On-Demand (Lazy) MCP & Live Toggles**: Essential servers (`email`, `prospection`) start immediately while other MCP servers stay in standby (`0 RAM / 0 CPU`), wake automatically when needed by the active mode or prompt, and sleep again after 15 minutes of inactivity. Right-panel **ON / standby / OFF** buttons update immediately; manually disabled servers never auto-wake.
- **Hands-Free Voice & System Tray**: Press **`Ctrl+Alt+Space`** from anywhere to bring Alf to the front, interrupt ongoing speech (barge-in), start recording, stop automatically after **0.8s of silence**, transcribe, and send the message. Closing the window hides Alf to the Windows system tray.
- **Structured SQLite FTS5 Memory**: Local `memory.db` (`node:sqlite`, zero extra dependencies) with categories, tags, optional TTL expiration, and non-destructive migration from `MEMOIRE_ALF.md`.
- **Dual-Layer Persona**: Clean, neutral public prompts in `server/prompts/` with optional private personality overrides loaded from `%APPDATA%\Alf\data\persona.local.md` (strictly gitignored).
- **Read-Only Morning Briefing**: Zero-LLM-cost home card summarizing CRM follow-ups, unread emails, recent notes, and MCP server health.
- **Focus Mode**: Filters non-critical toasts and voice output while keeping warnings and Human-in-the-Loop approval prompts visible.
- **Audit Log & Local Maintenance Scheduler**: Local SQLite audit trail (`audit.db`) with automatic secret/token redaction (`[REDACTED]`), plus lightweight background routines (`mcp-health`, `memory-purge`).
- **Hardened Security & Human-in-the-Loop**: Prompt injection isolation, mandatory approval before sensitive actions (`envoyer_email`, `ecrire_fichier`, CMS publishing), strict localhost CORS, `127.0.0.1` binding, and `.env` / credential OS guards.
- **Hybrid Cloud / Local AI**: Switch between Cloud Gemini (with dynamic `FAST_MODEL` / `PRO_MODEL` routing and SSE streaming) and local `Ollama` / `LM Studio` / `vLLM` endpoints.
- **Workspaces**: Built-in Client Hub & Reporting, Local SQLite CRM & Prospection, Press Relations, Social Planner, Offline Team RBAC, and standalone zero-key Demo Mode.

---

## Interface Preview

<table>
  <tr>
    <td width="50%" align="center">
      <img alt="Alf v2.6.7 Studio & Morning Briefing" src="./docs/screenshots/alf-v2.6.7-studio.png" /><br/>
      <sub><b>Studio & Morning Briefing</b> (<code>v2.6.7</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img alt="Alf v2.6.7 Prospection CRM" src="./docs/screenshots/alf-v2.6.7-prospection-crm.png" /><br/>
      <sub><b>Local SQLite CRM & Prospection</b> (<code>v2.6.7</code>)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img alt="Alf v2.6.7 Settings & Local AI" src="./docs/screenshots/alf-v2.6.7-settings.png" /><br/>
      <sub><b>Settings, Edge AI & Voice Engine</b> (<code>v2.6.7</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img alt="Alf v2.6.7 Social Planner" src="./docs/screenshots/alf-v2.6.7-client-social.png" /><br/>
      <sub><b>Client Hub & Social Planner</b> (<code>v2.6.7</code>)</sub>
    </td>
  </tr>
</table>

*Screenshots captured in zero-key Demo Mode (`v2.6.7`). [Watch short demo clip (`alf-v2.6.7-demo.mp4`, 0.21 MB)](./docs/screenshots/alf-v2.6.7-demo.mp4).*

---

## Quick Start

### Option A — Windows Installer (Recommended)
1. Download the latest `Alf_2.6.8_x64-setup.exe` from [GitHub Releases](https://github.com/TheFrenchMiller/alf-ai-assistant/releases/latest).
2. Install and launch — **Demo Mode** starts automatically with zero API keys required.

### Option B — Run from Source
```bash
# Requires Node.js 22+ (Rust/Cargo needed only for Tauri desktop builds)
npm install

# Start backend orchestrator (http://127.0.0.1:3001)
npm run server

# In a second terminal, launch the UI
npm run dev          # Browser (http://localhost:1420)
npm run tauri dev    # Native desktop app
```

### Verification & QA
```bash
npm run build           # TypeScript + Vite production build
npm run test:security   # 11/11 automated security & zero-PII checks
npm run test:e2e        # Playwright E2E UI tests
npm run bench:resources # Cold boot, RAM & local latency benchmark
```

---

## Local Configuration (Private & Gitignored)

All personal paths, personas, and runtime data stay outside Git under `%APPDATA%\Alf\data\`:

| File | Purpose |
| :--- | :--- |
| `runtime.local.json` | Optional local paths (`ALF_ENV_PATH`, `ALF_MCP_CONFIG_PATH`, `MCP_SERVERS_DIR`, `DEV_ROOT_PATH`, `ALF_SOCIAL_CLIENTS_ROOT`) |
| `persona.local.md` | Optional private personality layer injected right after `security.md` |
| `mcp-prefs.json` | Persisted manual ON/OFF states for MCP servers |
| `memory.db` / `audit.db` | Local SQLite FTS5 memory and redacted audit log |
| `schedules.json` | Local maintenance scheduler state |

---

## Open-Core Model

| Edition | License | Scope |
| :--- | :--- | :--- |
| **Alf Core** *(this repo)* | **Apache 2.0** | Desktop app, orchestrator, 8 core MCP servers, security sandbox, HITL approvals, Client Hub, CRM, Press Relations, Social Planner, Team RBAC, and `plugin.json` loader |
| **Community Plugins** | Free | Optional MCP extensions auto-discovered from `%APPDATA%\Alf\plugins\` |
| **Alf Pro Packs** | Commercial (optional) | Specialized agency/media add-ons installed cleanly as external plugins without forking Alf Core |

---

## Documentation

| Document | Description |
| :--- | :--- |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Architecture, request lifecycle, and module map |
| [`docs/API.md`](./docs/API.md) | Orchestrator HTTP API reference |
| [`docs/SECURITY.md`](./docs/SECURITY.md) | Threat model, sandboxing, and security suite |
| [`docs/MCP-SERVERS.md`](./docs/MCP-SERVERS.md) | Core MCP servers and plugin authoring guide |
| [`docs/DEV-SETUP.md`](./docs/DEV-SETUP.md) | Local development setup and test suites |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | Contribution guidelines and security rules |

---

## License

Licensed under the [Apache License 2.0](./LICENSE). Created by [The French Miller](https://www.thefrenchmiller.com).
