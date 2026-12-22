# Alf Core — MCP Servers & Zero-Fork Plugin Authoring Guide

Alf's capabilities are powered by the **Model Context Protocol (MCP)** over local `stdio` JSON-RPC child processes managed by [`server/mcp-manager.ts`](../server/mcp-manager.ts) and [`server/plugins-loader.ts`](../server/plugins-loader.ts).

This guide documents:
1. How Alf loads and communicates with MCP servers.
2. The complete catalog of **8 Core MCP servers** (plus the built-in `memoriser_note` tool).
3. How to build, secure, and install a **zero-fork third-party or community plugin** using `plugin.json`.

---

## 1. How MCP Discovery & Execution Work

At startup, `McpManager` (`server/mcp-manager.ts`) loads servers from two sources:

1. **Core Configuration (`server/mcp.config.json`)**:
   - Path resolution priority: constructor arg → `ALF_MCP_CONFIG_PATH` env var (used by the compiled desktop sidecar) → `server/mcp.config.json` (dev mode).
   - `${ENV_VAR}` placeholders in `args` and `env` are automatically substituted from `process.env` (loaded via `ALF_ENV_PATH` or `../mcp-servers/.env`).
   - Relative paths (`./`, `../`) resolve against `MCP_SERVERS_DIR` when running as a packaged sidecar, or against `server/` in dev mode.
2. **Zero-Fork Auto-Discovery (`server/plugins-loader.ts`)**:
   - Scans `%APPDATA%\Alf\plugins\*\plugin.json` (or `ALF_PLUGINS_DIR` if set).
   - Resolves symlinks and Windows **NTFS junctions** via `fs.realpathSync()` so plugins can live in any local repo without copying files.
   - Dynamically registers each plugin's `security.requiresValidation` and `security.untrustedOutput` tool lists into `server/security.ts`.
   - Classifies every server into a collapsible UI group (`ActionPanel.tsx`): `core`, `pro`, `community`, or `extension`.

Each server is spawned over `StdioClientTransport` (`@modelcontextprotocol/sdk`), queried via `listTools()`, indexed in `toolsIndex`, and invoked with a **10-minute (`600,000 ms`) timeout** to accommodate heavy local workflows (batch transcriptions, Blender renders, large CSV imports).

---

## 2. Out-of-the-Box vs. Configuration Required

Not all 8 Core MCP servers share the same prerequisites. Some tools work **immediately with zero external accounts**, while others require API keys, OAuth 2.0 credentials, or third-party account settings:

| Component / MCP Server | Availability | Required Credentials / External Dependencies | Network Scope |
| :--- | :--- | :--- | :--- |
| **Built-in workspaces & `memoriser_note`** *(Demo Mode, Memory, SQLite Conversations, Press Relations, Social Planner, A4 Invoicing, Team RBAC)* | ✅ **Ready out of the box** | None (0 external keys) | 100% Local |
| **`dev`** (`mcp-dev.js`) | ✅ **Mostly ready out of the box** | Local filesystem (`lister_*`, `lire_fichier`, `ecrire_fichier`, `lire_pdf`) works locally (`DEV_ROOT_PATH` optional). `analyser_image` requires `GEMINI_API_KEY`. | Local *(remote Gemini only for `analyser_image`)* |
| **`analytics`** (`mcp-analytics.js`) | ✅ **Mostly ready out of the box** | CSV/folder import, SQLite `analytics.db`, and HTML/PDF SVG dashboards work 100% locally. `analytics_import_screenshot` requires `GEMINI_API_KEY`; Google Sheet/Doc sync requires `google-workspace` OAuth. | Local *(optional Gemini Vision / Google Workspace)* |
| **`prospection`** (`mcp-prospection.js`) | ⚠️ **Partial out of the box** | Local SQLite CRM (`pipeline.db`), dossiers, follow-ups, and briefings work offline. Website scraping (`analyze_prospect*`) needs internet; `run_social_radar` requires `BRAVE_API_KEY`; `create_imap_draft` / `sync_imap_activity` require IMAP credentials. | Local SQLite + optional HTTP / Brave / IMAP |
| **`websearch`** (`@modelcontextprotocol/server-brave-search`) | 🔑 **Requires API key** | `BRAVE_API_KEY` + `npx` access | Remote (Brave Search API) |
| **`email`** (`mcp-email.js`) | 🔑 **Requires account config** | IMAP/SMTP host, user & password/app-password (via `.env` or `⚙ Paramètres → Mail & Drive`) | Remote (IMAP/SMTP) |
| **`wordpress`** (`mcp-wordpress.js`) | 🔑 **Requires site credentials** | WordPress site URL, username & Application Password (via `.env` or `⚙ Paramètres → Sites Web`) | Remote (WordPress REST API) |
| **`instagram`** (`mcp-instagram.js`) | 🔑 **Requires Meta Graph token** | Meta/Instagram Graph API access token & account IDs in `.env` | Remote (Meta Graph API) |
| **`google-workspace`** (`mcp-google-workspace.js`) | 🔑 **Requires OAuth 2.0 setup** | Google Cloud Desktop OAuth client `credentials.json` (`GOOGLE_CREDENTIALS_PATH`) + 1-click browser consent (`GET /google/oauth/url` → `GOOGLE_TOKEN_PATH`) | Remote (Google Drive / Sheets / Docs APIs) |

> **LLM Reasoning Prerequisite**: To leave standalone **Demo Mode**, configure either **`GEMINI_API_KEY`** (Cloud Gemini API) **or** a local OpenAI-compatible server (**`Ollama`**, **`LM Studio`**, or **`vLLM`**) in `⚙ Paramètres → IA & Voix`.

---

## 3. Core MCP Servers Catalog

In addition to the built-in memory tool **`memoriser_note`** (handled natively in `server/memory.ts` across both Cloud and Local AI modes), Alf Core ships with **8 Core MCP servers** exposing **67 Core MCP tools** in total (`5 + 4 + 6 + 2 + 9 + 19 + 11 + 11 = 67`, or **68** including `memoriser_note`).

> **Why tool counts can differ in screenshots or test logs**: The number shown in `/status` reflects only the MCP servers currently connected on that machine **plus** any optional plugins discovered in `%APPDATA%\Alf\plugins\*`:
> - **`67` Core MCP tools** (+ `1` built-in `memoriser_note` = **`68`**) when all 8 Core MCP servers are connected.
> - **`57` tools** in the Demo Mode Studio screenshot (`alf-v2.3.2-studio.png`): Core MCP servers were disabled and **7 auto-discovered external plugins** were active (`5` Pro packs = `45` tools + `2` Community plugins = `12` tools).
> - **`124` MCP tools** in [`evals/PROMPTFOO_REPORT.md`](../evals/PROMPTFOO_REPORT.md): all **8 Core MCP servers (`67` tools)** + those same **7 external plugins (`57` tools)** (plus `memoriser_note`).

### 1. `email` (`mcp-email.js`) — Domains: `messagerie`, `communication`
Multi-account IMAP/SMTP connector (`thefrenchmiller`, `wearerockmetal`, `yahoo`) with TLS verification and press-kit extraction.
- **Tools (5)**: `lister_emails_non_lus`, `chercher_emails`, `lire_email_complet`, `extraire_kit_presse_email`, `envoyer_email`
- **Security**:
  - `requiresValidation`: `envoyer_email`
  - `untrustedOutput`: `lister_emails_non_lus`, `chercher_emails`, `lire_email_complet`, `extraire_kit_presse_email`

### 2. `instagram` (`mcp-instagram.js`) — Domain: `reseaux-sociaux`
Instagram Graph API profile, posts, insights, and business discovery.
- **Tools (4)**: `instagram_get_profile`, `instagram_get_recent_posts`, `instagram_get_insights`, `instagram_inspect_business_account`
- **Security**:
  - `untrustedOutput`: `instagram_get_profile`, `instagram_get_recent_posts`, `instagram_inspect_business_account`

### 3. `dev` (`mcp-dev.js`) — Domains: `code`, `fichiers`
Sandboxed local workspace navigation, file read/write, PDF extraction, and Gemini Vision image inspection.
- **Tools (6)**: `lister_dossier`, `lister_recursif`, `lire_fichier`, `ecrire_fichier`, `analyser_image`, `lire_pdf`
- **Environment**: `DEV_ROOT_PATH`, `TFM_WORKSPACE_PATH`, `GEMINI_API_KEY` (for `analyser_image`).
- **Security**:
  - `requiresValidation`: `ecrire_fichier`
  - `untrustedOutput`: `lire_pdf`
  - OS-level directory jailing (`ALLOWED_ROOTS`) and strict secret-file blocklist (`.env`, `*.pem`, `*.key`, `credentials.json`, `token.json`).

### 4. `websearch` (`@modelcontextprotocol/server-brave-search`) — Domains: `recherche`, `web`
Real-time web and local search via Brave Search API.
- **Tools (2)**: `brave_web_search`, `brave_local_search`
- **Environment**: `BRAVE_API_KEY`
- **Security**:
  - `untrustedOutput`: `brave_web_search`, `brave_local_search`

### 5. `wordpress` (`mcp-wordpress.js`) — Domains: `wordpress`, `redaction`
WordPress REST API draft creation, editing, media upload, and Yoast SEO metadata.
- **Tools (9)**: `wp_lister_articles`, `wp_lire_article`, `wp_chercher_articles`, `wp_uploader_media`, `preparer_article_avec_images`, `wp_creer_brouillon`, `wp_modifier_article`, `wp_definir_yoast`, `wp_lister_categories`
- **Security**:
  - `requiresValidation`: `wp_creer_brouillon`, `wp_modifier_article`, `wp_definir_yoast`, `wp_uploader_media`, `preparer_article_avec_images`

### 6. `prospection` (`mcp-prospection.js`) — Domains: `prospection`, `dossiers`
Local SQLite CRM (`pipeline.db`), batch website qualification, 3-layer deduplication, Thunderbird IMAP *Draft-First* outreach with `OPT_OUT` enforcement, client dossier tracking, and autonomous daily Social Radar.
- **Tools (19)**: `get_prospection_context`, `get_known_prospects_index`, `analyze_prospect`, `analyze_prospects_batch`, `upsert_prospects_batch`, `upsert_prospect`, `list_prospects`, `get_pending_followups`, `create_imap_draft`, `sync_imap_activity`, `upsert_dossier`, `list_dossiers`, `get_dossier_detail`, `log_interaction`, `briefing_du_jour`, `run_social_radar`, `list_social_signals`, `dismiss_social_signal`, `get_radar_status`
- **MCP Resources**: `context://identity`, `context://offers`, `context://social-proof`
- **Security**:
  - `untrustedOutput`: `analyze_prospect`, `analyze_prospects_batch`, `run_social_radar`, `list_social_signals`, `sync_imap_activity`

### 7. `analytics` (`mcp-analytics.js`) — Domain: `reporting`
Zero-API-key social media reporting (Meta Business Suite UTF-8/UTF-16LE CSVs, TikTok/YouTube CSVs, Vision screenshot extraction), local SQLite store (`analytics.db`), MoM follower carryover, and self-contained HTML/PDF SVG dashboard generation.
- **Tools (11)**: `analytics_upsert_client`, `analytics_list_clients`, `analytics_record_snapshot`, `analytics_record_content_items`, `analytics_import_folder`, `analytics_import_csv`, `analytics_import_screenshot`, `analytics_get_client_summary`, `analytics_generate_dashboard`, `analytics_list_reports`, `analytics_get_report`
- **Security**:
  - `untrustedOutput`: `analytics_import_folder`, `analytics_import_csv`, `analytics_import_screenshot`

### 8. `google-workspace` (`mcp-google-workspace.js`) — Domains: `google-workspace`, `reporting`
OAuth 2.0 native Google Drive, Google Sheets (cumulative KPI master + charts), and Google Docs (`Bilan_Social_Media` with embedded charts).
- **Tools (11)**: `gworkspace_auth_status`, `gdrive_search_files`, `gdrive_ensure_folder_path`, `gdrive_upload_file`, `gsheets_create_spreadsheet`, `gsheets_read_range`, `gsheets_write_or_append`, `gsheets_sync_client_reporting`, `gdocs_read_document`, `gdocs_create_client_report`, `gdocs_append_text`
- **Environment**: `GOOGLE_CREDENTIALS_PATH`, `GOOGLE_TOKEN_PATH`
- **Security**:
  - `untrustedOutput`: `gdrive_search_files`, `gsheets_read_range`, `gdocs_read_document`

---

## 4. Writing a Third-Party or Community Plugin (`plugin.json`)

Alf's **zero-fork Open-Core** architecture lets anyone publish independent plugins without modifying Alf Core:
- **Core servers** (Section 3) ship under **Apache 2.0**.
- **Community plugins** (`"community": true`, `"requires_license": false`) are free and appear in the **Community** sidebar group.
- **Commercial packs** (such as the optional **Alf Pro** packs distributed from a separate private repository) use the exact same `plugin.json` mechanism with `"license_module"` set.

A plugin is simply a folder placed in `%APPDATA%\Alf\plugins\<plugin-id>\` containing:
1. A **`plugin.json`** manifest.
2. A **Node.js `stdio` MCP entry script** (e.g., `index.mjs` or `src/index.mjs`).

### `plugin.json` Schema Reference

| Field | Type | Required | Description |
| :--- | :--- | :-: | :--- |
| `id` | `string` | Yes | Unique kebab-case plugin identifier (e.g., `"colab-offload"`). Must not collide with Core or reserved Pro IDs. |
| `name` | `string` | Yes | Human-readable display name shown in the UI. |
| `version` | `string` | Yes | SemVer version string (e.g., `"1.0.0"`). |
| `build_date` | `string` | No | `YYYY-MM-DD` release date (used by licensed packs for perpetual update verification). |
| `mcp_entry` | `string` | Yes | Relative path from the plugin directory to the Node.js MCP entry script (e.g., `"index.mjs"` or `"src/index.mjs"`). |
| `domains` | `string[]` | No | UI domain categories (defaults to `["general"]`). |
| `community` | `boolean` | No | Set `true` for free community plugins → classified under the **Community** group in the sidebar. |
| `requires_license` | `boolean` | No | Set `false` for free/open plugins. Defaults to `true` if omitted. |
| `license_module` | `string` | No | Optional module ID for commercial packs (`"pro"` group). Omit for community/third-party plugins. |
| `security.requiresValidation` | `string[]` | **Recommended** | Tool names that **must pause for Human-in-the-Loop approval** before executing (any tool with cost, network writes, file mutations, or external sends). |
| `security.untrustedOutput` | `string[]` | **Recommended** | Tool names whose output comes from external/untrusted sources and **must be wrapped in Alf's Prompt Injection Sandbox**. |
| `tools` | `string[]` | No | Informational list of exposed tool names (actual schemas are discovered live via MCP `tools/list`). |
| `capabilities` | `string[]` | No | Short bullet descriptions displayed in plugin inspection views. |

### Group Classification Rules (`server/plugins-loader.ts`)
- `community: true` or `requires_license: false` → **`community`**
- Non-empty `license_module` → **`pro`**
- Anything else → **`extension`**

### Example `plugin.json` (Community Zero-Dependency Plugin)

```json
{
  "id": "my-community-plugin",
  "name": "My Community MCP Plugin",
  "version": "1.0.0",
  "build_date": "2026-12-22",
  "mcp_entry": "src/index.mjs",
  "domains": ["media", "automation"],
  "community": true,
  "requires_license": false,
  "security": {
    "requiresValidation": [
      "my_plugin_run_paid_job",
      "my_plugin_write_report"
    ],
    "untrustedOutput": [
      "my_plugin_fetch_remote_feed"
    ]
  },
  "tools": [
    "my_plugin_status",
    "my_plugin_fetch_remote_feed",
    "my_plugin_run_paid_job",
    "my_plugin_write_report"
  ],
  "capabilities": [
    "Check service health locally",
    "Fetch and sanitize external feeds",
    "Run approved batch jobs with human validation"
  ]
}
```

### Minimal Zero-Dependency Node.js MCP Server (`src/index.mjs`)

Your entry script speaks standard **MCP JSON-RPC 2.0 over `stdio`** (either via `@modelcontextprotocol/sdk` or a tiny zero-dependency newline-delimited JSON-RPC loop on `process.stdin`/`process.stdout`).

> **Golden Rule for `stdio` MCP Servers**: Never write logs with `console.log()` to `stdout`! `stdout` is reserved exclusively for JSON-RPC frames. Always use `console.error()` for debug logs and pass `quiet: true` if using `dotenv`.

```js
#!/usr/bin/env node
import readline from "node:readline";

const TOOLS = [
  {
    name: "my_plugin_status",
    description: "Returns plugin health and version.",
    inputSchema: { type: "object", properties: {} },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === "initialize") {
    return send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "my-community-plugin", version: "1.0.0" },
      },
    });
  }
  if (method === "notifications/initialized") return;
  if (method === "tools/list") {
    return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }
  if (method === "tools/call") {
    if (params?.name === "my_plugin_status") {
      return send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ ok: true, version: "1.0.0" }) }],
        },
      });
    }
    return send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${params?.name}` } });
  }
});
```

### Installing Locally on Windows (NTFS Junction — Recommended for Dev)

Because `server/plugins-loader.ts` resolves `realpathSync()`, you can develop your plugin in your own Git repo and link it directly into Alf:

```powershell
New-Item -ItemType Directory -Force "$env:APPDATA\Alf\plugins" | Out-Null
New-Item -ItemType Junction `
  -Path "$env:APPDATA\Alf\plugins\my-community-plugin" `
  -Target "D:\Path\To\my-community-plugin"
```

Restart the Alf backend (`npm run server` or the desktop app), then verify via:
- `GET http://127.0.0.1:3001/plugins` (shows your manifest & security hooks)
- `GET http://127.0.0.1:3001/status` (shows `connected: true` and your `toolCount`)

### Registering External Standard MCP Servers via UI
For standard off-the-shelf MCP servers (e.g., `npx @modelcontextprotocol/server-*`) that do not ship an Alf `plugin.json`, users can register them directly in **`⚙ Paramètres → Extensions & MCP`** (`POST /settings/mcp-extensions`), where `require_validation` defaults to `true` and reserved Core/Pro identifiers are protected.
