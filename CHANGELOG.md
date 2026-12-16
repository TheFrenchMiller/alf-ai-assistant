# Changelog — Alf (`alf-ai-assistant`)

Historique chronologique complet des évolutions majeures d'Alf entre chaque version publiée.  
Pour installer la dernière version, rendez-vous sur la page des **[Releases GitHub](https://github.com/TheFrenchMiller/alf-ai-assistant/releases/latest)**.

---

## `v2.3.2` — Charte RP « Scène & Lumière », Aperçu A4, Planning Social Période/Stats & Prospection Complète (16/12/2026)

### Relations Presse 360° & Charte « Scène & Lumière »
- **Charte graphique officielle « Scène & Lumière » (*The French Miller*) :** bandeau sombre `#111111`, logo doré `logo_gold.png` embarqué hors-ligne, filet Or Lumière `#D4AF37`, titres `#181818`, accents Ambre `#B8860B`, corps `#2D2D2D` et encadrés `#F7F5F0`.
- **Aperçu imprimable A4 / PDF des livrables :** bouton **`Aperçu A4 / PDF`** dans *Relations Presse → Livrables* pour imprimer ou exporter chaque communiqué, EPK / One Sheet, biographie ou pitch en 1 page A4 prête rédaction.
- **Bilan RP, Emailing HTML & Rétroplanning Gantt harmonisés :** exports HTML/PDF Déclaration de Barcelone (6 sections distinctes, veille & modération SLA `< 48h / < 12h / < 1h`, empreinte IA **GEO**), emails HTML et rétroplannings alignés *Scène & Lumière* avec logo agence par défaut.
- **Audit RP étendu :** vérification du repère chiffré (**5W + Combien**), du bloc **Visuels JPEG (Print & Web)**, des superlatifs proscrits et des contraintes de format.
- **Évolutions `v2.2.2` → `v2.3.1` incluses dans `v2.3.2` :**
  - **Studio Relations Presse complet :** 21 catégories/cercles médias, mode **Festival**, import/export CSV 8 colonnes, Rétroplanning Gantt 100 % éditable (export PDF paysage), Dashboard suivi 16 colonnes, Studio Emailing HTML multipart (Brouillons Thunderbird / SMTP cadencé) et Tear Sheets.
  - **Comptes, Équipe, PIN & RBAC 100 % hors-ligne :** 3 rôles (`Admin`, `Manager`, `Employé`), codes PIN hachés en `scrypt`, mémoire IA isolée par utilisateur (`MEMOIRE_ALF.md` / `MEMOIRE_prof_*.md`) et Charte Entreprise injectée dans les sessions.
  - **Planning Social enrichi :** import CSV des publications passées (Meta Business Suite IG/FB, TikTok, LinkedIn), archivage des clients inactifs sans suppression disque, filtre par **période (`Date de début` / `Date de fin`)** et **consultation des statistiques** (vues, portée, likes, commentaires, partages, sauvegardes).
  - **Prospection & CRM fiabilisés :** extraction et stockage dédié des URLs exactes (`instagram_url`, `facebook_url`) reliées aux boutons du CRM, détection téléphone multi-pages + mention explicite **`Indisponible`** si absent, bouton **`Enrichir`** en 1 clic, et CTA adaptatif dans les emails (**visio gratuite de 30 minutes** vs **coup de téléphone informel dans la semaine**).

---

## `v2.2.1` — Design System unifié, Espaces Plein Écran, Planning Social & Prospection IA (16/12/2026)
*Évolutions depuis `v2.2.0` :*
- **Design System unifié Dark & Light (WCAG AA) :** variables CSS sémantiques, icônes SVG 16px unifiées, navigation `:focus-visible` et sélecteur typographique (**Agency / Client** vs **Cockpit / Tech**) dans *Paramètres → Apparence*.
- **Espaces centraux plein écran :** bascule directe depuis la barre latérale entre *Chat Alf*, *Client & Communication · Pilotage Digital*, *Pilotage Prospection* et *Colab Offload*.
- **Planning Social multi-réseaux :** création et suivi de calendriers Instagram, Facebook, LinkedIn et TikTok (vues Cartes, Kanban, Tableau), tiroir d'édition et exports CSV/Markdown.
- **Personas éditables & Paramètres de prospection :** modification des personas existants, retrait des personas redondants avec les modules métiers, nouvel onglet **Paramètres & Cibles** avec analyse par IA locale et boutons directs **Site / Instagram / Facebook** sur chaque fiche prospect.
- Suppression des mentions liées au concours ASUS.

---

## `v2.2.0` — Plugins MCP, Personas personnalisables, Paramètres 6 onglets & SQLite (12/12/2026)
*Évolutions depuis `v2.1.1` :*
- **Architecture plugins MCP (`plugin.json`) :** découverte automatique dans `%APPDATA%\Alf\plugins` (avec support jonctions NTFS) et règles de sécurité dynamiques.
- **Groupes MCP repliables** dans le panneau droit (*Core*, *Packs Pro*, *Extensions*).
- **Mémoire persistante en 4 onglets** (*Identité & Voix*, *Directives*, *Écosystème*, *Journal*) + édition Markdown complète.
- **Personas IA personnalisables :** création/suppression locale (`POST/DELETE /personas`) superposée à la mémoire.
- **Centre de Paramètres en 6 onglets :** *IA & Voix*, *Profil & Licence*, *Apparence* (mode clair/sombre natif), *Sites Web* (multi-WordPress), *Mail & Drive* et *Extensions & MCP*.
- **Persistance SQLite des conversations (`node:sqlite`)**, centralisation des factures dans `00_AGENCE_&_ADMIN/02_Factures` et retry réseau automatique.

---

## `v2.1.1` — IA Locale Hybride, Studio 3 colonnes FR/EN, Voix 6,79× & Sécurité QA (06/12/2026)
*Évolutions depuis `v.2.0.3` :*
- **Moteur IA local hybride & Télémétrie GPU/VRAM :** détection GPU (`nvidia-smi` / WMI) et bascule en 1 clic entre Cloud Gemini et modèles locaux (`Ollama`, `LM Studio`, `vLLM`).
- **Interface Studio 3 colonnes & Switch `FR | EN` instantané :** inspecteur d'outils par domaine, avatars, raccourci démarrage Windows et mode sombre/clair initial.
- **Voix neurale 6,79× plus rapide :** streaming phrase par phrase sur Pocket TTS (8 modèles vocaux + clonage `.safetensors` + mode OS 0 ms).
- **Mémoire active (`memoriser_note`), édition inline CRM & Hub Client :** édition complète des prospects/dossiers, reporting analytique multi-réseaux zéro-API (`mcp-analytics`) et facturation A4 avec lien Stripe.
- **Sécurité & QA vérifiées :** `11/11` tests de sécurité (isolation prompt injection, validation humaine anti-double exécution, garde `.env`), `6/6` tests E2E Playwright et rapport de benchmark.

---

## `v.2.0.3` — Version fondatrice (13/11/2026)
- Assistant IA desktop Tauri v2 + React + Express + serveurs MCP locaux.
- Mémoire persistante (`MEMOIRE_ALF.md`), bilinguisme FR/EN, synthèse vocale locale résiliente (`alf.safetensors`) et **Mode Démo autonome** sans clé API.
