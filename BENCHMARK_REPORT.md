# ⚡ Alf 2.3.2 — Resource, API Latency & Voice Benchmark

> Automatically generated on `2026-12-22T19:40:17.189Z` via `npm run bench:resources` against **Alf `v2.3.2`** (`compiled-sidecar-exe`, isolated Demo Mode backend on port `3097`, zero cloud LLM calls).

## 🖥️ Measured Hardware Environment
- **CPU**: Intel(R) Core(TM) i5-7300HQ CPU @ 2.50GHz (4 threads)
- **GPU**: NVIDIA GeForce GTX 1050 (2 GB VRAM)
- **System RAM**: 31.9 GB (free at run time: 16.1 GB)
- **Local AI Tier**: `hybrid` — VRAM limitée (< 6 Go) : mode hybride recommandé (Outils, CRM & Voix 100 % locaux + LLM Cloud). Passez à 16 Go+ VRAM (ex. RTX 5080 / Colab L4) pour un raisonnement 100 % hors-ligne.

## 📊 Backend Memory Footprint & Cold Boot (`compiled-sidecar-exe`)
- **Cold Boot Time**: **881 ms**
- **Idle Backend RAM**: **57.1 MB**
- **Backend RAM After Load (75 requests)**: **62.9 MB**

## ⚡ Local Orchestrator API Latency (15 iterations / route)
> Scope: measures local Express/SQLite/Demo orchestrator overhead only (excludes remote Gemini API or local LLM generation time).

| Route | Min (ms) | p50 (ms) | p95 (ms) | Max (ms) |
| :--- | :---: | :---: | :---: | :---: |
| `GET /status` | 0.9 | **1.4** | 2.4 | 2.4 |
| `GET /system/hardware (cached)` | 0.9 | **1.1** | 2.4 | 2.4 |
| `GET /reporting/clients (Demo Hub)` | 1 | **1.2** | 2.9 | 2.9 |
| `GET /crm/overview (Demo CRM)` | 0.6 | **0.8** | 1.8 | 1.8 |
| `POST /chat (Demo Reporting)` | 1.1 | **1.4** | 17.4 | 17.4 |

## 🎙️ Local Neural Speech Latency (Pocket TTS on CPU)
- *Pocket TTS (`127.0.0.1:8000`) was not active during this automated `v2.3.2` run.*
- **Historical baseline (measured on `v2.1.1`, same CPU/GPU hardware, `2026-12-06`)**: **1,152 ms** sentence-pipelined Time-To-First-Word (114 KB WAV) vs **7,818 ms** blocking full paragraph (624 KB WAV) = **6.79× faster**.
