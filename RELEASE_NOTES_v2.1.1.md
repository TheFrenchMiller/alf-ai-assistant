# ⚡ Alf 2.1.1 : Hybrid Local AI Engine, Security Sandbox & Agency Operating System

![Version](https://img.shields.io/badge/version-2.1.1-712882.svg?style=for-the-badge)
![Challenge](https://img.shields.io/badge/ASUS-Agent%20Computer%20Challenge-f59e0b.svg?style=for-the-badge)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078D6.svg?style=for-the-badge&logo=windows)
![Architecture](https://img.shields.io/badge/stack-Tauri%20v2%20%7C%20Rust%20%7C%20React%2019-24C8D8.svg?style=for-the-badge)
![Protocol](https://img.shields.io/badge/MCP-8%20Servers%20%C2%B7%2065%2B%20Tools-22C55E.svg?style=for-the-badge)
![Hardware](https://img.shields.io/badge/Edge%20AI-ASUS%20RTX%20%26%20NPU%20Ready-DC2626.svg?style=for-the-badge)
![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg?style=for-the-badge)

---

> **Alf 2.1.1** is a major architectural leap from v2.0.3 (5 MCP servers / 24 tools) to a complete **local-first autonomous AI desktop platform** (**8 MCP servers · 65+ tools · 6 specialized modes**). Built in real-world production for **The French Miller** (digital agency) and **WARM-TV** (rock/metal webzine), this release introduces a **live Cloud ↔ 100% Local AI engine (`Ollama` / `LM Studio` / `vLLM`)**, **real-time GPU/VRAM hardware diagnostics**, an **enterprise-grade Prompt Injection Security Sandbox**, a **Client Reporting & Invoicing Hub**, a **local SQLite CRM with autonomous Social Radar**, and a **clean-PC verified standalone ASUS Demo Mode**.

---

## 📸 Interface Preview

<img width="1256" height="766" alt="Alf Autonomous AI Copilot Interface" src="https://github.com/user-attachments/assets/049b7f24-7b43-4d53-a619-6e5ffa2acc20" />

---

## 🌟 What's New in Version 2.1.1

### 🖥️ 1-Click Hybrid Cloud ↔ 100% Local AI Engine & Live Hardware Diagnostics
- **Real Local LLM Support (`server/local-llm.ts`)**: Switch instantly inside **`⚙ Paramètres IA`** between **☁️ Gemini Cloud** and **🖥️ Local AI** (`Ollama`, `LM Studio`, `vLLM`, `llama.cpp` — any OpenAI-compatible local server).
- **Auto-Discovery & Full Offline MCP Tool Calling**: Automatically probes `http://localhost:11434` (`/api/tags`) and `/v1/models`, lists installed models, and executes Alf's complete MCP tool-calling loop and security sandbox **100% offline** with zero cloud API calls (with graceful fallback for lightweight models without function calling).
- **Live GPU / VRAM / RAM Telemetry (`GET /system/hardware`)**: Detects NVIDIA GPUs via `nvidia-smi` (with Windows WMI fallback for AMD Radeon AI PRO / Intel Arc) and displays your exact hardware tier (*Mode Hybride*, *Mid Local AI*, *Full Local AI 12–16 GB*, *Ultra Local AI 24 GB+*) directly inside the UI.

### 🛡️ Enterprise-Grade Security Sandbox & Hardened Local Runtime (`11/11` Automated Security Tests)
- **Prompt Injection Isolation (`server/security.ts`)**: All untrusted external sources (emails, web pages, CSV exports, PDFs, social signals) are sandboxed inside explicit data-only boundaries with tag-escape neutralization before reaching the model.
- **Editable Approval Panels & Anti-Double-Execution Lock**: Every sensitive side-effect tool (`envoyer_email`, `ecrire_fichier`, WordPress publishing/uploads) pauses for human review & inline editing in the right-hand Action Panel, backed by a server-side idempotency lock (`resolvedPendingIds`).
- **Hardened Localhost Runtime**: Backend bound strictly to **`127.0.0.1`**, strict **Tauri/localhost CORS whitelist** (blocks cross-site localhost CSRF), strict `http(s)` protocol validation on URL opening, and OS-level **`.env` / credentials / private-key read blocklist** inside `mcp-dev.js`.
- **6 Specialized Cognitive Modes**: Modular on-disk system prompts (`Général`, `WARM-TV`, `Prospection`, `Suivi Dossiers`, `Reporting`, `Dev & Tech`) + smart rate-limit `retryDelay` resilience.

### 🏢 Unified Client Hub: Reporting, Semantic Profiles & Invoicing (`🏢 Clients & Reporting`)
- **Zero-API-Key Multi-Network Analytics (`mcp-analytics`)**: Drops any Meta Business Suite multi-file CSV export (UTF-8/UTF-16LE daily time-series + per-post publications) or analytics screenshot (Gemini Vision) → consolidates Instagram, Facebook, TikTok & YouTube in **1 local call**, with automatic month-over-month follower carryover.
- **All-in-One Monthly Delivery Pack**: Generates a self-contained **HTML/PDF SVG Dashboard**, auto-cleans monthly source CSVs, updates the client's **cumulative Master Google Sheet** (zero duplicate periods), and creates the monthly **`Bilan_Social_Media` Google Doc** with **embedded performance charts**.
- **Per-Client Configuration & 1-Click A4 Invoicing**: Configure each client's semantic field (tone, keywords, avoid list), preferred communication channels, reusable content templates (1-click *"⚡ Utiliser avec Alf"*), and generate print-ready **A4 HTML/PDF monthly invoices** with an optional clickable **Stripe Payment Link** button and **Draft-First Thunderbird** billing email.

### 🎯 Local SQLite CRM, Inline Editing & Autonomous Social Radar (`🎯 Pipeline & Dossiers`)
- **Zero-Cloud CRM (`node:sqlite`)**: Prospects, active dossiers, follow-up alerts, **full inline editing** (`✏️ Modifier` on every prospect & dossier), and 3-layer cross-session deduplication stored strictly on local disk.
- **Autonomous Daily Social Radar**: Automatically scans target niches once per day on startup, qualifies opportunities, and surfaces live notification badges.
- **Draft-First IMAP Outreach**: Prepares reviewable drafts directly in Thunderbird (with strict `OPT_OUT` blocklist protection) — never sends unsolicited emails automatically.

### 🎙️ 6.79× Faster On-Device Neural Voice (8 Voices), Bilingual UI (`FR / EN`) & Active Memory
- **Pipelined Local Pocket TTS (`6.79×` Faster)**: Sentence-by-sentence streaming with parallel pre-fetching cuts Time-To-First-Word from **`7,818 ms` down to `1,152 ms`** on CPU, with a built-in **8-voice catalog** (`javert`, `marius`, `estelle`, `alba`, `cosette`, `fantine`, `eponine`, `azelma` — `0` extra bytes in the `.exe`) plus an instant **`⚡ 0 ms` OS voice** mode.
- **Studio 3-Column UI & Instant `FR / EN` Switcher**: Full-height 3-column layout with a Domain tool inspector dropdown, compact AI Personas & Workspaces on the left, large centered ALF Avatar above a maximized chat area, tactile Voice switch + collapsible Actions & MCP Servers on the right, and optional **Windows Startup toggle** inside `⚙ Paramètres IA`.
- **Self-Updating Persistent Memory (`MEMOIRE_ALF.md`)**: Native built-in **`memoriser_note`** tool (works in both Cloud & Local AI modes) + 1-click dated note entry inside `🧠 Mémoire`, with portable `%APPDATA%\Alf\MEMOIRE_ALF.md` fallback on clean machines.

### 📊 Verified QA Suite & Real Hardware Benchmarks (`BENCHMARK_REPORT.md`)
- **Playwright E2E (`npm run test:e2e`)**: **`6/6` tests passing** across the full UI, `FR ↔ EN` toggle, Demo Reporting Dashboard, 4-tab Client Hub + Stripe invoice, inline CRM editing, Hardware/Local AI settings, and Persistent Memory.
- **Automated Security Suite (`npm run test:security`)**: **`11/11` checks passing** (Human-in-the-Loop, tag-escape neutralization, zero-PII/zero-secret Git audit, strict CORS, protocol injection blocking, `127.0.0.1` binding, `.env` OS-level guard).
- **Promptfoo LLM Evals (`npm run eval:promptfoo`)**: Ready-to-run security, tone separation, zero-hallucination, and bilingual evaluation config (`evals/promptfooconfig.yaml`).
- **Measured Performance (`npm run bench:resources` on i5-7300HQ / GTX 1050 2 GB / 32 GB RAM)**:
  - **Compiled Sidecar Cold Boot**: **`409 ms`**
  - **Backend RAM Footprint**: **`52.1 MB`** idle → **`57.1 MB`** after 75 requests
  - **API Median Latency (`p50`)**: **`0.8–1.4 ms`** across all core routes
  - **Pocket TTS Time-To-First-Word**: **`1,152 ms`** vs `7,818 ms` blocking (**`6.79×` speedup**)

### ⚡ Verified Clean-PC Standalone ASUS Demo Mode (Zero API Key Required!)
- **100% Portable Executable**: End-to-end verified on an isolated clean Windows environment (zero `.env`, zero `mcp.config.json`, zero local Drive folders — **8/8 endpoints passing**).
- **One-Click Interactive Evaluation**:
  - 📊 **Client Reporting & Analytics**: Runs a full simulated monthly reporting workflow for *Studio Nova (Demo)* with a clickable HTML/PDF SVG Dashboard preview.
  - 🏢 **Client Hub & A4 Invoicing**: Explore *Studio Nova* & *Atelier Kinetic* demo profiles, reusable templates, and generate a live A4 invoice preview with Stripe payment button.
  - 🎯 **CRM & Social Radar**: Inspect demo prospects, dossiers, and live social opportunity signals.
  - 🎸 **Music Journalism & PR Triage**: Test WARM-TV WordPress drafting, press-kit extraction, and architecture audits.

---

## 📊 Capabilities Matrix

| Domain | Capabilities | Core Technologies |
| :--- | :--- | :--- |
| **Desktop Runtime** | Native Windows x64 application + standalone bundled backend sidecar | Tauri v2, Rust, Bun, NSIS |
| **Frontend UI** | Reactive dashboard, animated speech avatar, Client Hub, CRM & Hardware Monitor | React 19, TypeScript, Tailwind CSS, Vite |
| **Inference Engine** | Hybrid Cloud ↔ 100% Local AI switcher + live GPU/VRAM/RAM telemetry | Gemini API, Ollama / LM Studio / vLLM (OpenAI API), `nvidia-smi` |
| **Security Layer** | Prompt injection data-sandboxing, editable human validation, Draft-First IMAP | `server/security.ts`, server-side idempotency locks |
| **Tool Orchestration** | **65+ business tools** across **8 isolated MCP servers** & **6 modes** | Model Context Protocol (MCP) |
| **Client Analytics & Billing** | Zero-API CSV/Vision parser, HTML/PDF SVG dashboards, Google Sheets/Docs charts, A4 invoicing + Stripe | `node:sqlite`, Google Workspace OAuth 2.0, QuickChart |
| **Vocal Interface** | Real-time bilingual speech transcription & local neural voice cloning with OS fallback | Pocket TTS (`safetensors`), Web Speech API |

---

## 🚀 Quick Start Guide

### 1. Download & Install
1. Download **`Alf_2.1.1_x64-setup.exe`** from the Assets section below.
2. Run the installer on **Windows 10 or Windows 11 (64-bit)**.
3. Launch **Alf** directly from your Windows Start Menu or Desktop shortcut.

### 2. Exploring Features (No API Key Needed!)
- **Try Standalone ASUS Demo Mode**: Launches automatically with zero configuration — test guided scenarios in the chat, open **`🏢 Clients & Reporting`** (demo dashboard & A4 invoice), or explore **`🎯 Pipeline & Dossiers`** (demo CRM & Social Radar).
- **Inspect Live GPU/VRAM & Switch to Local AI**: Click **`⚙ Paramètres IA`** in the header to view your live GPU/VRAM telemetry, auto-detect local `Ollama` / `LM Studio` / `vLLM` models, or enter a Gemini API key.
- **Audit Persistent Memory**: Click **`🧠 Mémoire`** to inspect or edit Alf's on-disk long-term memory.

---

<details>
<summary><b>🔧 Technical Architecture & 8 Connected MCP Servers (65+ Tools — Click to Expand)</b></summary>

Alf orchestrates **8 modular Model Context Protocol (MCP) servers**:

1. **Email MCP (`mcp-email.js`)**: Multi-account IMAP/SMTP triage, TLS verification, press-kit extraction, and CDN visual deduplication.
2. **Analytics MCP (`mcp-analytics.js`)**: Zero-API-key multi-platform social analytics (Meta Business Suite UTF-8/UTF-16LE CSVs + Gemini Vision), SQLite history, automatic follower carryover, HTML/PDF SVG dashboards, and auto CSV cleanup.
3. **Google Workspace MCP (`mcp-google-workspace.js`)**: Native OAuth 2.0 integration with Google Drive, cumulative Master Google Sheets, and chart-embedded Google Docs (`Bilan_Social_Media`).
4. **Prospection & CRM MCP (`mcp-prospection.js`)**: Local `node:sqlite` CRM, 3-layer prospect deduplication, Draft-First IMAP Thunderbird outreach, and autonomous daily Social Radar.
5. **WordPress MCP (`mcp-wordpress.js`)**: Full REST API integration with automated media uploads, featured image assignment, and Yoast SEO metadata.
6. **Instagram MCP (`mcp-instagram.js`)**: Graph API metrics and `business_discovery` profile inspection.
7. **Dev MCP (`mcp-dev.js`)**: Sandboxed local filesystem navigation, code auditing, and PDF/image inspection.
8. **WebSearch MCP (`@modelcontextprotocol/server-brave-search`)**: Real-time web and local search for fact-checking and market intelligence.

</details>

---

*Licensed under **Apache 2.0** · Engineered with passion by **Erwan Meunier** for **The French Miller**, **WARM-TV**, and the **ASUS Agent Computer Challenge**.*
