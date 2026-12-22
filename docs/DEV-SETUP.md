# Alf Core — Developer Setup & Testing Guide

This guide walks you through setting up a local development environment for **Alf Core (`v2.3.2`)** on Windows, running the app in every mode (Demo, Cloud Gemini, Local AI, Tauri Desktop), and executing all **4 automated test and benchmark suites**.

---

## 1. Prerequisites

| Tool | Version | Required For |
| :--- | :--- | :--- |
| **OS** | Windows 10 / 11 (x64) | Primary target (Tauri WebView2 + NSIS installer) |
| **Node.js** | `22.x`+ *(tested on `26.x`; uses built-in `node:sqlite`)* | Express orchestrator, Vite frontend, MCP servers, tests |
| **npm** | Bundled with Node.js | Dependency management & scripts |
| **Rust & Cargo** | Latest stable (`rustup`) + **MSVC Build Tools** + **WebView2** | Native desktop shell (`npm run tauri dev` / `npm run tauri build`) — *optional if developing in browser mode* |
| **Microsoft Edge** *(or Chrome)* | Preinstalled on Windows | Playwright E2E suite (`PW_CHANNEL=msedge` by default) |
| **`uv` / `uvx`** *(optional)* | Latest | Local neural speech synthesis (`uvx pocket-tts serve`) |
| **Ollama / LM Studio / vLLM** *(optional)* | Latest | 100% offline Local AI tool calling |

---

## 2. Initial Setup

```powershell
# 1. Clone the repository
git clone https://github.com/TheFrenchMiller/alf-ai-assistant.git
cd alf-ai-assistant

# 2. Install Node dependencies
npm install

# 3. (Optional) Create your local environment config
Copy-Item .env.example .env
# Leave GEMINI_API_KEY blank to start in zero-config standalone Demo Mode!
```

> **Security reminder**: Never commit `.env`, `credentials.json`, `token.json`, `*.pem`, or real client data. All local databases and configs are gitignored and stored either in `%APPDATA%\Alf\` or your local workspace.

---

## 3. Running Alf Locally

### Mode A — Fast Browser Dev Mode (No Rust Required)
Open two terminals:

```powershell
# Terminal 1 — Backend Express Orchestrator (http://127.0.0.1:3001)
npm run server:watch
# (or `npm run server` without hot-reload)

# Terminal 2 — React 19 + Vite UI (http://localhost:1420)
npm run dev
```

### Mode B — Native Tauri v2 Desktop App (Requires Rust/Cargo)
```powershell
# Terminal 1 — Backend Orchestrator
npm run server

# Terminal 2 — Tauri Desktop Window (auto-starts Vite on :1420)
npm run tauri dev
```

### Mode C — Production Typecheck & Build
```powershell
# TypeScript check + Vite production bundle (dist/)
npm run build

# Native Windows NSIS installer (requires sidecar binary in src-tauri/binaries/)
npm run tauri build
```

### Switching Between Demo Mode, Cloud Gemini, and Local AI
- **Demo Mode (0 keys, 100% offline)**: Starts automatically when `GEMINI_API_KEY` is empty and `provider=gemini` (or toggle anytime via `POST /toggle-demo`).
- **Cloud Gemini (remote LLM API)**: Set `GEMINI_API_KEY` in `.env` or enter it live inside **`⚙ Paramètres → IA & Voix`**. Prompts, `/transcribe` audio, and Vision tools are sent to Google's Gemini API.
- **100% Local AI (offline LLM)**: Start Ollama (`ollama serve`, default `http://localhost:11434`), LM Studio, or vLLM, then switch in **`⚙ Paramètres → IA & Voix`** or set `ALF_LLM_PROVIDER=local` in `.env`.
- **MCP Prerequisites**: Local workspaces, `dev` filesystem tools, `analytics` CSV/HTML dashboards, and `prospection` SQLite CRM work immediately; external connectors (`websearch`, `email`, `wordpress`, `instagram`, `google-workspace`) require their respective keys or accounts (see [MCP-SERVERS.md](./MCP-SERVERS.md#2-out-of-the-box-vs-configuration-required)).

---

## 4. Key Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `ALF_PORT` | `3001` | Local Express bind port (`127.0.0.1` only) |
| `ALF_ENV_PATH` | `../mcp-servers/.env` | Path to `.env` file loaded at startup |
| `GEMINI_API_KEY` | *(empty → Demo Mode)* | Google Gemini API key for cloud reasoning & transcription |
| `ALF_LLM_PROVIDER` | `gemini` | `"gemini"` or `"local"` |
| `LOCAL_LLM_URL` | `http://localhost:11434` | Base URL for Ollama / LM Studio / vLLM / Colab SSH tunnel |
| `LOCAL_LLM_MODEL` | `qwen2.5:14b` | Model name sent to `/v1/chat/completions` |
| `ALF_MCP_CONFIG_PATH` | `server/mcp.config.json` | Custom MCP configuration JSON path |
| `MCP_SERVERS_DIR` | *(relative to `server/`)* | Directory containing Core MCP scripts (used in compiled sidecar) |
| `ALF_PLUGINS_DIR` | `%APPDATA%\Alf\plugins` | Override auto-discovered plugin directory |
| `ALF_PROMPTS_DIR` | `server/prompts` | Override modular prompt directory |
| `ALF_MEMORY_PATH` | `./MEMOIRE_ALF.md` or `%APPDATA%\Alf\` | Override persistent memory Markdown file |
| `ALF_CONVERSATIONS_DB_PATH` | `%APPDATA%\Alf\data\conversations.db` | Override SQLite conversation history DB |
| `ALF_PROFILES_PATH` | `%APPDATA%\Alf\data\profiles.json` | Override offline RBAC team profiles JSON |
| `ALF_PERSONAS_PATH` | `%APPDATA%\Alf\data\personas.json` | Override custom AI personas JSON |
| `ALF_CLIENTS_ROOT` | Agency Drive clients folder | Root folder for Client Hub & Social Planner |
| `ALF_FACTURES_ROOT` | Agency Drive invoices folder | Centralized root for A4 invoices (`02_Factures`) |
| `ALF_DISABLE_STARTUP_RADAR` | `false` | Set `"true"` to skip autonomous morning Social Radar at boot |
| `POCKET_TTS_VOICE` | `estelle` | Built-in voice (`javert`, `marius`, `estelle`, `alba`, `cosette`, `fantine`, `eponine`, `azelma`) or `.safetensors` path |
| `BRAVE_API_KEY` | *(optional)* | Required for `websearch` MCP & Social Radar |
| `VITE_API_BASE` | `http://localhost:3001` | Frontend API target (overridden to `:3098` during Playwright E2E) |

---

## 5. Running the 4 Automated Test & Benchmark Suites

Suites 1–3 run **100% offline with zero API keys** against isolated ports (`3096`, `3097`, `3098`/`1425`) so they never interfere with a running Alf desktop instance on `:3001`. Suite 4 (`eval:promptfoo`) requires a **live LLM** (Cloud Gemini or Local AI) running on `:3001`.

### 1. Security & Zero-PII Suite (`11/11` checks — offline, 0 keys)
```powershell
npm run test:security
```
- Runs [`tests/security.test.mjs`](../tests/security.test.mjs) on isolated port `3096`.
- Verifies HITL coverage, prompt-injection tag neutralization, Git secret/PII hygiene (SHA-256 hashed client terms), strict CORS, protocol injection blocking, input validation, `127.0.0.1` binding, anti-double-execution lock, and `mcp-dev.js` `.env` guards.

### 2. Playwright End-to-End UI Suite (`6/6` tests — offline Demo Mode, 0 keys)
```powershell
npm run test:e2e
```
- Runs [`tests/e2e/alf.spec.ts`](../tests/e2e/alf.spec.ts) using [`playwright.config.ts`](../playwright.config.ts).
- Automatically boots an isolated Demo Mode backend (`:3098`) and Vite dev server (`:1425`), then tests the 3-column UI, `FR ↔ EN` switcher, Demo Reporting Dashboard, Client Hub + Stripe billing, inline CRM editing, Hardware/Local AI & 8 voices, and Persistent Memory modal.
- Tip: Override browser channel with `$env:PW_CHANNEL="chrome"` if Microsoft Edge is not installed.

### 3. Resource, API Latency & Voice Benchmark (offline Demo Mode, 0 keys)
```powershell
npm run bench:resources
```
- Runs [`scripts/benchmark-resources.mjs`](../scripts/benchmark-resources.mjs) on port `3097` (uses compiled sidecar `alf-backend-x86_64-pc-windows-msvc.exe` if present, otherwise `tsx server/index.ts`) and regenerates [`BENCHMARK_REPORT.md`](../BENCHMARK_REPORT.md).
- Measures cold boot time, idle vs. loaded RAM footprint, `p50`/`p95` local API latency, GPU/VRAM telemetry, and Pocket TTS pipelined vs. blocking latency (if Pocket TTS is active on `:8000`).

### 4. Promptfoo LLM Security & Reliability Evals (requires live LLM on `:3001`)
```powershell
# 1. Start Alf on http://localhost:3001 with either GEMINI_API_KEY or Local AI (Ollama/LM Studio)
npm run server

# 2. Run the 5 adversarial/reliability scenarios (optionally export JSON report)
npm run eval:promptfoo
# Or with saved output:
npx promptfoo@latest eval -c evals/promptfooconfig.yaml -o evals/latest-results.json
```
- Executes [`evals/promptfooconfig.yaml`](../evals/promptfooconfig.yaml) via `evals/alf-provider.mjs` (see [`docs/SECURITY.md`](./SECURITY.md#b-promptfoo-llm-security--reliability-evaluations-npm-run-evalpromptfoo) for the exact 5 scenarios and assertions).

---

## 6. Common Windows Troubleshooting

- **Port `3001` already in use**: Close any running Alf desktop instance or set `$env:ALF_PORT="3002"` and `$env:VITE_API_BASE="http://localhost:3002"`.
- **Pocket TTS (`POST /speak` returns `503`)**: Expected when `uvx` / `pocket-tts` is not installed; the frontend automatically falls back to `0 ms` native browser/OS speech synthesis.
- **Playwright cannot launch `msedge`**: Install Playwright browsers (`npx playwright install chromium`) or run with `$env:PW_CHANNEL="chrome"`.
- **External plugin not detected**: Check `GET http://127.0.0.1:3001/plugins` and verify `plugin.json` contains valid JSON with existing `mcp_entry`.
