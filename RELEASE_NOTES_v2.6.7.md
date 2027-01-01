# Alf v2.6.7

Dynamic version labels, neutral Demo Mode copy, and Morning Briefing polish.

## What's Fixed
- **Dynamic UI Versions**: Replaced remaining hardcoded version strings (`Alf 2.3.2`, `Alf 2.2.1`, `Alf 2.3`) in the Demo welcome screen, Settings badge, demo prompts, and server demo replies with dynamic `__APP_VERSION__` / version-neutral copy.
- **Clean Public / Demo Mode**: Removed brand-specific `WARM-TV` references from public demo prompts and responses; hid private persistent memory notes on the Morning Briefing card when Demo Mode is active.
- **Morning Briefing Polish**: Stripped raw Markdown `**` markers from briefing notes and clarified the MCP status label to distinguish standby (`en veille`) servers from failures.
- **Settings UI Cleanup**: Removed raw backticks around local LLM ports (`11434`, `1234`, `8000`).

## Verification
- `tsc && vite build` passed.
- `npm run test:security` passed (`11/11`).
