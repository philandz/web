# web — agent guide

Next.js App Router frontend of **Philandz**. Every API call goes to the gateway (`NEXT_PUBLIC_API_URL`).

## Commands

```bash
npm install
npm run dev          # localhost:3000
npm run lint && npx tsc --noEmit
npm run test         # vitest
npm run check:colors # no raw colours outside the theme tokens (ADR-0006)
npm run gen:themes   # regenerate styles/themes.css from lib/themes/tokens.ts
npx playwright test  # e2e; needs the backend stack (PW_API_URL)
npm run build        # works offline: fonts are self-hosted via @fontsource
```

## Rules

- Routes live only under `app/[locale]/`; `(auth)` unauthenticated, `(dashboard)` authenticated.
- Permission checks use `useTenantContext()`; server data via React Query with keys from `lib/query-keys.ts`.
- UI text goes into **both** `locales/vi/*.json` and `locales/en/*.json`.
- Colours come from semantic tokens (`bg-background`, `text-primary`…), never raw hex or Tailwind palette colours.
- New behaviour ships behind a flag in `lib/features.ts`, read at **run time** (`FEATURE_*` env on the server, written into the page as `window.__PHILANDZ_FLAGS__`). Add the env name there and to `infra/deploy/web/flags.env`; nothing goes into the Dockerfile.
- Do not run prettier over the whole repo.
- Git flow and commit format as in the services: commit to `develop`, `<type>(<scope>): <subject>`, no feature branches.

## Read first

`../infra/.ai/skills/04-frontend-next/`, `../infra/.ai/spec/adr/0005-app-shell-and-themes.md`, `0006-theme-tokens.md`.
