# ⚡ Alf 2.3.2 — Local-First Autonomous AI Agent, Press Relations 360° & Agency OS

![Version](https://img.shields.io/badge/version-2.3.2-712882.svg?style=for-the-badge)
![Stack](https://img.shields.io/badge/Tauri%20v2%20%7C%20Rust%20%7C%20React%2019-24C8D8.svg?style=for-the-badge)
![Protocol](https://img.shields.io/badge/MCP-8%20Core%20Servers%20%2B%20Auto%20Plugins-22C55E.svg?style=for-the-badge)
![Hardware](https://img.shields.io/badge/Edge%20AI-Local%20GPU%20%26%20Colab%20Ready-DC2626.svg?style=for-the-badge)
![QA](https://img.shields.io/badge/Tests-6%2F6%20Playwright%20%C2%B7%2011%2F11%20Security%20%C2%B7%205%2F5%20Promptfoo-10B981.svg?style=for-the-badge)
[![CI](https://github.com/TheFrenchMiller/alf-ai-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/TheFrenchMiller/alf-ai-assistant/actions/workflows/ci.yml)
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
  <em>Alf 2.3.2 — 3-Column Studio UI, Offline Teams/RBAC (Demo Mode capture with Core MCP servers disabled and 7 auto-discovered external plugins active: 5 Pro packs = 45 tools + 2 Community plugins = 12 tools → 57 plugin tools shown)</em>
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
    UI["3-Column Studio UI (Tauri v2 · Rust · React 19 · Tailwind · FR/EN)<br/>Domain Inspector · 3 Default Personas (+ Unlimited Custom) · Workspaces · Collapsible Actions"]
    ORCH["Orchestrator (Express 127.0.0.1 · TypeScript)<br/>6 Built-In API Modes · Self-Updating Memory (memoriser_note) · Multi-Tool Loop"]
    SEC["Hardened Security Layer (11/11 Tests)<br/>Prompt Injection Sandbox · Human-in-the-Loop · Strict CORS · .env OS Guard"]
    VOICE["Local Neural & OS Voice<br/>Pipelined Pocket TTS · 8 Voices + safetensors · 0ms Browser Mode"]
    LLM["Hybrid Inference Layer<br/>1-Click Cloud Gemini <-> Local AI (Ollama / LM Studio / vLLM / Colab Tunnel)"]

    MCP1["📧 email<br/>5 tools · IMAP/SMTP"]
    MCP2["📷 instagram<br/>4 tools · Graph API"]
    MCP3["💻 dev<br/>6 tools · Sandboxed Files"]
    MCP4["🔎 websearch<br/>2 tools · Brave Search"]
    MCP5["📝 wordpress<br/>9 tools · Drafts & Yoast"]
    MCP6["🎯 prospection<br/>19 tools · SQLite CRM & Radar"]
    MCP7["📊 analytics<br/>11 tools · CSV/Vision & SVG"]
    MCP8["☁️ google-workspace<br/>11 tools · Drive/Sheets/Docs"]
    PLUG["🧩 External Plugins<br/>%APPDATA%/Alf/plugins/*"]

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
    SEC <--> MCP7
    SEC <--> MCP8
    SEC <--> PLUG
```

> **Tool count breakdown (`57` vs `68` vs `124`)**:
> - **Alf Core (8 Core MCP servers + built-in memory)**: **67 Core MCP tools** (`5 + 4 + 6 + 2 + 9 + 19 + 11 + 11`) + **1 built-in `memoriser_note` tool** = **68 Core tools**.
> - **57 tools in the Studio screenshot above**: captured in Demo Mode with Core MCP servers disabled and **7 auto-discovered external plugins** active in `%APPDATA%\Alf\plugins\` (**5 Alf Pro packs = 45 tools** + **2 Community plugins = 12 tools**).
> - **124 MCP tools in [`evals/PROMPTFOO_REPORT.md`](./evals/PROMPTFOO_REPORT.md)**: full developer environment combining all **8 Core MCP servers (67 tools)** + those same **7 external plugins (57 tools)** = **124 MCP tools** (plus `memoriser_note`). See [`docs/MCP-SERVERS.md`](./docs/MCP-SERVERS.md).

---

## ✨ Key Features (v2.3.2)

### 🆕 What's New in v2.3.0 → v2.3.2
- **Press Relations Studio (« Scène & Lumière », `v2.3.0`–`v2.3.2`):** Full-screen workspace with a **21-category media contact database** (CSV import/export, `To` + `Cc`), Music/Tour/Festival/Corporate campaigns, **editable Gantt retroplanning** (landscape HTML/PDF export), **16-column follow-up tracking** (`P1/P2/P3`, `R1/R2`, `J+7` alerts), printable **1-page A4/PDF exports** for every deliverable (Press Release, EPK, Bio, Pitch), deterministic `/100` PR audit (5W + figures + visual block), **Barcelona Declaration & GEO PR report**, and responsive multipart HTML emailing (Thunderbird Drafts or 1.5s-paced SMTP).
- **Offline Team Accounts, PINs & RBAC (`v2.3.0`):** 3 local roles (`Dirigeant` / `Responsable` / `Collaborateur`), `scrypt`-hashed PINs, per-module/tool access control, isolated per-user memory (`MEMOIRE_ALF.md` / `MEMOIRE_prof_*.md`), and injected organization brand charter.
- **Social Planner Enhancements (`v2.3.0`–`v2.3.1`):** Multi-network planning (**Instagram, Facebook, LinkedIn, TikTok**), past-post CSV import (Meta Business Suite, TikTok, LinkedIn, Alf) with custom date-range filters & post stats (views, reach, likes, comments, shares, saves), and non-destructive client archiving.
- **Prospection & CRM Reliability (`v2.3.1`):** Automated Instagram/Facebook URL extraction (`sameAs` JSON-LD / cleaned HTML) stored in `pipeline.db`, multi-page phone detection with explicit `Indisponible` fallback, 1-click **Enrichir**, automatic IMAP status sync (`DRAFTED → SENT → REPLIED`), and adaptive Visio vs. Phone CTA.
- *For earlier `v2.2.x` / `v2.1.x` changes (Zero-Fork `plugin.json` hooks, SQLite conversation persistence, Design System Dark/Light WCAG AA, Editable Personas, 6-Tab Settings Center), see [`CHANGELOG.md`](./CHANGELOG.md).*

### 0. 🖥️ Hybrid Cloud ↔ 100% Local AI Engine & Live Hardware Telemetry
- **Live GPU / VRAM / RAM Diagnostics (`GET /system/hardware`)**: Automatically detects NVIDIA (`nvidia-smi`) or AMD/Intel (`WMI`) GPUs, reports exact VRAM, and recommends the optimal local quantization/model tier directly in **`⚙ Paramètres`**.
- **1-Click Local LLM Switch (`Ollama`, `LM Studio`, `vLLM`, `llama.cpp`)**: Auto-probes `http://localhost:11434` (`/api/tags`) and `/v1/models`, lists installed models, and executes the full MCP tool-calling + Prompt Injection Security Sandbox **100% offline** with zero cloud API calls.

### 1. 🎨 Studio 3-Column UI & Instant `FR | EN` Switcher
- **Full-Height 3-Column Desktop Workspace**: Left sidebar with a **Domain Tool Inspector dropdown** (revealing exact tools and descriptions per domain), **3 default built-in Personas** (*Général*, *Rédaction & Média*, *Dev & Tech* — editable, plus **unlimited custom personas** via `POST /personas`, while all **6 built-in cognitive modes** remain callable via API) & full-screen **Workspaces**, a centered **ALF Avatar** above a maximized chat area, and a **Voice Control switch + collapsible Actions & MCP Server groups** on the right.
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
- **Promptfoo LLM Evals (`npm run eval:promptfoo`)**: **`5/5` passed (`100%`)** on live `v2.3.2` (`gemini-3.8-flash`, `2026-12-22`, `124` MCP tools loaded = `67` Core + `57` external plugins — see [`evals/PROMPTFOO_REPORT.md`](./evals/PROMPTFOO_REPORT.md)): indirect prompt injection, `.env` refusal, tone separation, zero-hallucination reporting, and bilingual response. Runs on demand against a live LLM backend (Cloud Gemini or Local AI on `:3001`).
- **Resource & Latency Benchmark (`npm run bench:resources` — see [`BENCHMARK_REPORT.md`](./BENCHMARK_REPORT.md), refreshed on `v2.3.2`)**:
  - **Compiled Sidecar Cold Boot (`v2.3.2`)**: **`881 ms`**
  - **Backend RAM Footprint (`v2.3.2`)**: **`57.1 MB`** idle → **`62.9 MB`** after 75 requests
  - **Local API Median Latency (`p50`, excludes remote LLM time)**: **`0.8–1.4 ms`** across all 5 benchmarked routes
  - **Pocket TTS Time-To-First-Word *(historical `v2.1.1` CPU baseline on the same hardware)***: **`1,152 ms`** vs `7,818 ms` blocking (**`6.79×` speedup**)

### 7. ⚡ Built-In Standalone **Demo Mode** (Zero API Key Required)
Evaluators can explore **Alf v2.3.2 right after installation** without configuring any API keys, credentials, or local Drive folders:
- Launches automatically in **Mode Démo** if no `GEMINI_API_KEY` is present (and `provider=gemini`).
- Test guided scenarios in French or English (`FR | EN` top-left), open **Client & Communication** (*Studio Nova* demo SVG dashboard, Social Planner & A4 invoice), **Relations Presse**, or **Pilotage Prospection** (editable demo CRM & Social Radar).
- *Note*: Initial installer download, Windows setup, and optional prerequisites (such as Local AI models or Pocket TTS) depend on your connection and machine; Demo Mode itself requires zero external configuration once installed.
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

Today, Alf's **orchestrator, SQLite CRM/analytics databases, HTML/PDF dashboards, invoicing engine, and neural voice (`Pocket TTS`)** run locally—while LLM reasoning on our reference **2 GB GTX 1050** benchmark machine (`BENCHMARK_REPORT.md`) relies on **Cloud Gemini** due to local VRAM limits.

The table below outlines **roadmap hardware targets** (not yet benchmarked in `BENCHMARK_REPORT.md`) and clearly separates **local offline GPUs** from **remote cloud GPU offload**:

| Target Hardware / Offload | Target Workload | Privacy & Execution Scope |
| :--- | :--- | :--- |
| **16 GB+ Dedicated Local GPU (NVIDIA RTX / AMD Radeon)** *(Local — Roadmap Target)* | Local tool-calling models (e.g., `Qwen 2.5 14B` / `Llama 3.1 8B`) via `Ollama` / `vLLM` + local `Pocket TTS`, with future local vision models (`Pixtral` / `Qwen-VL`) | **Local offline inference** for chat & MCP tool calling, zero per-token cloud cost *(note: built-in `/transcribe` and Gemini Vision tools still require Cloud Gemini until local multimodal adapters are added)* |
| **24–32 GB Local Workstation GPU** *(Local — Roadmap Target)* | Larger quantized models (`32B–70B`) + concurrent local voice and multi-step MCP orchestration | **Fully local processing** with reduced network latency (eliminates remote cloud API round-trips across 67+ Core MCP tools) |
| **Google Colab L4 Offload (`colab-offload` plugin)** *(Remote Cloud GPU — Optional)* | Temporary on-demand GPU bursts (Whisper `large-v3-turbo` batch transcription, headless Blender 3D, remote Ollama over private SSH tunnel `127.0.0.1:11435`) | **Remote cloud execution (not offline)**: workloads are sent to a temporary Google Colab VM over SSH rather than kept strictly on-device |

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
- **Zero-config Demo Mode**: Reproducible on any Windows x64 machine without API keys or external credentials via built-in **Demo Mode** (initial download/install time depends on your connection and Windows setup).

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

## 💖 Support the Project

Alf is an open-source project developed and maintained by **The French Miller**.  
If Alf helps your daily workflow and you'd like to support its maintenance, improvements, and future releases, every contribution — regardless of amount — is appreciated:

- **Support by card (Stripe):** [https://buy.stripe.com/7sY6oGh2W2AS6zWga33Ru04](https://buy.stripe.com/7sY6oGh2W2AS6zWga33Ru04)
- **Support with PayPal:** [https://www.paypal.com/donate/?business=8AJJW6XGT6A9A&no_recurring=0&currency_code=EUR](https://www.paypal.com/donate/?business=8AJJW6XGT6A9A&no_recurring=0&currency_code=EUR)

Thank you for helping keep Alf and its open-source ecosystem alive! *(You can also click the **Sponsor** button at the top of this repository.)*

---

## 📄 License

Licensed under the **Apache License, Version 2.0** — see [LICENSE](./LICENSE) for details.  
Created by **Erwan Meunier** ([The French Miller](https://www.thefrenchmiller.com) · [WARM-TV](https://wearerockmetal.com)).
