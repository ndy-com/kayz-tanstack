# Agent entrypoint

Read [AGENTS.md](AGENTS.md) before working. It is the canonical instruction file that supported editors discover automatically; this file is an entrypoint for tools or prompts that ask for `agent.md`.

## Intent → Immediate Action

| User request                                                              | Read & execute                                                                                                                                                                                        |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First prompt, setup, or preview problem                                   | [.agents/skills/starter-setup/SKILL.md](.agents/skills/starter-setup/SKILL.md)                                                                                                                        |
| **Migrate an existing project** (React SPA, Vite, CRA, Next.js, HTML/CSS) | [.agents/skills/migrate-project/SKILL.md](.agents/skills/migrate-project/SKILL.md) — **Stages 0–6**: Audit → Identity/Env → Hybrid CSS → FE Routes/Components → Review Gate → Backend/DB → Full Tests |
| Build or change a feature (FE-First → BE → Integration → Tests)           | [.agents/skills/build-feature/SKILL.md](.agents/skills/build-feature/SKILL.md)                                                                                                                        |
| Database startup, inspection, or troubleshooting                          | [.agents/skills/dev-database/SKILL.md](.agents/skills/dev-database/SKILL.md)                                                                                                                          |
| Create a derivative app                                                   | [.agents/skills/create-variant/SKILL.md](.agents/skills/create-variant/SKILL.md)                                                                                                                      |

## Self-improvement mandate

- Diagnose root causes on any correction, repeated failure, or migration clash — fix the cause and add a regression test when testable.
- Persist durable lessons in the **single authoritative** doc or skill (never bloat `agent.md` or duplicate rules across files; never store secrets or transient errors).
- Run the pre-handoff self-review gate in [AGENTS.md](AGENTS.md) (auth/RBAC, Hybrid CSS, optimization, doc/doctor sync, and fresh verification output) before reporting completion.

## Standards & references

[Engineering standards](docs/engineering-standards.md), [Migration guide](docs/migration-guide.md), [Architecture](docs/architecture.md), [Backend standard](docs/backend.md), [Testing & smoke testing](docs/testing.md), and [Deployment](docs/deployment.md).
