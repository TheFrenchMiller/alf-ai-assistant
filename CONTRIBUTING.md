# Contributing to Alf Core (`alf-ai-assistant`)

Thank you for your interest in contributing to **Alf Core**! Alf is an **open-core, local-first autonomous AI desktop agent** licensed under **Apache 2.0**, built so freelancers, independent media, creative agencies, and nonprofits can own their AI workflows 100% locally.

Before writing code, please read our developer documentation:
- [Developer Architecture](./docs/ARCHITECTURE.md) — Request lifecycle, `server/` module map, extension conventions
- [Orchestrator HTTP API](./docs/API.md) — Express routes, payloads, and examples
- [Security Architecture](./docs/SECURITY.md) — Threat model, Prompt Injection Sandbox, HITL, `.env` guards
- [MCP Servers & Plugin Guide](./docs/MCP-SERVERS.md) — Core MCP catalog and zero-fork `plugin.json` authoring
- [Developer Setup & Testing](./docs/DEV-SETUP.md) — Windows/Node/Rust setup and the 4 test suites

---

## 1. Where You Can Help

- **Core Bug Fixes & Performance**: Express orchestrator, Local AI compatibility (`Ollama` / `LM Studio` / `vLLM`), SQLite persistence, Tauri desktop polish.
- **Community MCP Plugins (Zero-Fork!)**: Build standalone free plugins with `plugin.json` (`"community": true`, `"requires_license": false`)—no core changes needed.
- **UI/UX, Accessibility & i18n**: Keep `FR | EN` parity in `src/i18n.ts` and WCAG AA contrast across Dark & Light themes.
- **Modular Refactoring & Documentation**: Large domain panels (`PressRelationsPanel.tsx`, `ReportingPanel.tsx`, `CrmPanel.tsx`) are slated for incremental modular extraction; companion module docs are welcome alongside refactors.

---

## 2. Branching & Commit Conventions

### Branch Naming
Always branch off `main` using a clear prefix:
- `feat/<short-name>` — New feature or enhancement (e.g., `feat/ollama-streaming`)
- `fix/<short-name>` — Bug fix (e.g., `fix/imap-sync-utf8`)
- `docs/<short-name>` — Documentation only (e.g., `docs/api-reference`)
- `refactor/<short-name>` — Internal refactoring with no behavioral change
- `test/<short-name>` — Adding or improving automated tests

### Commit Messages
Follow concise **Conventional Commits**:
```text
feat(local-llm): support custom temperature in Ollama requests
fix(security): block additional private IPv6 loopback notations
docs(mcp): add plugin.json untrustedOutput example
```

---

## 3. Non-Negotiable Security & Quality Rules

Every Pull Request touching Alf Core must uphold these invariants:

1. **Zero Secrets & Zero PII**: Never commit `.env` files, API keys, OAuth credentials, PEM keys, IBAN/SIRET numbers, or real client names—not even in comments or test fixtures. (`npm run test:security` enforces this automatically.)
2. **Classify Every New MCP Tool**:
   - Any tool with side effects (sending, writing, mutating, spending) **must** be added to `TOOLS_REQUIRING_VALIDATION` (`server/security.ts`) or `security.requiresValidation` (`plugin.json`).
   - Any tool reading untrusted external content **must** be added to `UNTRUSTED_CONTENT_TOOLS` (`server/security.ts`) or `security.untrustedOutput` (`plugin.json`).
3. **Never Weaken Localhost Isolation**: Keep Express bound strictly to `127.0.0.1`, preserve strict CORS origin validation, and validate URLs/file paths against protocol injection, SSRF, and path traversal.
4. **Keep Demo Mode Working**: New UI surfaces should degrade gracefully when `GEMINI_API_KEY` is absent so evaluators can always test Alf with zero configuration.

---

## 4. Pull Request Checklist

Before opening a Pull Request:

- [ ] `npm run build` passes cleanly (`tsc && vite build`, zero TypeScript errors).
- [ ] `npm run test:security` passes **11/11**.
- [ ] `npm run test:e2e` passes **6/6** (or updated tests cover your UI changes).
- [ ] New or changed Express routes are documented in [`docs/API.md`](./docs/API.md).
- [ ] New MCP tools, modes, or security rules are documented in [`docs/MCP-SERVERS.md`](./docs/MCP-SERVERS.md) / [`docs/SECURITY.md`](./docs/SECURITY.md).
- [ ] PR description explains **what** changed, **why**, and how you tested it.

---

## 5. License

By contributing to Alf Core, you agree that your contributions will be licensed under the **Apache License, Version 2.0** (see [LICENSE](./LICENSE)).
