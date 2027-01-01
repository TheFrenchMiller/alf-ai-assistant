# Alf v2.6.8

Security hardening release following the `v2.6.7` code review & audit, plus version-agnostic window title.

## Security Fixes
- **XSS Sanitization (`DOMPurify`)**: Sanitized all 5 `dangerouslySetInnerHTML` previews in article and WordPress draft/modify action renderers.
- **MCP Extension Allowlist**: Restricted `POST /settings/mcp-extensions` executables to an explicit allowlist (`node`, `npx`, `python`, `python3`, `uvx`, `bun`), rejecting all other commands with `403`.
- **Strict Folder Path Boundary**: Fixed `POST /system/open-folder` prefix validation to require a trailing directory separator and removed hardcoded personal root paths (now driven by optional environment variables).
- **Tighter Tauri Capabilities**: Removed `core:webview:allow-internal-toggle-devtools` and `core:webview:allow-create-webview-window` from the default desktop capability.
- **Atomic Config Writes**: Replaced direct writes for `user-mcp.json` and `schedules.json` with `.tmp` write + `renameSync`.

## Other Improvements
- Window title is now version-agnostic (`"Alf"`).

## Verification
- `tsc && vite build` passed.
- `npm run test:security` passed (`11/11`).
- `npm audit --omit=dev` reported `0` vulnerabilities.
