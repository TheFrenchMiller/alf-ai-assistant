# Alf v2.4.1 — Restore Local Runtime Config for Core MCP Servers

## Fixes
- **Core MCP servers on installed builds**: Added optional loading of `%APPDATA%\Alf\data\runtime.local.json` (or `ALF_RUNTIME_CONFIG_PATH`) at backend startup before `dotenv` and `McpManager`.
- Restores local core MCP server paths (including `briefing_du_jour` / CRM) without hardcoding personal paths in the public repository or installer. Existing environment variables always take precedence.
