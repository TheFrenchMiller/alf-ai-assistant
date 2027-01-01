# Alf v2.6.4 — Built-in MCP Control Tool & Accurate Live Status

## Fixes
- **Built-in `gerer_mcp` tool (`server/orchestrator.ts`)**: Always available alongside `memoriser_note`, allowing Alf to inspect real live MCP server states (`ON`, `STANDBY`, `OFF`, `ERROR`) and enable/disable servers directly from chat or voice. Prevents guessing whether a server (e.g., WordPress, `pack-agence`, `pack-media-rp`) is running.
- **Broader MCP keyword matching**: Recognizes compound/plural forms such as `packagence`, `packmedia`, `pack média`, `pack-agence`, and `pack-media-rp`.
- **Fixed 3-state button in `ActionPanel.tsx`**: Clicking a server in **standby (`veille`)** now wakes it (`enabled: true`) instead of disabling it (`enabled: false`).
