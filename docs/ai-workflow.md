# AI Editor Workflow & Context7 Setup

This repository works independently of any specific AI editor. Its AI integration consists of shared engineering instructions (`AGENTS.md`, `docs/engineering-standards.md`), five reusable project skills (`.agents/skills/`), and zero-secret Context7 MCP configurations across four major editors.

---

## Editor Configuration Matrix

| Editor                | Included Files                                        | Activation Notes                                                                                    |
| --------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Codex**             | `AGENTS.md`, `.agents/skills/`, `.codex/config.toml`  | Trust the project so MCP and native skill discovery load                                            |
| **Claude Code**       | `CLAUDE.md`, `.mcp.json`                              | Enable the project Context7 MCP server; `CLAUDE.md` points to `AGENTS.md` and `.agents/skills/`     |
| **Cursor**            | `.cursor/mcp.json`, `.cursor/rules/starter.mdc`       | Enable Context7 under Tools & MCP; the rule applies `AGENTS.md` and `docs/engineering-standards.md` |
| **VS Code / Copilot** | `.vscode/mcp.json`, `.github/copilot-instructions.md` | Start the Context7 server from MCP config; instructions point to `AGENTS.md` and skills             |

### Included Project Skills

1. **`.agents/skills/starter-setup/SKILL.md`** — Automatic first-run setup (`./setup.sh` / `npm run setup`, `predev`, `doctor`, dev preview)
2. **`.agents/skills/migrate-project/SKILL.md`** — Staged project migration (Stages 0–6: Audit → Identity/Preview → Hybrid CSS → FE Routes/Components → Review Gate → Backend/DB → Full Tests)
3. **`.agents/skills/dev-database/SKILL.md`** — Safe local PostgreSQL container lifecycle & troubleshooting
4. **`.agents/skills/build-feature/SKILL.md`** — End-to-end **Frontend-First → Backend → Integration → Security, Optimization & Testing** playbook
5. **`.agents/skills/create-variant/SKILL.md`** — Safe derivative scaffolding via `npm run create:variant`

---

## Verifying Context7 MCP

All included MCP configs point to `https://mcp.context7.com/mcp` without committed credentials. Test the live connection in your editor:

> Use Context7 to resolve Better Auth, then look up the TanStack Start integration for the version in package.json. Report which library ID was used.

A live tool response proves the connection works (`npm run doctor` checks local configuration files only). If you hit anonymous rate limits, configure personal credentials or OAuth (`https://mcp.context7.com/mcp/oauth`) in your editor's personal settings — never commit API keys to this repository.

---

## Recommended Feature Loop

1. Start from **Frontend-First**: describe the user, screens, and interactions so the UI/UX can be reviewed before database wiring.
2. Move to **Backend & Integration**: let the assistant follow `build-feature` + `docs/engineering-standards.md` + `docs/backend.md` using Context7 for current library APIs.
3. Run the verification gate (`npm run check && npm run format:check && npm run build && npm run test:smoke && npm run test:e2e`) and review the evidence before merging or deploying.
