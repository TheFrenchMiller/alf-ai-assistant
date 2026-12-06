# ⚡ Alf 2.1.0 — Agency Operating System, Security Sandbox & ASUS Agent Computer Challenge Edition

## What's New Since v2.0.3

### 🛡️ Security & Orchestrator Hardening
- **Prompt Injection Isolation (`server/security.ts`)**: All external content (emails, web scraping, CSVs, PDFs, social signals) is sandboxed before reaching the model.
- **Human-in-the-Loop Validation + Double-Execution Lock**: Sensitive actions (`ecrire_fichier`, `envoyer_email`, WordPress drafts/uploads) require explicit inline approval and support editing before execution.
- **Modular System Prompts & 6 Modes**: `Général`, `WARM-TV`, `Prospection`, `Suivi Dossiers`, `Reporting`, `Dev & Tech`.
- **Smart Rate-Limit Resilience**: Automatic `retryDelay` parsing and graceful recovery on API throttling.

### 🏢 Client Hub, Zero-API-Key Analytics & Billing (`🏢 Clients & Reporting`)
- **All-in-One Monthly Reporting**: Imports multi-file Meta Business Suite CSVs (UTF-8/UTF-16LE daily time-series + per-post publications) in 1 MCP call, generates self-contained HTML/PDF SVG Dashboards, auto-cleans monthly CSVs, updates a cumulative Master Google Sheet, and creates a monthly Google Doc with embedded charts.
- **Configurable Per-Client Profiles**: Semantic field (tone, keywords, avoid list), preferred communication channels, reusable content templates (1-click launch with Alf), and automatic follower count carryover.
- **1-Click A4 Invoicing**: Generates print-ready A4 HTML/PDF invoices with optional Stripe Payment Link button and Thunderbird billing email draft.

### 🎯 Local SQLite CRM & Autonomous Social Radar (`🎯 Pipeline & Dossiers`)
- Native `node:sqlite` CRM with prospects, dossiers, follow-up alerts, 3-layer deduplication, Draft-First IMAP Thunderbird workflow, and autonomous daily Social Radar.

### ⚡ Upgraded Standalone ASUS Demo Mode
- Works out of the box with **zero API keys and zero local configuration** — includes interactive demo dashboards, demo A4 invoice preview, demo CRM & Social Radar signals, and guided scenarios.
