# Alf — Changelog & Release Notes (`v2.3.5` → `v2.3.13`)

> **Date** : 1er janvier 2027  
> **Plateforme** : Windows x64 (Tauri v2 + sidecar Bun + React/TypeScript)  
> **Canal de mise à jour** : Cloudflare R2 (`alf-releases` / `latest.json` signé minisign)

---

## Résumé des versions

### `v2.3.13` — Voix naturelle française (normaliseur Pocket TTS)
- **Nouveau** : `server/french-tts-normalizer.ts` — convertit automatiquement les nombres, devises (`€`, `$`), pourcentages, heures (`17h30`), versions (`2.3.12`), ratios (`17/17`), unités (`Mo`, `Go`, `Ko`, `ms`, `px`, `1080×1350`) et symboles (`→`, `·`, `&`, `+`, `=`, `@`) en français parlé avant synthèse.
- **Nettoyage** : suppression automatique du Markdown, des blocs de code, URLs et emojis avant lecture vocale.
- **Intégration** : branché dans `POST /speak` (`server/index.ts`).

### `v2.3.12` — Streaming en direct & cohérence UI
- **Nouveau** : route SSE `POST /chat/stream` + `sendMessageStream` dans `server/orchestrator.ts` — affichage progressif des réponses mot par mot dans `src/App.tsx` (avec repli propre sur `/chat`).
- **Fix** : synchronisation du badge de version en haut à gauche (`src/components/Sidebar.tsx`).

### `v2.3.11` — Réparation Pocket TTS, UX épurée & mise à jour fiable
- **Fix critique (Pocket TTS)** : verrouillage de la dépendance transitive `--with "tokenizers<0.22"` lors du lancement de `uvx pocket-tts serve` (corrige `AttributeError: 'tokenizers.Tokenizer' object has no attribute 'get_vocab_size'`).
- **UX** :
  - Restauration de la liste verticale lisible des serveurs MCP dans `src/components/ActionPanel.tsx` (`max-h-[42vh]`) avec interrupteurs `ON` / `OFF`.
  - Nouvelle barre horizontale minimaliste (`40px`) pleine largeur en bas de l'application (`src/components/McpBottomBar.tsx`) : surélève les colonnes et annonce les mises à jour au centre sans décaler le haut de l'interface.
- **Fix (Updater Windows)** : boucle d'attente réelle dans `kill_alf_backend()` (`src-tauri/src/lib.rs`) pour attendre la libération effective du verrou fichier sur `alf-backend.exe` avant le lancement de l'installateur NSIS.

### `v2.3.10` — Barre horizontale pleine largeur (itérée en `2.3.11`)
- Introduction de `McpBottomBar.tsx` et nettoyage du panneau droit (`ActionPanel.tsx`).

### `v2.3.9` — Interrupteurs MCP ON/OFF & `prepare_for_update()`
- **Nouveau** : activation / désactivation à chaud des serveurs MCP (`POST /mcp/toggle`, `server/mcp-manager.ts`).
- **Persistance** : état mémorisé dans `%APPDATA%\Alf\data\mcp-prefs.json` — les serveurs désactivés ne sont plus démarrés au lancement (économie RAM/CPU).
- **Sécurité updater** : commande Tauri `prepare_for_update()` appelée avant `update.downloadAndInstall()`.

### `v2.3.8` — Accélération majeure de l'orchestrateur IA
- **Filtrage dynamique des outils MCP** (`selectRelevantTools` dans `server/orchestrator.ts`) : envoie uniquement les outils pertinents au mode actif et aux mots-clés du message au lieu des 150 schémas complets à chaque requête.
- **Routage intelligent du modèle** (`selectModelForTurn`) :
  - `gemini-3.5-flash-lite` (`ALF_FAST_MODEL`) pour les échanges simples/rapides.
  - `gemini-3.8-flash` (`ALF_PRO_MODEL`) pour les tâches multi-outils ou longues.

### `v2.3.7` — Arrêt propre du sidecar backend
- Ajout de `kill_alf_backend()` (`taskkill /F /T /IM alf-backend.exe`, silencieux) sur `WindowEvent::CloseRequested` et `RunEvent::Exit` / `ExitRequested` dans `src-tauri/src/lib.rs`.

### `v2.3.6` — Collecte de retours respectueuse de la vie privée
- **Nouveau** : `src/components/FeedbackModal.tsx` + bouton `Retour / Signaler un bug` dans `src/components/Sidebar.tsx`.
- **Backend** : Cloudflare Worker dédié `alf-feedback` + KV (`POST /feedback` public validé, `GET /feedback` protégé par `Bearer ADMIN_KEY`).
- N'envoie que `{ type, message, email?, version, platform }` — aucune conversation, clé API ou donnée locale.

### `v2.3.5` — Mises à jour automatiques signées, Planning Social & Studio Social
- **Auto-updater Tauri v2** : ajout de `tauri-plugin-updater` et `tauri-plugin-process` (`Cargo.toml`, `lib.rs`, `capabilities/default.json`, `tauri.conf.json`).
- **Signature & distribution** : `scripts/publish-update.mjs` publie l'installateur signé minisign et `latest.json` sur Cloudflare R2 (`alf-releases`).
- **Planning Social** (`src/components/SocialPlannerTab.tsx`) : ajout des boutons `Visuels` / `Créer les visuels` et `Programmer` / `Programmer IG`.
- **Écosystème compagnon** (packages externes) :
  - `pack-tfm-studio` (15 outils MCP), `pack-instagram-agent` (10 outils MCP).
  - `studio-social` : persistance disque par slide, polices importées dans le sélecteur, copier/coller de style visuel, export carrousel complet préfixé (`01-...png`), prompteur mobile, modale `Programmer` (upload R2 + légende IA `gemini-3.5-flash-lite` + validation humaine).
  - Cloudflare Worker `tfm-ig-scheduler` + Cron `* * * * *` + KV + R2 (`scheduled/` sans expiration 24h) pour la programmation Instagram différée (PC éteint).
- **Intégration `938912b`** : hot-reload MCP & boîtes mail (`S2`) + tiroir d'historique SQLite (`S3`).

---

## Fichiers modifiés / ajoutés dans ce repo

### Modifiés
- `package.json`, `package-lock.json`
- `server/index.ts`
- `server/mcp-manager.ts`
- `server/orchestrator.ts`
- `src/App.tsx`
- `src/components/ActionPanel.tsx`
- `src/components/Sidebar.tsx`
- `src/components/SocialPlannerTab.tsx`
- `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`
- `src-tauri/capabilities/default.json`
- `src-tauri/src/lib.rs`
- `src-tauri/tauri.conf.json`

### Ajoutés
- `scripts/publish-update.mjs`
- `server/french-tts-normalizer.ts`
- `src/components/FeedbackModal.tsx`
- `src/components/McpBottomBar.tsx`
- `src/components/UpdateBanner.tsx` (historique `v2.3.5`–`v2.3.10`, remplacé par la barre de pied de page en `v2.3.11`)

> ⚠️ **Avant de pousser en public** : ne pas commiter `MEMOIRE_ALF.md` s'il contient des notes personnelles, ni `.env` ou clés privées (`*.key`, `*.pem`).

---

## Texte prêt pour le commit GitHub

```text
feat: release Alf v2.3.13 (streaming, dynamic MCP routing, ON/OFF toggles, Pocket TTS fix & updater)

- feat(perf): dynamic MCP tool filtering by mode/keywords and fast/pro model routing (gemini-3.5-flash-lite / gemini-3.8-flash)
- feat(perf): SSE chat streaming via POST /chat/stream and live UI token rendering
- feat(mcp): hot ON/OFF toggles per MCP server persisted in mcp-prefs.json (POST /mcp/toggle)
- feat(tts): add French speech normalizer for numbers, currencies, times, versions, units & symbols before Pocket TTS
- fix(tts): pin tokenizers<0.22 when spawning uvx pocket-tts serve
- feat(updater): integrate Tauri v2 signed auto-updater via Cloudflare R2 (alf-releases) with scripts/publish-update.mjs
- fix(updater): add kill_alf_backend() with Windows lock wait-loop and prepare_for_update command
- feat(feedback): add privacy-respecting FeedbackModal connected to Cloudflare Worker alf-feedback
- feat(ui): minimal 40px full-width bottom status/update bar, restored vertical MCP list, synced version badges (2.3.13)
- feat(social): add Create Visuals & Schedule IG triggers directly from SocialPlannerTab
```

---

## Commandes pour le push vers un nouveau repo GitHub

```powershell
cd "D:\Documents\2026 - Web\2026.09_DEV_GEMINI\alf-2.0.1-hq"

# 1. Ajouter uniquement le code (en laissant MEMOIRE_ALF.md de côté)
git add package.json package-lock.json server/ src/ src-tauri/ scripts/publish-update.mjs RELEASE_NOTES_v2.3.13.md

# 2. Vérifier ce qui est prêt à être commité
git status

# 3. Commiter
git commit -m "feat: release Alf v2.3.13 (streaming, dynamic MCP routing, ON/OFF toggles, Pocket TTS fix & updater)"

# 4. Ajouter le nouveau remote GitHub et pousser
git remote add origin-new https://github.com/<TON-USER>/<NOUVEAU-REPO>.git
git branch -M main
git push -u origin-new main
```
