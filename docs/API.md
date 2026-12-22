# Alf Core — Orchestrator HTTP API Reference

The Alf backend (`server/index.ts`) exposes a local **Express 5** REST API bound strictly to **`127.0.0.1:3001`** (configurable via `ALF_PORT`).

- **Base URL**: `http://127.0.0.1:3001` (or `http://localhost:3001`)
- **Content-Type**: `application/json` (body size limit: `5mb`)
- **CORS Policy**: Strict allowlist — only requests with no `Origin` header (local CLI/tests) or origins on `localhost`, `127.0.0.1`, `[::1]`, or `tauri.localhost` over `http:`, `https:`, or `tauri:` receive `Access-Control-Allow-Origin`.
- **RBAC Enforcement**: When offline team profiles (`server/profiles.ts`) are initialized, admin-only endpoints (such as `POST /api-key` or `/profiles/sub`) enforce role checks and return `403 Forbidden` if denied.
- **Demo Mode**: If `GEMINI_API_KEY` is absent (and `llmProvider === "gemini"`) or `forceDemoMode` is toggled on, chat, CRM, and reporting endpoints serve deterministic Demo Mode responses without calling external APIs.

---

## 1. System, Hardware Telemetry & Hybrid LLM

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /status` | Live health, MCP server list, tool count, API key presence, Demo Mode & active LLM provider | — | `{ servers, totalTools, hasApiKey, demoMode, llmProvider, localBaseUrl, localModel }` |
| `GET /system/hardware` | Local CPU, RAM, GPU & VRAM telemetry (`nvidia-smi` / Windows WMI) + quantization tier recommendation | `?refresh=1` (bypass 30s cache) | `{ platform, cpuModel, cpuCores, ramTotalGb, ramFreeGb, gpuName, vramGb, tier, recommendation, detectedAt }` |
| `GET /llm/config` | Current LLM provider config + live probe of local LLM server (`/api/tags` or `/v1/models`) | `?baseUrl=http://localhost:11434` | `{ provider, demoMode, hasGeminiKey, localBaseUrl, localModel, probe }` |
| `POST /llm/config` | Switch between Cloud Gemini and Local AI (`Ollama`, `LM Studio`, `vLLM`, `llama.cpp`) | `{ provider: "gemini"\|"local", localBaseUrl?, localModel? }` | `{ ok, provider, localBaseUrl, localModel, demoMode, probe }` |
| `POST /toggle-demo` | Manually enable, disable, or toggle standalone Demo Mode | `{ demo?: boolean }` | `{ demoMode }` |
| `POST /api-key` | Hot-reload `GEMINI_API_KEY` in memory and re-instantiate `Orchestrator` (RBAC `settings` gated) | `{ apiKey: string }` | `{ ok: true }` (`400` if blank, `403` if RBAC denied) |
| `GET /system/autostart` | Check Windows Startup shortcut status | — | `{ enabled, targetExists, targetPath, shortcutPath }` |
| `POST /system/autostart` | Create or remove Windows Startup `.lnk` shortcut | `{ enabled: boolean }` | `{ ok, enabled, shortcutPath }` |
| `POST /system/open-url` | Open an `http(s)` URL in the OS default browser (bypasses WebView2 `window.open` block) | `{ url: string }` | `{ ok: true }` (`400` on non-`http(s)` protocols like `file://`, `javascript:`, `cmd://`) |
| `POST /system/open-folder` | Open an allowlisted local workspace folder in Windows Explorer | `{ path: string }` | `{ ok: true, path }` (`403` outside allowed roots) |

### Quick Examples

```bash
# Check backend status & connected MCP servers
curl -s http://127.0.0.1:3001/status

# Force-refresh GPU/VRAM hardware diagnostics
curl -s "http://127.0.0.1:3001/system/hardware?refresh=1"

# Switch to local Ollama instance
curl -s -X POST http://127.0.0.1:3001/llm/config \
  -H "Content-Type: application/json" \
  -d '{"provider":"local","localBaseUrl":"http://localhost:11434","localModel":"qwen2.5:14b"}'
```

---

## 2. Chat, Pending Actions, Voice & Conversations

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `POST /chat` | Send a prompt to the active orchestrator (Cloud Gemini, Local AI, or Demo Mode) and persist the turn in SQLite | `{ prompt: string, conversationId?: string, mode?: string }` | `ChatResponse { conversationId, mode, response, actions[], pendingActions?[], error? }` |
| `POST /reset` | Clear in-memory LLM session state for a conversation | `{ conversationId: string }` | `{ ok: true }` |
| `POST /execute-action` | Execute a human-approved (and optionally edited) `PendingAction` with anti-double-execution lock | `{ toolName, args, pendingId?, conversationId? }` | `{ result, alreadyExecuted }` |
| `POST /reject-action` | Cancel a `PendingAction` and sync the rejection back into the LLM session | `{ pendingId: string, conversationId?, reason? }` | `{ ok: true }` (`400` if `pendingId` missing) |
| `POST /transcribe` | Transcribe base64 audio to French text via Gemini (`gemini-3.5-transcribe`) | `{ audio: string, mimeType: string }` | `{ text }` |
| `POST /speak` | Synthesize speech via local Pocket TTS (`127.0.0.1:8000`) with voice selection | `{ text: string, voice?: string }` | Binary `audio/wav` stream (`503 { fallback: "browser" }` if Pocket TTS is unavailable) |
| `GET /conversations` | List stored conversation threads from SQLite (`conversations.db`) | `?limit=50` (1–200) | `{ conversations: StoredConversationSummary[] }` |
| `GET /conversations/:id` | Fetch full message history of a stored conversation | `:id` | `{ id, title, dossier, mode, messages[] }` (`404` if not found) |
| `DELETE /conversations/:id` | Permanently delete a conversation and its messages | `:id` | `{ ok: boolean }` |

### Quick Examples

```bash
# Send a chat turn in Dev mode
curl -s -X POST http://127.0.0.1:3001/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"List the files in ./src","mode":"dev"}'

# Approve a pending action from the right-hand Action Panel
curl -s -X POST http://127.0.0.1:3001/execute-action \
  -H "Content-Type: application/json" \
  -d '{"toolName":"ecrire_fichier","args":{"chemin":"notes.txt","contenu":"Hello"},"pendingId":"<uuid>","conversationId":"<cid>"}'

# Reject a pending action
curl -s -X POST http://127.0.0.1:3001/reject-action \
  -H "Content-Type: application/json" \
  -d '{"pendingId":"<uuid>","conversationId":"<cid>","reason":"Cancelled by user"}'
```

---

## 3. Tools, Plugins, Modes, Personas & Persistent Memory

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /tools` | List all loaded MCP tools globally and grouped by domain | — | `{ all: ToolDefinition[], byDomain: Record<string, ToolDefinition[]> }` |
| `GET /plugins` | List auto-discovered external plugins from `%APPDATA%\Alf\plugins` | — | `{ plugins: LoadedPluginManifest[] }` |
| `GET /modes` | List available cognitive modes and personas (built-in + custom) | — | `{ modes: [...] }` |
| `GET /personas` | List editable personas (built-in overrides + custom personas) | — | `{ personas: [...] }` |
| `POST /personas` | Create a new custom persona or override a built-in persona (`personas.json`) | `{ id?, label, description?, systemPrompt }` | `{ ok: true, persona, modes }` |
| `DELETE /personas/:id` | Delete a custom persona (or revert a built-in override to default) | `:id` | `{ ok: boolean, modes }` |
| `GET /memory` | Read active persistent memory file (`MEMOIRE_ALF.md` or active member's memory) | — | `{ memory: string }` |
| `POST /memory` | Overwrite persistent memory and reset active LLM sessions so changes apply immediately | `{ memory: string }` | `{ ok: true }` (`400` if non-string) |
| `POST /memory/append` | Append a deduplicated dated bullet to a specific memory section | `{ note: string, categorie?: "journal"\|"directives"\|"ecosysteme"\|"jalons" }` | `{ ok, duplicate, entry, path, memory }` |

---

## 4. Settings, Multi-CMS Sites, Mail & Third-Party MCP Extensions

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /settings/sites` | List configured CMS sites (secrets masked) + `SUPPORTED_CMS_CATALOG` | — | `{ sites[], catalog[] }` |
| `POST /settings/sites` | Add or update a CMS connection (`wordpress`, `wix`, `sanity`, `static-markdown`) | Site config payload | `{ ok, site, sites[] }` (SSRF-validated) |
| `DELETE /settings/sites/:id` | Remove a stored CMS connection | `:id` | `{ ok, sites[] }` |
| `POST /settings/sites/test` | Run live connection test against a CMS entry (without persisting) | Site config payload | `{ ok, detail, status? }` |
| `GET /settings/mail` | List local IMAP/SMTP account configurations (passwords masked) | — | `{ accounts[] }` |
| `POST /settings/mail` | Create or update a local IMAP/SMTP account | Account config payload | `{ ok, account, accounts[] }` |
| `DELETE /settings/mail/:id` | Delete a local IMAP/SMTP account | `:id` | `{ ok, accounts[] }` |
| `GET /settings/mcp-extensions` | List user-registered third-party MCP servers | — | `{ servers[] }` |
| `POST /settings/mcp-extensions` | Register a third-party MCP server (blocks reserved Core/Pro IDs & paths) | `{ id, command, args, description?, require_validation? }` | `{ ok, server }` (`403` if reserved ID/path) |
| `DELETE /settings/mcp-extensions/:id` | Remove a user-registered third-party MCP server | `:id` | `{ ok: boolean }` |

---

## 5. Google Workspace OAuth 2.0

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /google/status` | Check OAuth credentials and token status for Drive/Sheets/Docs | — | `GoogleWorkspaceStatus` |
| `GET /google/oauth/url` | Generate Google OAuth 2.0 consent URL | — | `{ authUrl: string }` |
| `GET /google/oauth/callback` | OAuth 2.0 redirect handler; exchanges auth code for local token | `?code=...` | HTML confirmation page |

---

## 6. CRM, Prospection & Autonomous Social Radar

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /crm/overview` | Full local SQLite CRM overview (prospects, active dossiers, follow-ups, KPIs) | — | `CrmOverview` (Demo data in Demo Mode) |
| `POST /crm/sync-imap` | Scan IMAP Sent & Inbox to update prospect statuses (`DRAFTED → SENT → REPLIED`) | `{ compte?: string, days_back?: number }` | `{ checked_prospects, sent_detected[], replies_detected[] }` |
| `POST /crm/prospect` | Create or update a prospect inline (`pipeline.db` or demo store) | Prospect fields | `{ action, prospect }` |
| `POST /crm/dossier` | Create or update an active client dossier inline | Dossier fields | `{ action, dossier }` |
| `GET /crm/prospection-config` | Load all outreach targeting profiles and the active profile | — | `{ config, activeProfileId, profiles[] }` |
| `PUT /crm/prospection-config` | Create or update an outreach targeting profile | `Partial<ProspectionConfig>` | `{ ok, config, activeProfileId, profiles[] }` |
| `POST /crm/prospection-config/active` | Switch active outreach targeting profile | `{ id: string }` | `{ ok, config, activeProfileId, profiles[] }` |
| `DELETE /crm/prospection-config/:id` | Delete an outreach targeting profile | `:id` | `{ ok, config, activeProfileId, profiles[] }` |
| `POST /crm/prospection-analyze` | Analyze outreach target config using Local AI (Ollama / LM Studio / Colab tunnel) | `Partial<ProspectionConfig>` | `{ ok, provider, model, analysis }` |
| `GET /crm/prospect-links` | Read stored Instagram/Facebook social URLs mapped by prospect ID | — | `{ links: Record<string, ProspectSocialLinks> }` |
| `PUT /crm/prospect-links/:id` | Save Instagram/Facebook social URLs for a prospect | `{ instagramUrl?, facebookUrl? }` | `{ ok, links }` |
| `GET /radar/status` | Status of the autonomous daily Social Radar | — | `RadarStatus` |
| `GET /radar/signals` | List detected social radar signals filtered by status | `?status=NEW\|QUALIFIED\|DISMISSED\|ALL` | `{ signals: SocialSignalRecord[] }` |
| `POST /radar/run` | Trigger a Social Radar scan on demand | `{ segment?: "ALL"\|"musique"\|"tpe_artisan", only_if_not_run_today?: boolean }` | `{ ok, new_signals, new_prospects, summary }` |
| `POST /radar/signals/:id/dismiss` | Mark a social radar signal as `DISMISSED` | `:id` | `{ ok: true }` |

---

## 7. Client Hub, Reporting, A4 Invoicing & Social Planner

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /reports/list` | List generated SVG HTML/PDF analytics dashboards | — | `{ reports[] }` |
| `GET /reports/view/:id` | Serve a generated analytics dashboard HTML page for preview/print | `:id` (`9901` in Demo Mode) | `text/html` |
| `GET /reporting/clients` | List client workspaces, pending CSV counts, billing status, invoices, and agency billing profile | — | `{ clients_root, agency_billing, clients[] }` |
| `POST /reporting/clients` | Create or update a client profile (semantic field, templates, billing settings, optional folder creation) | `Partial<ReportingClientItem> & { display_name, create_folder? }` | `{ ok, client }` |
| `POST /reporting/clients/:folder/archive` | Archive or unarchive a client workspace without deleting files on disk | `{ archived: boolean }` | `{ ok, client }` |
| `POST /reporting/agency-billing` | Save issuer legal/billing settings (`agency_billing_profile.json`) | `Partial<AgencyBillingProfile>` | `{ ok, agency_billing }` |
| `POST /reporting/clients/invoice` | Generate sequential A4 HTML invoice in centralized `02_Factures/<NN_CLIENT>/<YEAR>/` | `{ folder_name, period, custom_amount_ht?, custom_service_label? }` | `{ ok, invoice_number, filename, file_path, preview_url, amount_ht, vat_amount, amount_ttc, period }` |
| `GET /reporting/invoice/view` | Serve an invoice `.html` or `.pdf` with strict path-traversal protection | `?file=<path>` (or `?demo=1`) | `text/html` or `application/pdf` |
| `GET /social-planner/clients/:folder/plan` | Load a client's multi-network social plan (`<ClientFolder>/SOCIAL_PLANNER/plan.json`) | `:folder` | `{ plan, planPath }` |
| `POST /social-planner/clients/:folder/generate` | Generate a batch of social post drafts from topics & cadence | `{ topics?, startDate?, cadenceDays?, replaceExisting? }` | `{ plan, createdCount }` |
| `POST /social-planner/clients/:folder/posts` | Create or update a single social post | `Partial<SocialPost>` | `{ plan, post }` |
| `DELETE /social-planner/clients/:folder/posts/:id` | Delete a post from the client's social plan | `:folder`, `:id` | `{ plan }` |
| `POST /social-planner/clients/:folder/import-csv` | Import past posts & stats from Meta Business Suite, TikTok, LinkedIn, or Alf CSVs | `{ csv, defaultNetwork?, defaultStatus? }` | `{ plan, imported, updated, skipped, total }` |
| `GET /social-planner/clients/:folder/export` | Export client social plan as CSV or Markdown | `?format=csv\|md` | File download (`text/csv` or `text/markdown`) |

---

## 8. Press Relations 360° Studio

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /press/store` | Load full press database (contacts across 21 media categories + campaigns) | — | `PressStore { contacts[], campaigns[] }` |
| `POST /press/contacts` | Create or update a press contact | `Partial<PressContact>` | `PressStore` |
| `POST /press/contacts/import-csv` | Bulk-import & deduplicate 8-column press contact CSV | `{ csv: string }` | `{ imported, updated, skipped, total, store }` |
| `GET /press/contacts/export-csv` | Export press contacts database to CSV | — | `text/csv` |
| `DELETE /press/contacts/:id` | Delete a press contact | `:id` | `PressStore` |
| `POST /press/campaigns` | Create or update a PR campaign (`musique`, `tournee`, `festival`, `corporate`) | `Partial<PressCampaign>` | `{ store, campaign }` |
| `DELETE /press/campaigns/:id` | Delete a PR campaign | `:id` | `PressStore` |
| `POST /press/campaigns/:id/deliverables` | Generate a template deliverable (`communique`, `epk`, `bio`, `pitch`) | `{ kind, templateType? }` | `{ store, deliverable }` |
| `POST /press/audit` | Run deterministic `/100` PR quality audit (5W + numbers, superlatives, visual block, format) | `{ text: string, kind }` | `PressAuditResult { score, wordCount, lineCount, warnings[], okChecks[] }` |
| `GET /press/campaigns/:id/export` | Export Barcelona Declaration & GEO PR report in Markdown (6 sections) | `:id` | `text/markdown` |
| `GET /press/campaigns/:id/export-html` | Export *Scène & Lumière* printable A4/PDF PR report HTML | `:id` | `text/html` |
| `GET /press/campaigns/:id/deliverables/:delId/export-html` | Export single deliverable (Press Release, EPK, Bio, Pitch) as A4/PDF HTML | `:id`, `:delId` | `text/html` |
| `GET /press/campaigns/:id/retro-html` | Export editable Gantt retroplanning board in landscape HTML/PDF | `:id` | `text/html` |
| `GET /press/campaigns/:id/tracking-csv` | Export 16-column campaign follow-up tracking table as CSV | `:id` | `text/csv` |
| `GET /press/email/accounts` | List configured press email accounts (`thefrenchmiller`, `wearerockmetal`, `yahoo`) | — | `{ accounts: PressEmailAccountInfo[] }` |
| `POST /press/campaigns/:id/email-batch` | Send a paced HTML/text PR emailing batch (IMAP Drafts or 1.5s-paced SMTP) | `{ contactIds[], account, mode, subjectTemplate, bodyTemplate, emailConfig?, sendStage?, ccSecondaryEmails?, markAsFollowup? }` | `{ ok, sent, failed, skipped, results[], store }` |

---

## 9. Offline Team Profiles, PINs & RBAC

| Method & Route | Role | Query / Body | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /profiles` | Load active profile, team roster (PIN hashes omitted), brand charter & module list | — | `ProfilesState` |
| `POST /profiles/init-owner` | Initialize the first `admin` (Owner) profile with a `scrypt`-hashed PIN | `{ display_name, organization?, job_title?, pin }` | `{ ok, profile, state }` |
| `POST /profiles/switch` | Switch active local user (verifies PIN if set) and reset LLM sessions | `{ profileId, pin? }` | `{ ok, profile, state }` (`403` on wrong PIN) |
| `POST /profiles/sub` | Create a `manager` or `member` sub-profile (requires `admin` PIN) | `{ actorProfileId, actorPin, profile: { display_name, role, allowed_modules, ... } }` | `{ ok, profile, state }` |
| `PATCH /profiles/:id/permissions` | Update a sub-profile's role, module allowlist, sensitive tool grants, or PIN (requires `admin` PIN) | `{ actorProfileId, actorPin, patch }` | `{ ok, profile, state }` |
| `DELETE /profiles/:id` | Delete a sub-profile (requires `admin` PIN) | `{ actorProfileId, actorPin }` | `{ ok, state }` |
| `PATCH /profiles/me` | Update own display name, job title, PIN, or personal AI writing persona | `{ profileId, pin?, patch }` | `{ ok, profile, state }` |
| `PATCH /profiles/brand` | Update shared organization brand charter injected into all team prompts (requires `admin` PIN) | `{ actorProfileId, actorPin, brand }` | `{ ok, organization_brand, state }` |
