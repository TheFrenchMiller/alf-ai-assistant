# Alf Core — Developer Architecture Guide

This document explains how **Alf Core (`v2.3.2`)** works under the hood so an external contributor can understand the codebase, trace a user request end to end, and safely extend the system within 30 minutes.

For the product overview and quick start, see [README.md](../README.md). For endpoints, security guarantees, MCP servers, and setup, see:
- [API Reference](./API.md)
- [Security Architecture](./SECURITY.md)
- [MCP Servers & Plugin Authoring](./MCP-SERVERS.md)
- [Developer Setup & Testing](./DEV-SETUP.md)

---

## 1. High-Level System Topology

Alf is a **local-first desktop application** composed of three runtime layers running exclusively on the user's machine:

1. **Desktop Shell (`src-tauri/`)**: Lightweight **Tauri v2 / Rust** shell (`alf-201-hq`) that renders the React UI inside WebView2 and bundles the compiled Node/Bun orchestrator as an external sidecar (`binaries/alf-backend`).
2. **Frontend Studio UI (`src/`)**: **React 19 + TypeScript + Tailwind CSS + Vite** 3-column workspace talking strictly to `http://127.0.0.1:3001` via the typed client in [`src/api.ts`](../src/api.ts).
3. **Local Orchestrator (`server/`) + MCP Fleet (`../mcp-servers/` & `%APPDATA%\Alf\plugins\`)**: **Express 5 + TypeScript** server bound strictly to `127.0.0.1` that orchestrates LLM inference (Cloud Gemini or OpenAI-compatible Local AI), RBAC enforcement, the Prompt Injection Sandbox, Human-in-the-Loop approvals, local SQLite storage, Pocket TTS voice streaming, and child MCP server processes over `stdio`.

```mermaid
flowchart LR
    subgraph Desktop["Desktop App (Tauri v2 + React 19)"]
        UI["UI Panels & ChatPanel<br/>(src/App.tsx, src/components/*)"]
        Client["Typed HTTP Client<br/>(src/api.ts)"]
        VoiceUI["Pipelined Speech Hook<br/>(src/hooks/useSpeech.ts)"]
        UI --> Client
        UI --> VoiceUI
    end

    subgraph Backend["Local Orchestrator (127.0.0.1:3001 · server/)"]
        Express["Express 5 Router + Strict CORS<br/>(server/index.ts)"]
        Orch["Cloud Orchestrator (Gemini)<br/>(server/orchestrator.ts)"]
        LocalLLM["Local AI Engine (Ollama/LM Studio/vLLM)<br/>(server/local-llm.ts)"]
        Demo["Standalone Demo Mode<br/>(server/asus-demo.ts)"]
        RBAC["Offline Team Profiles & RBAC<br/>(server/profiles.ts)"]
        Sec["Security Sandbox & HITL Rules<br/>(server/security.ts)"]
        Prompts["Modular Prompts & Personas<br/>(server/prompts/ + personas.ts)"]
        Mem["Persistent Memory & SQLite History<br/>(memory.ts + conversations-db.ts)"]
        MCPMgr["McpManager + Plugin Loader<br/>(mcp-manager.ts + plugins-loader.ts)"]
        TTS["Pocket TTS Sidecar Proxy<br/>(127.0.0.1:8000)"]
    end

    subgraph MCP["Local MCP Child Processes (stdio JSON-RPC)"]
        CoreMCP["8 Core MCP Servers<br/>(email, analytics, prospection,<br/>google-workspace, wordpress,<br/>instagram, dev, websearch)"]
        Plugins["Zero-Fork Plugins<br/>(%APPDATA%/Alf/plugins/*/plugin.json)"]
    end

    Client <-->|HTTP JSON| Express
    VoiceUI <-->|POST /speak| TTS
    Express --> Orch
    Express --> LocalLLM
    Express --> Demo
    Orch --> Prompts
    Orch --> Mem
    Orch --> RBAC
    Orch --> Sec
    Orch --> MCPMgr
    LocalLLM --> Prompts
    LocalLLM --> Sec
    LocalLLM --> MCPMgr
    MCPMgr <-->|stdio| CoreMCP
    MCPMgr <-->|stdio| Plugins
```

### Local vs. Cloud Data-Flow Boundary

Alf is **local-first**, not strictly air-gapped in its default configuration. Contributors and reviewers should clearly distinguish what executes on-device vs. what crosses the network:

| Operation | Execution Location | Network / Cloud Dependency |
| :--- | :--- | :--- |
| UI, Express (`127.0.0.1:3001`), RBAC, SQLite (`conversations.db`, `pipeline.db`, `analytics.db`), `MEMOIRE_ALF.md`, HTML/PDF dashboards, A4 invoices, Social Planner, Press Relations | **100% Local** | None |
| Speech synthesis (`POST /speak` Pocket TTS or browser `0 ms` TTS) | **100% Local** | None (after optional Pocket TTS model download) |
| Chat & tool calling when `llmProvider === "local"` (`server/local-llm.ts`) | **100% Local** *(or user-controlled SSH tunnel)* | Connects only to configured `LOCAL_LLM_URL` (e.g., `http://localhost:11434`) |
| Chat & tool calling when `llmProvider === "gemini"` (`server/orchestrator.ts`) | **Remote LLM (Google Gemini API)** | Sends system prompt, conversation turns, and sandboxed tool outputs to `gemini-3.8-flash` |
| Audio transcription (`POST /transcribe`) & Vision tools (`analyser_image`, `analytics_import_screenshot`) | **Remote LLM (Google Gemini API)** | Always uses Google Gemini (`gemini-3.5-transcribe` / `gemini-3.8-flash`) when invoked |
| External MCP servers (`websearch`, `email`, `wordpress`, `instagram`, `google-workspace`, `prospection` web scraper / Social Radar) | Local `stdio` child process → **Remote service** | Outbound network calls occur only when configured and explicitly called |

---

## 2. End-to-End Request Lifecycle

Below is the exact execution path of a user chat turn—including multi-tool loops, prompt-injection sandboxing, RBAC checks, and Human-in-the-Loop (HITL) approval pauses.

```mermaid
sequenceDiagram
    autonumber
    participant User as User (ChatPanel)
    participant API as src/api.ts
    participant Express as server/index.ts
    participant Orch as orchestrator.ts / local-llm.ts
    participant RBAC as profiles.ts & security.ts
    participant LLM as Gemini / Local LLM
    participant MCP as McpManager → MCP Server

    User->>API: sendMessage(prompt, conversationId, mode)
    API->>Express: POST /chat { prompt, conversationId, mode }

    alt Demo Mode (no Gemini key & provider=gemini, or forceDemoMode)
        Express-->>API: generateDemoResponse()
    else Live Gemini or Local AI
        Express->>Orch: chat(prompt, conversationId, mode)
        Orch->>Orch: getOrCreateSession() → loadPersistentMemory() + buildSystemInstruction(mode) + buildActiveProfilePromptContext()
        Orch->>LLM: sendMessage(prompt) with tool declarations (MCP tools + memoriser_note)

        loop Up to 20 turns (Cloud) / 10 turns (Local) while functionCalls exist
            LLM-->>Orch: functionCalls[]
            loop For each tool call
                Orch->>RBAC: canActiveProfileUseTool(callName)
                alt RBAC denied
                    RBAC-->>Orch: { allowed: false } → error functionResponse
                else Tool in TOOLS_REQUIRING_VALIDATION
                    RBAC->>RBAC: logExternalTriggerAudit(callName, externalSourcesSeen)
                    Orch->>Orch: Queue PendingAction (pause turn, store pendingTurn)
                else Safe / read tool
                    Orch->>MCP: callTool(callName, args) or executeMemoryTool()
                    MCP-->>Orch: rawResult
                    Orch->>Orch: Store rawResult in actions[] for UI rendering
                    Orch->>RBAC: wrapExternalContent(callName, rawResult)
                    RBAC-->>Orch: Sandboxed result (if in UNTRUSTED_CONTENT_TOOLS)
                end
            end

            alt Any PendingAction queued
                Orch-->>Express: Return early with pendingActions[]
            else All calls executed
                Orch->>LLM: Send turnResponses[] and continue loop
            end
        end

        Express->>Express: recordConversationTurn() → SQLite conversations.db
        Express-->>API: ChatResponse { conversationId, mode, response, actions, pendingActions }
    end

    API-->>User: Render markdown reply + Action cards + Approval cards

    opt User approves or edits a PendingAction in ActionPanel
        User->>API: executeAction(toolName, editedArgs, pendingId, conversationId)
        API->>Express: POST /execute-action
        Express->>Orch: executePendingAction() (checks resolvedPendingIds lock)
        Orch->>MCP: callTool(toolName, editedArgs)
        MCP-->>Orch: result
        Orch->>LLM: Flush collectedResponses (Mode NONE → prevents duplicate tool calls)
        Express-->>API: { result, alreadyExecuted }
    end
```

### Key Design Guarantees in the Loop
- **Never returns an empty response on max-turn cap**: If the model reaches `MAX_TOOL_TURNS` (20) while still requesting tools, `orchestrator.ts` sends a final closure turn with `FunctionCallingConfigMode.NONE` forcing a factual synthesis from already-collected results.
- **Anti-double-execution lock**: `Orchestrator.resolvedPendingIds` tracks every executed or rejected `pendingId`. Re-submitting the same `pendingId` returns `{ alreadyExecuted: true }` without invoking the MCP tool a second time.
- **Post-approval synchronization without re-triggering**: Once all pending actions in a turn are resolved (or if the user sends a follow-up prompt before deciding), `flushPendingTurnToChat()` syncs Gemini's chat history using `FunctionCallingConfigMode.NONE` so the model knows what succeeded/was canceled without re-proposing the same tool.
- **Resilient retries**: `withRetry()` automatically retries transient Gemini errors (`429`, `503`, `RESOURCE_EXHAUSTED`, `ECONNRESET`, `ETIMEDOUT`, `fetch failed`), parsing Google's `retryDelay` hint when present.

---

## 3. Server Module Responsibilities (`server/`)

Every backend module has a focused responsibility. Domain workspaces share the same Express process so they remain zero-latency (`p50 ~0.8–1.4 ms`) and share local configuration/RBAC state.

| Module | Responsibility | Primary Consumers / Storage |
| :--- | :--- | :--- |
| `server/index.ts` | Express 5 bootstrap, strict CORS middleware, `127.0.0.1` binding, Pocket TTS process lifecycle, startup autonomous Social Radar trigger, and all HTTP routes. | Entry point (`npm run server` / compiled sidecar) |
| `server/orchestrator.ts` | Stateful Gemini chat sessions (`gemini-3.8-flash`), multi-tool loop, RBAC/HITL gating, `resolvedPendingIds` lock, `withRetry()`, and audio transcription (`gemini-3.5-transcribe`). | `POST /chat`, `/execute-action`, `/reject-action`, `/transcribe`, `/reset` |
| `server/local-llm.ts` | Hardware telemetry (`detectHardwareTelemetry` via `nvidia-smi` / Windows WMI), local server probing (`/api/tags`, `/v1/models`), and OpenAI-compatible local tool-calling loop (`Ollama`, `LM Studio`, `vLLM`, `llama.cpp`). | `GET /system/hardware`, `GET/POST /llm/config`, `POST /chat` (when `provider=local`) |
| `server/mcp-manager.ts` | Reads `mcp.config.json`, expands `${ENV_VAR}`, merges auto-discovered plugins from `plugins-loader.ts`, manages `StdioClientTransport` connections, indexes tools by name and domain, and executes `callTool()` (10 min timeout). | `Orchestrator`, `local-llm.ts`, `index.ts` |
| `server/plugins-loader.ts` | Zero-fork plugin micro-hook: scans `%APPDATA%\Alf\plugins\*\plugin.json` (or `ALF_PLUGINS_DIR`), resolves NTFS junctions via `realpathSync`, classifies groups (`pro`, `community`, `extension`), and returns MCP server definitions + security hook lists. | `McpManager`, `GET /plugins` |
| `server/security.ts` | Central security registry: `TOOLS_REQUIRING_VALIDATION`, `UNTRUSTED_CONTENT_TOOLS`, dynamic `registerPluginSecurityRules()`, `wrapExternalContent()` tag-escape sanitizer, and `logExternalTriggerAudit()`. | `Orchestrator`, `local-llm.ts`, `McpManager` |
| `server/profiles.ts` | Offline multi-user team accounts & RBAC (`admin`, `manager`, `member`), `scrypt` PIN hashing + `timingSafeEqual`, module/tool allowlists (`ADMIN_SENSITIVE_TOOLS`), organization brand charter injection, and isolated per-user memory filenames (`MEMOIRE_prof_*.md`). | `/profiles/*`, `Orchestrator`, `memory.ts` |
| `server/memory.ts` | Persistent local Markdown memory (`MEMOIRE_ALF.md` or per-profile memory file), structured section appending (`journal`, `directives`, `ecosysteme`, `jalons`), deduplication, and built-in `memoriser_note` tool definition/executor. | `GET/POST /memory*`, `Orchestrator`, `local-llm.ts` |
| `server/conversations-db.ts` | Zero-dependency SQLite conversation history using Node's built-in `node:sqlite` (`DatabaseSync`), stored at `%APPDATA%\Alf\data\conversations.db`. | `GET/DELETE /conversations*`, `POST /chat` |
| `server/personas.ts` | CRUD persistence for custom AI personas and built-in persona overrides (`%APPDATA%\Alf\data\personas.json`), synced into `prompts/index.ts`. | `GET/POST/DELETE /personas*`, `GET /modes` |
| `server/prompts/index.ts` & `*.md` | Modular system prompt assembler (`core.md`, `security.md`, `warmtv.md`, `prospection.md`, `dossiers.md`, `reporting.md`, `dev.md`). Combines base rules, security rules, mode/persona instructions, and persistent memory. | `Orchestrator`, `local-llm.ts`, `personas.ts` |
| `server/site-connectors.ts` | Multi-CMS connector catalog & connection tester (`WordPress`, `Wix`, `Sanity`, `static-markdown`) with SSRF protection (`assertSafePublicHttpUrl`) and UI secret redaction (`sanitizeSiteForUi`). | `/settings/sites*` |
| `server/clients-hub.ts` | Agency client workspaces, `clients_config.json`, `agency_billing_profile.json`, sequential A4 HTML/PDF invoice generation, and path-traversal-safe invoice resolution. | `/reporting/*` |
| `server/social-planner.ts` | Multi-network editorial calendar engine (Instagram, Facebook, LinkedIn, TikTok), CSV post import (Meta/TikTok/LinkedIn/Alf) with stats parsing, and CSV/Markdown exports synced to `<ClientFolder>/SOCIAL_PLANNER/plan.json`. | `/social-planner/*` |
| `server/prospection-config.ts` | Multi-profile outreach targeting presets (`prospection_config.json`), prospect social URLs store, and Local AI target analysis. | `/crm/prospection-*`, `/crm/prospect-links*` |
| `server/press-relations.ts` & `server/press-studio.ts` | Press Relations 360° engine: 21-category media contact database, CSV import/export, Music/Tour/Festival/Corporate campaigns, deliverables (Press Release, EPK, Bio, Pitch), deterministic `/100` PR audit, Barcelona Declaration / GEO reporting, editable Gantt retroplanning, 16-column tracking, and *Scène & Lumière* HTML/PDF & multipart email templates. | `/press/*` |
| `server/asus-demo.ts` | Self-contained Demo Mode fixtures (*Studio Nova* reporting dashboard, demo invoice, demo CRM prospects/dossiers with inline editing). | `server/index.ts` when `demoMode=true` |
| `server/types.ts` | Shared TypeScript interfaces (`AlfMode`, `McpServerConfig`, `ToolDefinition`, `Action`, `PendingAction`, `ChatRequest`, `ChatResponse`, `ServerStatus`). | `server/*` (mirrored in `src/api.ts`) |

---

## 4. Frontend & Desktop Shell Overview

### Frontend (`src/`)
- **`src/App.tsx`**: Root 3-column Studio shell, active workspace router (`chat`, `reporting`, `crm`, `press`, `colab`, `team`), theme/typography state, and global conversation state.
- **`src/api.ts`**: Single typed API gateway to `http://localhost:3001` (configurable via `VITE_API_BASE`).
- **`src/components/actions/ActionDispatcher.tsx`**: Routes each executed or pending tool card to a specialized renderer (`EmailListRenderer`, `EmailReadRenderer`, `EmailSendRenderer`, `ImapDraftRenderer`, `WordPressDraftRenderer`, `WordPressModifyRenderer`, `WordPressYoastRenderer`, `PrepareArticleRenderer`, `DashboardReportRenderer`, `GoogleWorkspaceRenderer`, or `DefaultRenderer`).
- **Voice hooks (`src/hooks/`)**:
  - `useSpeech.ts`: Sentence-by-sentence pipelined streaming against `POST /speak` (Pocket TTS) with parallel pre-fetching and automatic `0 ms` browser `SpeechSynthesis` fallback.
  - `useAudioRecorder.ts` & `useSpeechRecognition.ts`: Microphone capture and speech-to-text hooks.
- **Large Business Panels (future modular documentation candidates)**:
  - `PressRelationsPanel.tsx` (~148 KB), `ReportingPanel.tsx` (~90 KB), and `CrmPanel.tsx` (~80 KB) host full-screen agency workflows. When refactored into smaller domain modules (retroplanning, tracking, billing, CRM), each module should receive its own focused developer doc under `docs/`.

### Desktop Shell (`src-tauri/`)
- **`src-tauri/tauri.conf.json`**: Declares window geometry (`1400×900`), Vite dev/build hooks (`http://localhost:1420` → `../dist`), NSIS Windows installer bundling, and external sidecar binary `binaries/alf-backend`.
- **`src-tauri/src/lib.rs`**: Initializes `tauri-plugin-opener` and `tauri-plugin-shell`. Because Tauri v2 WebView2 blocks `window.open()` / `target="_blank"`, external links are routed through `POST /system/open-url` (strictly `http:`/`https:`).

---

## 5. Local Storage & Data Directory Layout

Alf keeps 100% of user data on local disk (strictly gitignored):

| Data | Default Path | Override Env Var |
| :--- | :--- | :--- |
| Persistent Memory (Owner) | `./MEMOIRE_ALF.md` (dev) or `%APPDATA%\Alf\MEMOIRE_ALF.md` | `ALF_MEMORY_PATH` |
| Persistent Memory (Team member) | `%APPDATA%\Alf\memories\MEMOIRE_prof_<id>.md` | — |
| Conversation History (SQLite) | `%APPDATA%\Alf\data\conversations.db` | `ALF_CONVERSATIONS_DB_PATH` |
| Team Profiles & RBAC | `%APPDATA%\Alf\data\profiles.json` | `ALF_PROFILES_PATH` |
| Custom Personas | `%APPDATA%\Alf\data\personas.json` | `ALF_PERSONAS_PATH` |
| User MCP Extensions / Sites / Mail | `%APPDATA%\Alf\data\*.json` | — |
| External Plugins | `%APPDATA%\Alf\plugins\<plugin-id>\plugin.json` | `ALF_PLUGINS_DIR` |
| Pro License (if installed) | `%APPDATA%\Alf\alf-license.json` | `ALF_LICENSE_PATH` |
| CRM Database (`mcp-prospection`) | `../mcp-servers/mcp-prospection/data/pipeline.db` | — |
| Analytics DB (`mcp-analytics`) | `../mcp-servers/mcp-analytics/data/analytics.db` | `ALF_ANALYTICS_DATA_DIR` |

---

## 6. Contributor Conventions (How to Extend Alf)

### A. How to Add a New MCP Tool
1. **Prefer a zero-fork external plugin** (see [MCP-SERVERS.md](./MCP-SERVERS.md)) unless the capability belongs in an existing Core MCP server.
2. **If adding to a Core MCP server** (`../mcp-servers/mcp-*.js`):
   - Register the tool's JSON Schema in `ListToolsRequestSchema` and implement its handler in `CallToolRequestSchema`.
   - Keep `stdout` strictly clean JSON-RPC (`dotenv.config({ ..., quiet: true })`; log diagnostics to `stderr` only).
3. **Classify its security posture in `server/security.ts`** (mandatory!):
   - Side effects (sending messages, writing files, mutating external services) → add tool name to `TOOLS_REQUIRING_VALIDATION`.
   - Reads external/untrusted data (web, email, RSS, CSV, PDF, social) → add tool name to `UNTRUSTED_CONTENT_TOOLS`.
   - Financial/admin-only operations → add to `ADMIN_SENSITIVE_TOOLS` in `server/profiles.ts`.
4. **Optional custom UI card**: Add a case in `src/components/actions/ActionDispatcher.tsx` and create a dedicated renderer under `src/components/actions/` (otherwise `DefaultRenderer.tsx` renders it automatically).
5. **Verify**: Run `npm run test:security` to confirm zero regressions.

### B. How to Add a New Built-In Cognitive Mode
1. Create a Markdown prompt module in `server/prompts/<mode>.md` containing only role-specific instructions (never duplicate `core.md` or `security.md`).
2. Register the mode in `ALF_MODES` inside `server/prompts/index.ts`, always including `"core.md"` and `"security.md"` in its `modules` array.
3. If the mode should appear as a selectable persona in the sidebar, ensure `listAllModes()` does not filter it out (note that business-module modes `prospection`, `dossiers`, and `reporting` are intentionally kept available via API while hidden from the role-focused Persona switcher).
4. Add FR/EN labels in `src/i18n.ts` if exposed directly in the UI.

### C. How to Add or Override a Persona
- **Built-in Personas vs. API Modes**: `server/prompts/index.ts` defines **6 built-in cognitive modes** (`general`, `warmtv`, `prospection`, `dossiers`, `reporting`, `dev`) callable via `POST /chat { mode }`. To keep the sidebar Persona selector focused on roles and tone, `listAllModes()` exposes **3 default built-in Personas** in the UI (*Général*, *Rédaction & Média*, *Dev & Tech*) while the 3 business modules (`prospection`, `dossiers`, `reporting`) have dedicated full-screen workspaces. Users can create **unlimited custom personas** or override any built-in persona.
- **Via UI / API (recommended for users & teams)**: Call `POST /personas` with `{ id?, label, description, systemPrompt }`. Passing an existing built-in `id` (e.g., `general`, `warmtv`, `dev`) cleanly overrides it without modifying source files; `DELETE /personas/:id` restores the built-in default.
- **How injection works**: `buildSystemInstruction()` always prepends `core.md` and `security.md` before any custom persona prompt, guaranteeing that anti-injection and HITL rules cannot be accidentally stripped by a user persona.

---

## 7. Open-Core Boundary (Transparent Separation)

Alf follows a **zero-fork Open-Core** model with a strict separation between the public platform and optional external extensions:

| Layer | License & Distribution | Scope | Technical Integration |
| :--- | :--- | :--- | :--- |
| **Alf Core** *(this repo)* | **Apache 2.0** (public, free) | Complete desktop application, Express orchestrator, Hybrid Cloud/Local AI engine, 8 Core MCP servers, Security Sandbox, HITL approvals, Client Hub, Press Relations 360°, Social Planner, SQLite CRM, Offline Team RBAC, and plugin auto-discovery. | Built and shipped directly from `TheFrenchMiller/alf-ai-assistant`. Contains **zero paywalls, zero license checks, and zero forked binaries**. |
| **Community Plugins** | **Free** (`community: true`, `requires_license: false`) | Optional open/community extensions (e.g., nonprofit toolkit, Google Colab GPU offload) and any third-party MCP plugin. | Dropped or linked (NTFS junction) into `%APPDATA%\Alf\plugins\<id>\` with a `plugin.json` manifest. |
| **Alf Pro Packs** | **Commercial** (offline Ed25519 perpetual license + 1-for-1 free Solidarity tier for nonprofits/collectives) | Optional vertical add-on packs (Factur-X EN 16931 XML/PDF-A3, deterministic SEO/Flesch/RSS editorial suite, B2B `data.gouv.fr` + Obsidian sync, prompt evaluation bench). | Maintained in a separate private repository; integrates exclusively through the public `plugin.json` contract (`server/plugins-loader.ts` + `registerPluginSecurityRules()`). |

> Because Alf Core enforces the exact same `plugin.json` manifest and security hook mechanism for both Community and Pro plugins, any external developer has first-class access to the same extension points used by Alf Pro.
