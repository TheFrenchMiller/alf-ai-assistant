# ⚡ Alf 2.1.1 — Benchmark Ressources, Latence & Qualité

> Généré automatiquement le `2026-12-06T11:09:31.165Z` via `npm run bench:resources`.

## 🖥️ Environnement Matériel Mesuré
- **CPU** : Intel(R) Core(TM) i5-7300HQ CPU @ 2.50GHz (4 threads)
- **GPU** : NVIDIA GeForce GTX 1050 (2 Go VRAM)
- **RAM Système** : 31.9 Go (libre : 13.1 Go)
- **Tier Local AI** : `hybrid` — VRAM limitée (< 6 Go) : mode hybride recommandé (Outils, CRM & Voix 100 % locaux + LLM Cloud). Passez à 16 Go+ VRAM (ex. ASUS RTX 5080) pour un raisonnement 100 % hors-ligne.

## 📊 Empreinte Mémoire & Démarrage Backend (compiled-sidecar-exe)
- **Temps de démarrage à froid (Cold Boot)** : **409 ms**
- **RAM Backend au repos** : **52.1 Mo**
- **RAM Backend après charge (75 requêtes)** : **57.1 Mo**

## ⚡ Latences API (15 itérations / route)
| Route | Min (ms) | p50 (ms) | p95 (ms) | Max (ms) |
| :--- | :---: | :---: | :---: | :---: |
| `GET /status` | 0.9 | **1.4** | 1.7 | 1.7 |
| `GET /system/hardware (cached)` | 0.8 | **1.1** | 2.1 | 2.1 |
| `GET /reporting/clients (Demo Hub)` | 1 | **1.2** | 2.3 | 2.3 |
| `GET /crm/overview (Demo CRM)` | 0.6 | **0.8** | 1.5 | 1.5 |
| `POST /chat (Demo Reporting)` | 1.2 | **1.4** | 9.2 | 9.2 |

## 🎙️ Latence Synthèse Vocale Locale (Pocket TTS sur CPU)
- **Ancien mode (paragraphe bloquant complet)** : **7818 ms** (624 Ko WAV)
- **Nouveau pipeline par phrases (v2.1.1)** : **1152 ms** avant le premier mot (114 Ko WAV)
- **Gain de réactivité (Time-To-First-Word)** : **6.79× plus rapide**