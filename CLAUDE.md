Read @AGENTS.md for the project's canonical conventions, Context7 workflow, Hybrid CSS rules, and verification gates.

## Skill quick-routing (`.agents/skills/`)

Read the matching `SKILL.md` directly before acting (they do not need global installation):

- **Setup / first prompt:** `.agents/skills/starter-setup/SKILL.md`
- **Migrate an existing project (staged):** `.agents/skills/migrate-project/SKILL.md` — follow Stages 0–6 in order (Audit → Identity/Preview → Hybrid CSS → FE Routes/Components → Review Gate → Backend/DB → Full Tests).
- **Build or change a feature:** `.agents/skills/build-feature/SKILL.md`
- **Database operations / troubleshooting:** `.agents/skills/dev-database/SKILL.md`
- **Create a derivative app:** `.agents/skills/create-variant/SKILL.md`

## Self-improvement & verification

- When corrected or hitting a repeated failure/quirk, find the root cause, fix it, and add a regression test when testable. Record durable lessons in the single authoritative doc/skill (`docs/engineering-standards.md`, `docs/migration-guide.md`, `docs/backend.md`, `docs/testing.md`, or `AGENTS.md`) — keep `CLAUDE.md` minimal.
- Before claiming done, pass the pre-handoff self-review gate in `AGENTS.md` and run fresh checks (`npm run check`, `npm run format:check`, `npm run build`, `npm run test:smoke`, `npm run test:e2e` as applicable).
