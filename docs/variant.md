# TanStack Start + PostgreSQL base

Ported from the Next.js + PostgreSQL base version 0.1.0.

This template keeps Drizzle with node-postgres, Better Auth with RBAC roles, Tailwind v4, shadcn/ui, Motion, Context7, the layered backend standard (`docs/backend.md`), the Docker development database, the setup & smoke-test scripts, and the project skills. The framework layer is TanStack Start on Vite 8 with Nitro's node server.

Changes:

- `src/app` (App Router) became `src/routes` (file routes). `_auth.tsx` and `_protected.tsx` are pathless layouts; API routes export `server.handlers`.
- Page guards use `beforeLoad` with the session the root route places in router context; protected server functions enforce auth/roles directly via `requireSessionMiddleware` and `requirePermissionMiddleware`.
- `import "server-only"` became the `.server.ts` suffix, enforced by TanStack Start import protection.
- Better Auth uses `tanstackStartCookies()` instead of `nextCookies()`.
- Tailwind runs through `@tailwindcss/vite`; tokens live in `src/styles/globals.css`.
- Environment files are read by Node's built-in `process.loadEnvFile` instead of `@next/env`; precedence is process env, `.env.local`, `.env`. Production settings are documented in `.env.production.example`.
- `npm run build` writes `.output/` with Nitro security headers via `routeRules`; `npm start` runs `node .output/server/index.mjs`, honoring `PORT` and `HOST`. `GET /api/health` checks PostgreSQL readiness.
- ESLint 10 uses `@eslint/js`, `typescript-eslint`, and `eslint-plugin-react-hooks` directly.

Example demo code has been removed so this repository is a pure, production-ready template. Dashboard and chatbot product features remain future derivatives.
