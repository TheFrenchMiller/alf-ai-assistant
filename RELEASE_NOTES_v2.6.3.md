# Alf v2.6.3 — Lazy MCP, Fixed Toggles & Performance

## Highlights
- **On-demand (Lazy) MCP loading**: Only essential servers (`email`, `prospection`) start at launch. All other MCP servers stay in standby (`0 RAM / 0 CPU`), wake automatically when needed by the active mode/prompt, and return to standby after **15 minutes of inactivity**.
- **Fixed MCP ON/OFF toggles**: The right-hand Action Panel now updates immediately from the server response, distinguishes **ON / standby / OFF**, disables the button while toggling, and surfaces errors. Manually disabled (`OFF`) servers never auto-wake.
- **Faster routing & speech**: Expanded `FAST_MODEL` routing for short, non-heavy turns; added parallel `N+1` sentence prefetching in the streaming TTS queue; switched default local API calls to `127.0.0.1` to avoid Windows IPv6 fallback latency.

## Verification
- `tsc && vite build` passing
- `npm run test:security` passing (**11/11**)
