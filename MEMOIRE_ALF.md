# Carnet de Mémoire Persistante d'Alf

Ce document constitue la mémoire à long terme d'Alf. Il est rechargé automatiquement entre les sessions et mis à jour en direct via l'outil intégré `memoriser_note` ou depuis la fenêtre **🧠 Mémoire**.

## 1. Profil et Identité d'Erwan
- Erwan Meunier, fondateur de l'agence **The French Miller** (communication digitale, social media, vidéo, sites web) et directeur de publication du webzine **WARM-TV** (wearerockmetal.com).
- Style de communication : direct, authentique, percutant — **étanchéité stricte des tons** : ton professionnel, clair et sobre pour l'agence The French Miller (clients, prospection, facturation) ; ton rock/metal incisif réservé exclusivement à WARM-TV.
- Poste de travail : PC Windows 11 avec environnement de développement local (Tauri v2, Rust, React 19, TypeScript, Node.js, Bun, Visual Studio Code).

## 2. Écosystème Connecté
- **8 serveurs MCP modulaires (65+ outils)** : Messagerie (multi-comptes IMAP/SMTP), WordPress/Yoast, Instagram Graph API, Dev & Vision, Recherche Web (Brave), Prospection & CRM SQLite (`pipeline.db`), Analytics & Reporting Social Media (`analytics.db`), Google Workspace (Drive, Sheets, Docs).
- **Comptes emails** : `thefrenchmiller` (agence, clients, prospection, relations presse), `wearerockmetal` (webzine WARM-TV, chroniques, Mid Week Live), `yahoo` (personnel).
- **WordPress** : site WARM-TV (`wearerockmetal.com`), thème Envo Magazine, Yoast SEO v28.5.
- **Hub Clients & Reporting (`🏢 Clients & Reporting`)** : import CSV Meta/Instagram/Facebook sans clé API, tableaux de bord SVG HTML/PDF, Google Sheets cumulatifs, Google Docs illustrés (graphiques QuickChart), templates réutilisables et facturation A4 avec lien de paiement Stripe.
- **Pipeline Prospection & Dossiers (`🎯 Pipeline & Dossiers`)** : CRM SQLite local, Radar de veille sociale autonome et workflow *Draft-First* Thunderbird.
- **Moteur IA Hybride & Voix** : bascule 1-clic Cloud (Gemini) ↔ 100 % Local (Ollama / LM Studio / vLLM), diagnostic matériel GPU/VRAM en direct, synthèse vocale neuronale Pocket TTS accélérée par phrases (`×6,79`) avec catalogue de 8 voix + mode instantané OS `0 ms`.

## 3. Directives Éditoriales et Habitudes de Travail
- Style WARM-TV : bannir formellement les clichés d'ouverture (pas de « faire dans la dentelle », pas de « sang et acier », pas d'ouverture générique). Ouvrir avec un fait précis, une date, un contraste, une accroche vive.
- Balises obligatoires WARM-TV : chaque nom de groupe entouré de `<strong>`, chaque titre d'album ou de morceau entouré de `<em>`.
- Règles SEO Yoast : expression clé de 4 mots maximum, titre SEO de 60 caractères maximum, méta description de 150 caractères maximum.
- Facturation & classement Drive (règle dure) : 100 % des factures sont centralisées dans `00_AGENCE_&_ADMIN/01_DEVIS_&_FACTURES/02_Factures/<NN_CLIENT>/<ANNEE>/` (jamais dans les dossiers `01_CLIENTS EN COURS`), en réutilisant le sous-dossier client numéroté existant et en respectant le format de nommage `AAAA.MM.JJ_Facture_<num>_<Client>` (sans `/` ni caractères interdits Windows).
- Sécurité : isolation anti-injection de prompt (`server/security.ts`) sur tout contenu externe et validation humaine systématique (Human-in-the-Loop avec édition inline et verrou anti-double-exécution) pour toute action d'écriture ou d'envoi.
- Confidentialité : ne jamais stocker de mots de passe, clés API, SIRET, IBAN ou données client sensibles dans `MEMOIRE_ALF.md` ni dans le dépôt Git public.

## 4. Jalons Techniques et Concours ASUS
- **Version 2.0.2** : Mode Démonstration ASUS sans clé API, indicateurs NPU/RTX, bilinguisme FR/EN automatique, voix résiliente à double niveau.
- **Version 2.0.3** : Mémoire persistante inter-sessions locale (`MEMOIRE_ALF.md`) et inspecteur dédié.
- **Version 2.1.0** : Bac à sable anti-injection, 8 serveurs MCP (65+ outils), 6 modes spécialisés, Hub Clients & Reporting (Dashboards SVG, Google Sheets/Docs, Facturation A4 Stripe), CRM SQLite & Social Radar, Mode Démo ASUS autonome (*Studio Nova*).
- **Version 2.1.1** : Switch 1-clic Cloud ↔ IA Locale (Ollama / LM Studio / vLLM) + télémétrie GPU/VRAM temps réel, voix Pocket TTS pipelinée par phrases (`6,79×` plus rapide, 8 voix au choix), option lancement au démarrage Windows activable à volonté, édition inline des prospects & dossiers CRM, auto-enrichissement de la mémoire (`memoriser_note`), suite QA Playwright (6/6), Promptfoo et Benchmark Ressources (`409 ms` cold boot, `52 Mo` RAM).

## 5. Journal des Sessions
- 10 novembre 2026 : packaging de la version 2.0.3 pour le concours ASUS, sécurisation des démarrages sans configuration et déploiement de l'installeur Windows autonome.
- 6 décembre 2026 : finalisation d'Alf 2.1.1 (ASUS Agent Computer Challenge) — intégration du moteur IA Locale + diagnostic GPU/VRAM, optimisation vocale Pocket TTS (`×6,79`, 8 voix), Hub Clients & Facturation A4, édition inline du CRM, mémoire persistante auto-évolutive (`memoriser_note`), tests E2E Playwright (6/6), évaluations Promptfoo et benchmark de performances (`BENCHMARK_REPORT.md`).
