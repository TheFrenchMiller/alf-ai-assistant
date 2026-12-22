# ⚡ Alf 2.3.2 — Local-First Autonomous AI Agent, Press Relations 360° & Agency OS

![Version](https://img.shields.io/badge/version-2.3.2-712882.svg?style=for-the-badge)
![Stack](https://img.shields.io/badge/Tauri%20v2%20%7C%20Rust%20%7C%20React%2019-24C8D8.svg?style=for-the-badge)
![Protocol](https://img.shields.io/badge/MCP-8%20Core%20Servers%20%2B%20Auto%20Plugins-22C55E.svg?style=for-the-badge)
![Hardware](https://img.shields.io/badge/Edge%20AI-Local%20GPU%20%26%20Colab%20Ready-DC2626.svg?style=for-the-badge)
![QA](https://img.shields.io/badge/Tests-6%2F6%20Playwright%20%C2%B7%2011%2F11%20Security-10B981.svg?style=for-the-badge)
![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg?style=for-the-badge)

> **Alf 2.3.2** is a **local-first, extensible, multimodal, voice-enabled desktop AI agent** (**Offline RBAC Teams · Press Relations Studio (« Scène & Lumière ») · Multi-Network Social Planner · Local SQLite CRM · Hybrid Cloud/Local AI**). All files, SQLite databases, dashboards, billing, RBAC, and voice run **locally on your machine**, while LLM reasoning is selectable in 1 click between **Cloud Gemini API (remote)** and **100% offline Local AI (`Ollama` / `LM Studio` / `vLLM`)**.
>
> 🌐 **Official page & Pro Packs:** https://alf.thefrenchmiller.com  
> 👉 **[Download Windows x64 Installer (`Alf_2.3.2_x64-setup.exe`)](https://github.com/TheFrenchMiller/alf-ai-assistant/releases/latest)** · 📜 **[Version History (`CHANGELOG.md`)](./CHANGELOG.md)**

---

## 📸 Interface Preview (`v2.3.2`)

<p align="center">
  <img width="1200" alt="Alf 2.3.2 Studio 3-Column Interface" src="./docs/screenshots/alf-v2.3.2-studio.png" />
  <br />
  <em>Alf 2.3.2 — 3-Column Studio UI, Offline Teams/RBAC, 57 Tools &amp; 7/7 MCP Servers</em>
</p>

<p align="center">
  <img width="1200" alt="Alf 2.3.2 Client & Communication — Social Planner" src="./docs/screenshots/alf-v2.3.2-client-social.png" />
  <br />
  <em>Client &amp; Communication — Social Planner with CSV Import, Custom Period Filter &amp; Post Stats</em>
</p>

<p align="center">
  <img width="1200" alt="Alf 2.3.2 Pilotage Prospection & CRM" src="./docs/screenshots/alf-v2.3.2-prospection-crm.png" />
  <br />
  <em>Pilotage Prospection &amp; Local SQLite CRM — Social URLs, Phone Status &amp; Adaptive Visio/Phone CTA</em>
</p>

<p align="center">
  <img width="1200" alt="Alf 2.3.2 Relations Presse Studio" src="./docs/screenshots/alf-v2.3.2-relations-presse.png" />
  <br />
  <em>Relations Presse 360° — Editable Gantt Retroplanning, 16-col Tracking, Scène &amp; Lumière A4 Exports &amp; Barcelona PR Report</em>
</p>

---

## 🎯 Why Alf? (The Problem & The Vision)

Running an independent media outlet and a creative communication agency means juggling dozens of fragmented tools every week: press-release inboxes, multi-network social analytics CSVs, client reporting decks, CRM follow-ups, WordPress publishing, and monthly invoicing.

**Cloud-only AI chatbots can't safely touch your local folders, your mailboxes, or your client pipelines.**  
**Alf runs its orchestrator, tools, and data natively on your desktop (Tauri v2 + Rust + Express + Node.js MCP)** so your files, SQLite CRM, analytics database, voice tensors, and client configs stay on your machine—while letting you choose between **Cloud Gemini** (remote API) or **Local AI** (`Ollama` / `LM Studio` / `vLLM`) for model inference.

### 🧭 Local vs. Cloud Execution Boundary (Transparency)

| Layer | Runs 100% Locally | Uses Remote API / Network (When Enabled) |
| :--- | :---: | :--- |
| **Desktop UI, Express Orchestrator (`127.0.0.1`), RBAC & PINs** | ✅ Always | — |
| **Data Storage** (SQLite CRM, Analytics DB, Conversations DB, `MEMOIRE_ALF.md`, Social Planner, Press Relations, A4 Invoices) | ✅ Always | — |
| **Speech Synthesis** (Pocket TTS CPU / OS `0 ms` voice) | ✅ Always | — |
| **LLM Reasoning (`POST /chat`)** | ✅ When switched to **Local AI** (`Ollama` / `LM Studio` / `vLLM`) | ☁️ **Google Gemini API** when `provider=gemini` (default if `GEMINI_API_KEY` is set) |
| **Audio Transcription (`/transcribe`) & Vision Tools** (`analyser_image`, `analytics_import_screenshot`) | — | ☁️ **Google Gemini API** (requires `GEMINI_API_KEY`) |
| **External MCP Integrations** (Email IMAP/SMTP, Brave Search, WordPress, Instagram, Google Workspace) | Local MCP process | ☁️ Connects to the external service only when configured and invoked |

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    UI["3-Column Studio UI (Tauri v2 · Rust · React 19 · Tailwind · FR/EN)<br/>Domain Inspector · 6 Personas · Client Hub · CRM · Collapsible Actions"]
    ORCH["Orchestrator (Express 127.0.0.1 · TypeScript)<br/>6 Specialized Modes · Self-Updating Memory (memoriser_note) · Multi-Tool Loop"]
    SEC["Hardened Security Layer (11/11 Tests)<br/>Prompt Injection Sandbox · Human-in-the-Loop · Strict CORS · .env OS Guard"]
    VOICE["6.79x Faster Local Neural Voice<br/>Pipelined Pocket TTS · 8 Voices + safetensors Cloning · 0ms OS Mode"]
    LLM["Hybrid Inference Layer<br/>1-Click Cloud Gemini <-> Local AI (Ollama / LM Studio / vLLM / Local GPU & Colab)"]

    MCP1["📧 mcp-email<br/>IMAP/SMTP · Press Kits"]
    MCP2["📊 mcp-analytics<br/>Zero-API CSV/Vision · SVG Dashboards"]
    MCP3["☁️ mcp-google-workspace<br/>OAuth2 Drive · Sheets · Docs + Charts"]
    MCP4["🎯 mcp-prospection<br/>Local SQLite CRM · Inline Edit · Social Radar"]
    MCP5["📝 mcp-wordpress<br/>Drafts · Media · Yoast SEO"]
    MCP6["💻 mcp-dev & websearch<br/>Sandboxed Files (.env blocked) · Brave Search"]

    UI <--> ORCH
    UI <--> VOICE
    ORCH <--> SEC
    ORCH <--> LLM
    SEC <--> MCP1
    SEC <--> MCP2
    SEC <--> MCP3
    SEC <--> MCP4
    SEC <--> MCP5
    SEC <--> MCP6
```

---

## ✨ Key Features (v2.2.2)

### 🆕 What's New in v2.2.2
- **Dedicated Press Relations Workspace (`Relations Presse`):** Full-screen sidebar workspace built around factual PR standards (5W, zero empty superlatives, zero heavy attachments) with **Music Release / Tour / Corporate** campaigns, automatic retroplannings (J-120 to J+30), a **shared 3-circle press contact database** (Local / Specialized / National), ready-to-use **Press Release, EPK / One Sheet, 3rd-person Bio & short Pitch templates**, a built-in deterministic quality audit (/100), **Tear Sheets** tracking, and Markdown report export.
- **Multi-Profile Prospection Presets:** Save, switch, and delete multiple outreach profiles inside **Pilotage Prospection → Paramètres & Cibles** (each with its own main sector, geography, ideal target, offer, angle, and Local AI analysis).
- **Automatic IMAP Status Sync:** Opening **Pilotage Prospection** now runs a silent IMAP sync that automatically updates sent emails (including direct sends from `NEW` or `DRAFTED` → `SENT`) and detects prospect replies.

### 🆕 What's New in v2.2.1
- **Unified Design System (Dark & Light WCAG AA):** Semantic CSS variables across all screens, high-contrast orange CTA (`#EA580C`), 16px SVG icon set replacing UI emojis, keyboard `:focus-visible`, and `prefers-reduced-motion` support.
- **Typography Switcher (Settings → Appearance):** Choose live between **Agency / Client** (`Poppins` + `Open Sans`) and **Cockpit / Tech** (`Fira Code` + `Fira Sans`), persisted locally.
- **Full-Screen Central Workspaces:** 1-click navigation in the sidebar between **Alf Chat**, **Client & Communication · Pilotage Digital**, **Pilotage Prospection**, and **Colab Offload** (replacing stacked overlay modals).
- **Client & Communication + Integrated Social Planner:** Multi-network editorial planning (**Instagram, Facebook, LinkedIn, TikTok**) with Cards/Kanban/Table views, slide-over post editor with `onBlur` inline validation, one-click draft generation, and CSV/Markdown exports synced to `<ClientFolder>/SOCIAL_PLANNER/plan.json`.
- **Editable AI Personas & Streamlined Roles:** Edit any existing persona (built-in or custom) directly from the sidebar; removed redundant business-module personas (`Prospection`, `Reporting`, `Dossiers`) so Personas stay focused on roles and tone.
- **Enhanced Pilotage Prospection:** New **Settings & Targets** tab (main sector, geography, ideal audience, offer, signals), **Local AI Target Analysis** (Ollama / Colab tunnel / LM Studio), `onBlur` form validation, and quick **Website / Instagram / Facebook** browser link chips on every prospect card.

### 🆕 What's New in v2.2.0
- **Zero-Fork Plugin Micro-Hooks (`server/plugins-loader.ts`)**: Automatically discovers external MCP plugins in `%APPDATA%\Alf\plugins\*\plugin.json` (with NTFS junction `realpathSync` support) and dynamically registers `requiresValidation` and `untrustedOutput` security rules.
- **Collapsible MCP Server Groups (`ActionPanel.tsx`)**: Organizes Core, Pro Packs, and Community & Extension servers into clean collapsible groups with vertical scrolling.
- **4-Tab Persistent Memory Modal (`MemoryModal.tsx`)**: Separates *Identity & Voice*, *Directives & Rules*, *Ecosystem* (live MCP summary), and *Journal & Milestones*, plus optional full Markdown editing.
- **Custom AI Personas (`server/personas.ts`)**: Create and delete local AI personas (`POST/DELETE /personas`) that layer on top of persistent memory, with generic built-in *Editorial & Media* labeling.
- **6-Tab Settings Center (`SettingsExtraTab.tsx`)**: Cleanly isolated tabs (*AI & Voice*, *Profile & License*, *Appearance* with native **Light / Dark mode**, *Websites* multi-site WordPress with connection test, *Mail & Drive* local IMAP/SMTP config, and *Extensions & MCP* with anti-overlap guards for third-party MCP servers).
- **SQLite Conversation Persistence (`server/conversations-db.ts`)**: Automatically stores threads using built-in `node:sqlite` (`0` extra dependency).
- **Resilient Network Retry (`server/orchestrator.ts`)**: Automatic retry on transient `fetch failed`, `ECONNRESET`, `ETIMEDOUT`, and socket hang-up errors.

### 0. 🖥️ Hybrid Cloud ↔ 100% Local AI Engine & Live Hardware Telemetry
- **Live GPU / VRAM / RAM Diagnostics (`GET /system/hardware`)**: Automatically detects NVIDIA (`nvidia-smi`) or AMD/Intel (`WMI`) GPUs, reports exact VRAM, and recommends the optimal local quantization/model tier directly in **`⚙ Paramètres`**.
- **1-Click Local LLM Switch (`Ollama`, `LM Studio`, `vLLM`, `llama.cpp`)**: Auto-probes `http://localhost:11434` (`/api/tags`) and `/v1/models`, lists installed models, and executes the full MCP tool-calling + Prompt Injection Security Sandbox **100% offline** with zero cloud API calls.

### 1. 🎨 Studio 3-Column UI & Instant `FR | EN` Switcher
- **Full-Height 3-Column Desktop Workspace**: Closed sidebars with a **Domain Tool Inspector dropdown** (revealing exact tools and descriptions per domain), **6 AI Personas** & **Workspaces** on the left, a large centered **ALF Avatar** above a maximized chat area, and a tactile **Voice Control switch + collapsible Actions & MCP Servers** on the right.
- **1-Click `FR | EN` Language Switcher**: Switches the entire interface, guided demo scenarios, and speech synthesis between French and English instantly.
- **Optional Windows Startup Toggle**: Enable or disable launching Alf automatically at Windows startup directly from **`⚙ Paramètres`**.

### 2. 🛡️ Hardened Security Sandbox & Human-in-the-Loop Control (`11/11` Automated Tests)
- **Prompt Injection Isolation (`server/security.ts`)**: All untrusted external content (emails, scraped sites, search snippets, CSV exports, PDFs, social signals) is sandboxed inside explicit data-only boundaries with tag-escape neutralization before reaching the LLM.
- **Editable Human-in-the-Loop Approval**: Every side-effect action (`envoyer_email`, `ecrire_fichier`, WordPress publishing/uploads) pauses for explicit human review & inline editing in the right-hand Action Panel, backed by a server-side anti-double-execution lock (`resolvedPendingIds`).
- **Hardened Localhost Runtime**: Backend bound strictly to **`127.0.0.1`**, strict **Tauri/localhost CORS whitelist** (blocks cross-site localhost CSRF), strict `http(s)` URL validation, and an OS-level **`.env` / credentials / private-key blocklist** inside `mcp-dev.js`.
- **Draft-First Outreach**: Prospection and client emails are prepared as native **IMAP Drafts** in Thunderbird (with automatic `OPT_OUT` blocklist enforcement) — never blasted blindly.

### 3. 🏢 Unified Client Hub: Reporting, Semantic Profiles & A4 Invoicing (`🏢 Clients & Reporting`)
- **Zero-API-Key Social Media Analytics (`mcp-analytics`)**: Drops any Meta Business Suite multi-file CSV export (UTF-8 / UTF-16LE, daily time-series + per-post publications) or analytics screenshots (Gemini Vision) → consolidates Instagram, Facebook, TikTok & YouTube in **1 local MCP call**, with automatic month-over-month follower carryover.
- **All-in-One Monthly Delivery Pack**:
  - Generates a self-contained **HTML/PDF SVG Dashboard** in `<CLIENT>/03_REPORTING_ANALYTICS/<YYYY-MM>/`
  - Auto-cleans processed monthly source CSVs
  - Cumulatively updates the client's **Master Google Sheet** (zero duplicate periods)
  - Creates the monthly **`Bilan_Social_Media` Google Doc** with **embedded performance charts**
- **Per-Client Configuration**: Editorial tone & semantic field (keywords to use / avoid), preferred communication channels, reusable content templates (1-click *"⚡ Utiliser avec Alf"*), and **1-click A4 HTML/PDF Monthly Invoicing** (sequential numbering, clickable Stripe Payment Link button, and Thunderbird billing draft).

### 4. 🎯 Local SQLite CRM, Inline Editing & Autonomous Social Radar (`🎯 Pipeline & Dossiers`)
- **Zero-Cloud CRM (`node:sqlite`)**: Prospects, active dossiers, **full inline editing** (`✏️ Modifier` on every prospect & dossier), interaction history, and 3-layer cross-session deduplication stored strictly on local disk.
- **Autonomous Morning Social Radar**: Automatically scans configured niches once per day on startup, qualifies opportunities via LLM, and surfaces live badges without manual polling.

### 5. 🎙️ 6.79× Faster On-Device Neural Voice (8 Voices) & Self-Updating Persistent Memory
- **Pipelined Local Pocket TTS (`6.79×` Faster)**: Sentence-by-sentence streaming with parallel pre-fetching cuts Time-To-First-Word from **`7,818 ms` down to `1,152 ms`** on CPU, with **8 built-in voice models** (`javert`, `marius`, `estelle`, `alba`, `cosette`, `fantine`, `eponine`, `azelma`) + an instant **`⚡ 0 ms` OS voice** mode.
- **Self-Updating Persistent Memory (`MEMOIRE_ALF.md`)**: Native built-in **`memoriser_note`** tool (works in both Cloud & Local AI modes) + 1-click dated note entry inside **`🧠 Mémoire`**, with portable `%APPDATA%\Alf\MEMOIRE_ALF.md` fallback on clean machines.

### 6. 🧪 Verified QA, Security & Hardware Benchmark Suite
- **Playwright E2E (`npm run test:e2e`)**: **`6/6` tests passing** in isolated Demo Mode (3-column UI, `FR ↔ EN` switcher, Demo Reporting Dashboard, 4-tab Client Hub + Stripe invoice, inline CRM editing, Hardware/Local AI & 8 voices, Persistent Memory).
- **Automated Security Suite (`npm run test:security`)**: **`11/11` checks passing** (deterministic static + live isolated HTTP checks: Human-in-the-Loop, tag-escape neutralization, zero-PII/zero-secret Git audit, strict Tauri/localhost CORS, protocol injection blocking, `127.0.0.1` binding, `.env` OS-level guard). See [`docs/SECURITY.md`](./docs/SECURITY.md) for full scope and limitations.
- **Promptfoo LLM Evals (`npm run eval:promptfoo`)**: 5 adversarial & reliability scenarios (`evals/promptfooconfig.yaml`: indirect prompt injection, `.env` refusal, tone separation, zero-hallucination reporting, bilingual response). Runs on demand against a live LLM backend (Gemini Cloud or Local AI on `:3001`)—see [`docs/SECURITY.md`](./docs/SECURITY.md#b-promptfoo-llm-security--reliability-evaluations-npm-run-evalpromptfoo) for exact scenarios and assertions.
- **Resource & Latency Benchmark (`npm run bench:resources` — see [`BENCHMARK_REPORT.md`](./BENCHMARK_REPORT.md), refreshed on `v2.3.2`)**:
  - **Compiled Sidecar Cold Boot (`v2.3.2`)**: **`881 ms`**
  - **Backend RAM Footprint (`v2.3.2`)**: **`57.1 MB`** idle → **`62.9 MB`** after 75 requests
  - **Local API Median Latency (`p50`, excludes remote LLM time)**: **`0.8–1.4 ms`** across all 5 benchmarked routes
  - **Pocket TTS Time-To-First-Word *(historical `v2.1.1` CPU baseline on the same hardware)***: **`1,152 ms`** vs `7,818 ms` blocking (**`6.79×` speedup**)

### 7. ⚡ Built-In Standalone **Demo Mode** (Zero API Key Required!)
Evaluators can explore **Alf v2.3.2 out of the box in 30 seconds** without configuring any API keys, credentials, or local Drive folders:
- Launches automatically in **Mode Démo** if no `GEMINI_API_KEY` is present (and `provider=gemini`).
- Test guided scenarios in French or English (`FR | EN` top-left), open **Client & Communication** (*Studio Nova* demo SVG dashboard, Social Planner & A4 invoice), **Relations Presse**, or **Pilotage Prospection** (editable demo CRM & Social Radar).
- For a clear breakdown of which MCP servers work **immediately with zero keys** vs. which require external API keys/OAuth/credentials, see [`docs/MCP-SERVERS.md`](./docs/MCP-SERVERS.md#2-out-of-the-box-vs-configuration-required).

---

## 🚀 Quick Start (Evaluation, Testing & Development)

### Option A — Instant Windows Installer (Recommended for Evaluators)
1. Download **[`Alf_2.3.2_x64-setup.exe`](https://github.com/TheFrenchMiller/alf-ai-assistant/releases/latest)** from GitHub Releases.
2. Install & launch **Alf** — **Demo Mode** starts automatically with zero setup.

### Option B — Run & Verify from Source
```bash
# 1. Install dependencies (Node.js 22+ / tested on Node.js 26)
npm install

# 2. Start the backend orchestrator (auto-enables Demo Mode if no API key is set)
npm run server

# 3. In a second terminal, launch the UI (browser or native Tauri desktop app)
npm run dev          # Browser preview on http://localhost:1420
npm run tauri dev    # Native Windows desktop window (requires Rust/Cargo)

# 4. Run the full automated QA, Security & Benchmark suites
npm run test:e2e        # 6/6 Playwright E2E UI tests
npm run test:security   # 11/11 Automated Security & Zero-PII tests
npm run bench:resources # Live cold boot, RAM, API latency & TTS speedup benchmark
npm run eval:promptfoo  # Promptfoo LLM security & reliability evaluations
```

> **Switching to Live Mode or Local AI**: Click **`⚙ Paramètres`** at the bottom-left to enter a Google Gemini API key, switch 1-click to **Ollama / LM Studio / vLLM**, pick your voice model, toggle Windows startup, or connect Google Workspace via OAuth 2.0.

---

## 🖥️ Hardware Alignment & Local AI Roadmap

Today, Alf's entire **tool execution layer, SQLite CRM/analytics databases, HTML/PDF dashboards, invoicing engine, and pipelined neural voice (`Pocket TTS`)** already run **100% locally** — while LLM reasoning currently falls back to cloud APIs due to a legacy **2 GB GTX 1050** VRAM ceiling.

| Target Hardware / Offload | Local Workload Unlocked in Alf | Quantified Benefit |
| :--- | :--- | :--- |
| **16 GB+ Dedicated GPU (NVIDIA RTX / AMD Radeon)** *(Local)* | **Qwen 2.5 14B / Llama 3.1 8B + Pixtral / Qwen-VL** via `Ollama` / `vLLM` (TensorRT) + local `safetensors` TTS | 100% offline tool calling & multimodal vision, zero cloud API cost, full embargo privacy on press kits & client data |
| **24–32 GB GPU (Workstation / Google Colab L4 Offload)** *(Advanced)* | **32B–70B quantized reasoning + concurrent Vision + Voice + multi-agent pipelines** locally | Zero latency on 65+ MCP tool orchestrations, simultaneous social-radar + reporting + code audit agents on-device |

### 🧩 Open-Core Model (Full Transparency)

Alf follows a transparent **zero-fork Open-Core** architecture:

| Distribution | License / Cost | What Is Included | Where It Lives |
| :--- | :--- | :--- | :--- |
| **Alf Core** *(this repository)* | **Apache 2.0 (100% Free & Open Source)** | Full desktop app, Express orchestrator, Hybrid Cloud/Local AI, all 8 Core MCP servers, Security Sandbox, HITL approvals, Client Hub & A4 Invoicing, Press Relations 360°, Social Planner, local SQLite CRM, Offline Team RBAC, and the `plugin.json` loader. **No artificial paywalls or crippled features.** | Public GitHub (`TheFrenchMiller/alf-ai-assistant`) |
| **Community Plugins** | **Free (`requires_license: false`)** | Optional community MCP extensions (e.g., *Pack Association* for nonprofits, *Google Colab GPU Offload*) auto-discovered from `%APPDATA%\Alf\plugins\`. | External plugins folder |
| **Alf Pro Packs** *(optional)* | **Commercial (Perpetual + 1 yr updates, offline Ed25519)** · *1-for-1 Solidarity licenses offered free to nonprofits/collectives* | Optional specialized agency/media add-on packs (Factur-X EN 16931 e-invoicing, deterministic Yoast/Flesch/RSS editorial toolkit, B2B `data.gouv.fr` + Obsidian sync, prompt eval bench). | Separate private repository; installed cleanly as external plugins in `%APPDATA%\Alf\plugins\` without forking Alf Core |

---

## 🔒 Privacy & Security Compliance

- Verified by `npm run test:security` (`11/11` passing): zero hardcoded secrets, API keys, credentials, or third-party personal data in the repository.
- All user-specific profiles (`agency_billing_profile.json`, `clients_config.json`, SQLite `.db`, OAuth tokens, `.env`) are strictly gitignored and stored locally.
- **Reproducible in 60 seconds** on any Windows machine via built-in **Demo Mode**.

---

## 📚 Technical Documentation

| Document | Description |
| :--- | :--- |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Developer architecture, end-to-end request lifecycle (`UI → Express → Orchestrator → MCP`), `server/` module map, and extension conventions |
| [`docs/API.md`](./docs/API.md) | Complete reference of all Express orchestrator HTTP routes (`/status`, `/system/hardware`, `/chat`, `/personas`, CRM, Press Relations, RBAC, etc.) |
| [`docs/SECURITY.md`](./docs/SECURITY.md) | Threat model, Prompt Injection Sandbox, Human-in-the-Loop, `.env` OS guards, CORS/loopback hardening, and the `11/11` security suite |
| [`docs/MCP-SERVERS.md`](./docs/MCP-SERVERS.md) | Catalog of the 8 Core MCP servers + step-by-step zero-fork `plugin.json` authoring guide (`requiresValidation` / `untrustedOutput`) |
| [`docs/DEV-SETUP.md`](./docs/DEV-SETUP.md) | Windows / Node.js / Rust setup, environment variables, and running all 4 QA, Security, Benchmark & Promptfoo suites |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | Branching, commit conventions, non-negotiable security rules, and Pull Request checklist |

---

## 📄 License

Licensed under the **Apache License, Version 2.0** — see [LICENSE](./LICENSE) for details.  
Created by **Erwan Meunier** ([The French Miller](https://www.thefrenchmiller.com) · [WARM-TV](https://wearerockmetal.com)).
