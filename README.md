# ⚡ Alf 2.1 — Local-First Autonomous AI Agent & Agency Operating System

![Version](https://img.shields.io/badge/version-2.1.1-712882.svg?style=for-the-badge)
![Challenge](https://img.shields.io/badge/ASUS-Agent%20Computer%20Challenge-f59e0b.svg?style=for-the-badge)
![Stack](https://img.shields.io/badge/Tauri%20v2%20%7C%20Rust%20%7C%20React%2019-24C8D8.svg?style=for-the-badge)
![Protocol](https://img.shields.io/badge/MCP-8%20Servers%20%C2%B7%2065%2B%20Tools-22C55E.svg?style=for-the-badge)
![Hardware](https://img.shields.io/badge/Edge%20AI-ASUS%20RTX%20%26%20NPU%20Ready-DC2626.svg?style=for-the-badge)
![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg?style=for-the-badge)

> **Alf** is a **local-first, multimodal, voice-enabled autonomous desktop AI agent** built for creators, independent media, and digital agencies — originally forged in production for **The French Miller** (digital studio) and **WARM-TV** (rock/metal webzine), and engineered to transition to **100% on-device offline AI inference** on **ASUS RTX / NPU** hardware.

---

## 🎯 Why Alf? (The Problem & The Vision)

Running an independent media outlet and a creative communication agency means juggling dozens of fragmented tools every week: press-release inboxes, multi-network social analytics CSVs, client reporting decks, CRM follow-ups, WordPress publishing, and monthly invoicing.

**Cloud-only AI chatbots can't safely touch your local folders, your mailboxes, or your client pipelines.**  
**Alf runs natively on your desktop (Tauri v2 + Rust + Express + Node.js MCP)** so your files, SQLite CRM, analytics database, voice tensors, and client configs stay **100% on your machine**.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    UI["Desktop UI (Tauri v2 · Rust · React 19 · Tailwind)<br/>Chat · Voice Avatar · Client Hub · CRM & Social Radar"]
    ORCH["Orchestrator (Express · TypeScript)<br/>6 Specialized Modes · Persistent Memory · Multi-Tool Loop"]
    SEC["Security & Trust Layer<br/>Prompt Injection Isolation · Human-in-the-Loop Validation · Draft-First IMAP"]
    VOICE["Local Neural Voice Engine<br/>Pocket TTS · safetensors Voice Cloning (CPU/NPU) · OS Fallback"]
    LLM["Inference Layer<br/>Gemini Multimodal API ──▶ ASUS RTX 5080 / NPU Local LLMs (vLLM / llama.cpp)"]

    MCP1["📧 mcp-email<br/>IMAP/SMTP · Press Kits"]
    MCP2["📊 mcp-analytics<br/>Zero-API CSV/Vision · SVG Dashboards"]
    MCP3["☁️ mcp-google-workspace<br/>OAuth2 Drive · Sheets · Docs + Charts"]
    MCP4["🎯 mcp-prospection<br/>Local SQLite CRM · Social Radar"]
    MCP5["📝 mcp-wordpress<br/>Drafts · Media · Yoast SEO"]
    MCP6["💻 mcp-dev & websearch<br/>Local Files · Code · Brave Search"]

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

## ✨ Key Features (v2.1.1)

### 0. 🖥️ Hybrid Cloud ↔ 100% Local AI Engine & Live Hardware Telemetry (NEW in v2.1.1)
- **Live GPU / VRAM / RAM Diagnostics (`GET /system/hardware`)**: Automatically detects NVIDIA (`nvidia-smi`) or AMD/Intel (`WMI`) GPUs, reports exact VRAM, and recommends the optimal local quantization/model tier directly in `⚙ Paramètres IA`.
- **1-Click Local LLM Switch (`Ollama`, `LM Studio`, `vLLM`, `llama.cpp`)**: Auto-probes `http://localhost:11434` (or custom OpenAI-compatible endpoints), lists installed models, and executes the full MCP tool-calling + Prompt Injection Security Sandbox **100% offline** with zero cloud API calls.

### 1. 🛡️ Security-First Agent Execution
- **Prompt Injection Isolation (`server/security.ts`)**: All untrusted external content (incoming emails, scraped websites, web search snippets, CSV exports, PDFs, social signals) is automatically wrapped in explicit data-only sandbox delimiters before entering the LLM context.
- **Human-in-the-Loop Approval**: Every side-effect action (`envoyer_email`, `ecrire_fichier`, WordPress publishing/uploads) pauses for explicit human review & inline editing in the right-hand Action Panel, backed by a server-side anti-double-execution lock.
- **Draft-First Outreach**: Prospection and client emails are prepared as native **IMAP Drafts** in Thunderbird (with automatic `OPT_OUT` blocklist enforcement) — never blasted blindly.

### 2. 🏢 Unified Client Hub: Reporting, Semantic Profiles & Billing (`🏢 Clients & Reporting`)
- **Zero-API-Key Social Media Analytics (`mcp-analytics`)**: Drops any Meta Business Suite multi-file CSV export (UTF-8 / UTF-16LE, daily time-series + per-post publications) or analytics screenshots (Gemini Vision) → consolidates Instagram, Facebook, TikTok & YouTube in **1 local MCP call**, with automatic month-over-month follower carryover.
- **All-in-One Monthly Delivery Pack**:
  - Generates a self-contained **HTML/PDF SVG Dashboard** in `<CLIENT>/03_REPORTING_ANALYTICS/<YYYY-MM>/`
  - Auto-cleans processed monthly source CSVs
  - Cumulatively updates the client's **Master Google Sheet** (zero duplicate periods)
  - Creates the monthly **`Bilan_Social_Media` Google Doc** with **embedded performance charts**
- **Per-Client Configuration**: Editorial tone & semantic field (keywords to use / avoid), preferred communication channels, reusable content templates (1-click *"Use with Alf"*), and **1-click A4 HTML/PDF Monthly Invoicing** (with sequential numbering, Stripe Payment Link button, and Thunderbird billing draft).

### 3. 🎯 Local SQLite CRM & Autonomous Social Radar (`🎯 Pipeline & Dossiers`)
- **Zero-Cloud CRM (`node:sqlite`)**: Prospects, active dossiers, interaction history, and 3-layer cross-session deduplication stored strictly on disk.
- **Autonomous Morning Social Radar**: Automatically scans configured niches once per day on startup, qualifies opportunities via LLM, and surfaces live badges in the UI without manual polling.

### 4. 🎙️ 6.79× Faster On-Device Neural Voice (8 Voices), FR/EN UI & Active Persistent Memory
- **Pipelined Local Pocket TTS (`6.79×` Faster)**: Sentence-by-sentence streaming with parallel pre-fetching cuts Time-To-First-Word from **`7,818 ms` down to `1,152 ms`** on CPU, with **8 built-in voice models** + an instant **`⚡ 0 ms` OS voice** mode.
- **Studio 3-Column UI & Instant `FR / EN` Switcher**: Full-height 3-column desktop workspace with Domain tool inspector dropdown, compact AI Personas & Workspaces on the left, large ALF Avatar above a maximized chat area, tactile Voice switch + collapsible Actions & MCP Servers on the right, and an optional **Windows Startup toggle**.
- **Self-Updating Persistent Memory (`MEMOIRE_ALF.md`)**: Native built-in **`memoriser_note`** tool (works in both Cloud & Local AI modes) + 1-click dated note entry inside `🧠 Mémoire`.

### 5. 🧪 Verified QA, Security & Hardware Benchmark Suite
- **Playwright E2E (`npm run test:e2e`)**: **`6/6` tests passing** (full UI, `FR ↔ EN` switcher, Demo Reporting Dashboard, 4-tab Client Hub + Stripe invoice, inline CRM editing, Hardware/Local AI settings, Persistent Memory).
- **Automated Security Suite (`npm run test:security`)**: **`11/11` checks passing** (Human-in-the-Loop, tag-escape neutralization, zero-PII/zero-secret Git audit, strict Tauri/localhost CORS, protocol injection blocking, `127.0.0.1` binding, `.env` OS-level guard in `mcp-dev.js`).
- **Promptfoo LLM Evals (`npm run eval:promptfoo`)**: Prompt injection defense, secret protection, pro vs WARM-TV tone separation, zero-hallucination reporting, and bilingual verification (`evals/promptfooconfig.yaml`).
- **Resource & Latency Benchmark (`npm run bench:resources` — see [`BENCHMARK_REPORT.md`](./BENCHMARK_REPORT.md))**: **`409 ms`** compiled sidecar cold boot · **`52.1 MB`** idle RAM (`57.1 MB` after 75 requests) · **`0.8–1.4 ms`** median API latency · **`6.79×`** Pocket TTS voice speedup.

### 6. ⚡ Built-In Standalone **ASUS Demo Mode** (Zero API Key Required!)
Judges and evaluators can explore **the entire Alf v2.1 interface in 30 seconds** without configuring any API keys, credentials, or local Drive folders:
- Switch to **Mode Démo ASUS** (active automatically if no `GEMINI_API_KEY` is present).
- Test **5 interactive scenarios** (Client Reporting Dashboard, WARM-TV WordPress Review, Press Email Triage, Architecture Audit) + explore live demo data inside **`🏢 Clients & Reporting`** (*Studio Nova* demo dashboard & A4 invoice preview) and **`🎯 Pipeline & Dossiers`** (CRM & Social Radar).

---

## 🚀 Quick Start (Evaluation & Development)

### Prerequisites
- **Node.js 22+** (tested on Node.js 26 with native `node:sqlite`)
- **Rust & Cargo** (only if building the native Tauri desktop binary)

### Run Locally in 2 Commands
```bash
# 1. Install dependencies
npm install

# 2. Start the backend orchestrator (auto-enables ASUS Demo Mode if no API key is set)
npm run server

# 3. In a second terminal, launch the frontend (or native Tauri desktop app)
npm run dev          # Browser preview on http://localhost:1420
# or
npm run tauri dev    # Native Windows desktop window
```

> **Switching to Live Mode or Local AI**: Click **`⚙ Paramètres`** at the bottom-left to enter a Google Gemini API key, switch 1-click to **Ollama / LM Studio / vLLM**, toggle **FR / EN**, or connect Google Workspace via OAuth 2.0.

---

## 🖥️ Hardware Alignment & Local AI Roadmap (ASUS Agent Computer Challenge)

Today, Alf's entire **tool execution layer, SQLite CRM/analytics databases, HTML/PDF dashboards, invoicing engine, and neural voice cloning (`safetensors`)** already run **100% locally** — while LLM reasoning currently falls back to cloud APIs due to a legacy **2 GB GTX 1050** VRAM ceiling.

| Target ASUS Hardware | Local Workload Unlocked in Alf | Quantified Benefit |
| :--- | :--- | :--- |
| **ASUS PRIME GeForce RTX 5080 (16 GB GDDR7)** *(Developer)* | **Qwen 2.5 14B / Llama 3.1 8B + Pixtral / Qwen-VL** via `llama.cpp` / `vLLM` (TensorRT) + local `safetensors` TTS | 100% offline tool calling & multimodal vision, zero cloud API cost, full embargo privacy on press kits & client data |
| **ASUS TURBO Radeon AI PRO R9700 (32 GB)** *(Advanced)* | **32B–70B quantized reasoning + concurrent Vision + Voice + multi-agent pipelines** locally | Zero latency on 65+ MCP tool orchestrations, simultaneous social-radar + reporting + code audit agents on-device |

- **Open-Core Community Vision**: Alf Core is licensed under **Apache 2.0** so freelancers, creatives, and agencies can clone, self-host, and adapt Alf to their own folders, branding, and workflows (see [`.env.example`](./.env.example)).

---

## 🔒 Privacy & Contest Compliance

- Zero hardcoded secrets, API keys, credentials, or third-party personal data in the repository.
- All user-specific profiles (`agency_billing_profile.json`, `clients_config.json`, SQLite `.db`, OAuth tokens, `.env`) are strictly gitignored and stored locally.
- **Reproducible in 60 seconds** on any Windows/macOS/Linux machine via built-in **ASUS Demo Mode**.

---

## 📄 License

Licensed under the **Apache License, Version 2.0** — see [LICENSE](./LICENSE) for details.  
Created by **Erwan Meunier** ([The French Miller](https://www.thefrenchmiller.com) · [WARM-TV](https://wearerockmetal.com)).
