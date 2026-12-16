# Changelog — Alf (`alf-ai-assistant`)

Historique chronologique complet des évolutions d'Alf pour chaque tag et release.  
Pour télécharger la version actuelle, rendez-vous sur **[Alf v2.3.2 (Latest)](https://github.com/TheFrenchMiller/alf-ai-assistant/releases/latest)**.

---

## `v2.3.2` — Charte RP « Scène & Lumière » & Aperçu Communiqué A4/PDF (16/12/2026)
*Évolutions depuis `v2.3.1` :*
- **Charte graphique officielle « Scène & Lumière » (*The French Miller*) :** bandeau sombre `#111111`, logo doré `logo_gold.png` embarqué hors-ligne, filet Or Lumière `#D4AF37`, titres `#181818`, accents Ambre `#B8860B`, corps `#2D2D2D` et encadrés `#F7F5F0`.
- **Aperçu imprimable A4 / PDF des livrables RP :** nouveau bouton **`Aperçu A4 / PDF`** dans *Relations Presse → Livrables* pour exporter en 1 page A4 chaque communiqué, EPK, biographie ou pitch.
- **Bilan RP, Emailing HTML & Rétroplanning harmonisés :** exports HTML/PDF du Bilan RP (6 sections distinctes, veille & modération SLA `< 48h / < 12h / < 1h`, Déclaration de Barcelone & GEO), emails HTML et rétroplannings alignés *Scène & Lumière* avec logo agence par défaut.
- **Audit RP étendu :** contrôle automatique du repère chiffré (**5W + Combien**), du bloc **Visuels JPEG (Print & Web)** et des consignes de format.

---

## `v2.3.1` — Planning Social (Période & Stats) & Prospection Complète (16/12/2026)
*Évolutions depuis `v2.3.0` :*
- **Planning Social · Période & Statistiques :** sélection personnalisée (`Date de début` / `Date de fin`) avec préréglages rapides (`Tout`, `30 j`, `Ce mois`, `Mois dernier`, `Cette année`) et affichage des statistiques issues des CSV (vues, portée, likes, commentaires, partages, sauvegardes).
- **Prospection & CRM fiabilisés :**
  - Extraction (JSON-LD `sameAs`, HTML nettoyé sans `utm_*` ni boutons de partage) et stockage dédié (`instagram_url`, `facebook_url`) dans `pipeline.db`, reliés aux boutons cliquables du CRM.
  - Détection téléphone multi-pages (`accueil`, `/contact`, `/mentions-legales`) et mention explicite **`Indisponible`** lorsqu'aucun numéro n'est publié.
  - Bouton **`Enrichir`** en 1 clic et prompt **`Brouillon`** enrichi pour compléter les fiches avant rédaction.
  - **CTA adaptatif intelligent :** arbitrage entre une **visio découverte gratuite de 30 minutes** et un **simple coup de téléphone informel dans la semaine**.

---

## `v2.3.0` — Comptes Équipe (RBAC), Rétroplanning Gantt, Emailing HTML & Import Social CSV (16/12/2026)
*Évolutions depuis `v2.2.3` :*
- **Comptes, Équipe, PIN & RBAC 100 % hors-ligne :** 3 rôles (`Dirigeant`, `Responsable`, `Collaborateur`), codes PIN hachés en `scrypt`, contrôle d'accès par module/outil, mémoire IA isolée par utilisateur (`MEMOIRE_ALF.md` / `MEMOIRE_prof_*.md`) et Charte Entreprise injectée.
- **Rétroplanning Stratégique Gantt 100 % éditable :** phases colorées, colonnes temporelles modifiables, jalons `◆`, logos agence/client et export **PDF / HTML Paysage**.
- **Dashboard Suivi RP 16 colonnes & Emailing HTML :** suivi complet (`P1/P2/P3`, relances `R1/R2`, alertes `J+7`), studio `Config_Campagne` HTML multipart responsive (Brouillons Thunderbird ou SMTP cadencé 1,5 s).
- **Planning Social :** import CSV des publications passées (Meta Business Suite IG/FB, TikTok, LinkedIn, Alf), archivage des clients inactifs sans suppression disque, et correctif d'encodage UTF-8.

---

## `v2.2.3` — Studio Relations Presse 21 Catégories, Festival & Bilan Barcelone (16/12/2026)
*Évolutions depuis `v2.2.2` :*
- **Base presse 21 catégories / cercles médias :** import/export CSV 8 colonnes avec détection d'en-tête, dédoublonnage et gestion multi-emails (`À` + `Cc`).
- **Mode campagne Festival** (rétroplanning dédié + communiqué accréditations).
- **Retombées (*Tear Sheets*) & Bilan RP Déclaration de Barcelone :** messages clés (`M1`/`M2`/`M3`), reprise des visuels officiels, statistiques digitales, empreinte IA (**GEO**), exports **Markdown** 6 sections et **Rapport HTML / PDF**.
- Intégration emailing IMAP/SMTP directe dans le module Relations Presse.

---

## `v2.2.2` — Espace Relations Presse, Multi-Profils Prospection & Sync IMAP Auto (16/12/2026)
*Évolutions depuis `v2.2.1` :*
- **Nouvel espace plein écran `Relations Presse` :** campagnes Sortie Musicale / Tournée / Corporate, rétroplanning automatique (`J-120` à `J+30`), gabarits Communiqué / EPK / Bio 3e personne / Pitch court, et audit qualité RP (`/100`).
- **Profils de prospection multiples :** sauvegarde, bascule et suppression de préréglages dans *Pilotage Prospection → Paramètres & Cibles*.
- **Synchronisation IMAP silencieuse automatique :** mise à jour auto des statuts d'envoi (`NEW`/`DRAFTED` → `SENT`) et détection des réponses prospects à l'ouverture du CRM.

---

## `v2.2.1` — Design System Unifié, Espaces Plein Écran, Planning Social & Prospection IA (16/12/2026)
*Évolutions depuis `v2.2.0` :*
- **Design System unifié Dark & Light (WCAG AA) :** variables CSS sémantiques, icônes SVG 16px, `:focus-visible` et sélecteur typographique (**Agency / Client** vs **Cockpit / Tech**).
- **Espaces centraux plein écran :** navigation directe entre *Chat Alf*, *Client & Communication · Pilotage Digital*, *Pilotage Prospection* et *Colab Offload*.
- **Planning Social multi-réseaux :** calendriers Instagram, Facebook, LinkedIn et TikTok (vues Cartes, Kanban, Tableau, édition et exports CSV/MD).
- **Personas éditables & Prospection ciblée :** édition des personas existants, nouvel onglet *Paramètres & Cibles* avec analyse IA locale, boutons directs **Site / Instagram / Facebook**, et retrait des mentions ASUS Challenge.

---

## `v2.2.0` — Plugins MCP, Personas Personnalisables, Paramètres 6 Onglets & SQLite (12/12/2026)
*Évolutions depuis `v2.1.1` :*
- **Architecture plugins MCP extensible (`plugin.json`) :** découverte auto dans `%APPDATA%\Alf\plugins` (avec support jonctions NTFS) et micro-hooks de sécurité dynamiques.
- **Panneau MCP repliable** par groupes (*Core*, *Packs Pro*, *Extensions*).
- **Mémoire persistante en 4 onglets** (*Identité & Voix*, *Directives*, *Écosystème*, *Journal*) + édition Markdown.
- **Personas IA personnalisables** + **Centre de Paramètres à 6 onglets** (mode clair/sombre natif, multi-sites WordPress, config Mail/Drive & MCP).
- **Persistance SQLite des conversations**, factures centralisées dans `00_AGENCE_&_ADMIN/02_Factures` et retry réseau automatique.

---

## `v2.1.1` — IA Locale Hybride, Studio 3 Colonnes FR/EN, Voix 6,79× & Sécurité QA (06/12/2026)
*Évolutions depuis `v2.1.0` :*
- **Moteur IA local hybride & télémétrie GPU/VRAM :** détection `nvidia-smi` / WMI et bascule 1 clic entre Gemini, `Ollama`, `LM Studio` et `vLLM`.
- **Interface Studio 3 colonnes (`FR | EN`) :** inspecteur d'outils par domaine, avatars, démarrage Windows.
- **Voix neurale 6,79× plus rapide :** streaming phrase par phrase sur Pocket TTS (8 voix + mode OS `0 ms`).
- **Mémoire active (`memoriser_note`) & édition CRM inline** + suite sécurité `11/11` et E2E Playwright `6/6`.

---

## `v2.1.0` — Sandbox Sécurité, 8 Serveurs MCP, Hub Client & Facturation A4 (06/12/2026)
*Évolutions depuis `v.2.0.3` :*
- **Isolation Prompt Injection & Validation Humaine** sur les actions sensibles.
- **Orchestration de 8 serveurs MCP** (Email, Analytics CSV/Vision, Google Workspace, Prospection SQLite, WordPress, Dev/Websearch).
- **Hub Client & Reporting Zéro-API** (`mcp-analytics`) + **Facturation A4 HTML/PDF** avec lien Stripe et Mode Démo autonome.

---

## `v.2.0.3` — Version fondatrice (13/11/2026)
- Assistant IA desktop Tauri v2 + React + Express + MCP locaux.
- Mémoire persistante (`MEMOIRE_ALF.md`), bilinguisme FR/EN, synthèse vocale locale résiliente (`alf.safetensors`) et Mode Démo.
