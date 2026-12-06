# ⚡ Alf 2.1.1 — Hybrid Local AI Engine (Ollama / vLLM) & Live GPU/VRAM Diagnostics

## What's New in v2.1.1

### 🖥️ 1-Click Hybrid Cloud ↔ 100% Local AI Engine (`server/local-llm.ts`)
- **Live Local Server Detection (`GET /llm/config`)**: Probes `Ollama` (`/api/tags`), `LM Studio`, `vLLM`, and `llama.cpp` (`/v1/models`) automatically from `⚙ Paramètres IA`.
- **Full Offline MCP Tool Calling**: Runs the complete Alf MCP tool-calling loop, Prompt Injection Isolation (`server/security.ts`), and Human-in-the-Loop approval strictly on your local LLM with zero cloud API calls.
- **Automatic Fallback for Small Models**: Gracefully retries without tool schemas on lightweight local models that don't support function calling.

### 📊 Live Hardware Telemetry (`GET /system/hardware`)
- Real-time detection of **GPU name**, **exact VRAM** (`nvidia-smi` for NVIDIA RTX/GTX + Windows WMI fallback for AMD Radeon AI PRO / Intel Arc), **RAM**, and **Local AI Readiness Tier** (`Mode Hybride`, `Mid Local AI`, `Full Local AI 12-16 GB`, `Ultra Local AI 24 GB+`).

### ✅ Verified Standalone Clean-PC Executable
- End-to-end verified on a clean isolated Windows environment (zero `.env`, zero `mcp.config.json`, zero local Drive): boots straight into **ASUS Demo Mode** with all 8 endpoints (`/status`, `/system/hardware`, `/llm/config`, `/reporting/clients`, Demo SVG Dashboard, Demo A4 Invoice + Stripe button, Demo CRM & Social Radar, and Demo Reporting Chat) passing 100%.
