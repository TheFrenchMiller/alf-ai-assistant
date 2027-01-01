# Alf v2.4.0 — Local Persona Layer, Neutral Public Prompts & Security Fixes

## Highlights
- **Dual-layer private persona**: `server/prompts/index.ts` optionally loads `%APPDATA%\Alf\data\persona.local.md` (or `ALF_LOCAL_PERSONA_PATH`) right after `security.md`. Local persona files stay strictly outside Git (`*.local.md`).
- **Neutral public prompts**: Removed personal/agency/media-specific references from bundled prompts and replaced the private editorial module with a generic `server/prompts/editorial.md`.
- **Mode ID cleanup**: Renamed the internal editorial mode key to `editorial`.

## Security
- Removed tracked personal memory/history files from Git index and ignored `SAUVEGARDE_CONVERSATION_*.md`.
- Removed hardcoded local paths from `src/hooks/useBackend.ts` and `server/social-planner.ts`.
- Added strict regex validation for Sanity connector parameters (`project_id`, `dataset`, `doc_type`).
- Added `AbortSignal.timeout(10000)` to external/local `fetch` calls.
- Removed unused `src/components/UpdateBanner.tsx`.
- Isolated `tests/security.test.mjs` environment variables (**11/11** passing).
