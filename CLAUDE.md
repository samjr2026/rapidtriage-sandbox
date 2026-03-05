# CLAUDE.md — smartrapidtriage (rapidtriage.me)

## What this is
AI-powered browser debugging platform. Firebase Hosting + Cloud Functions (TypeScript).
MCP server for Claude/Cursor/Windsurf integration. Chrome extension for browser data capture.

## Stack
- **Frontend:** Static HTML/CSS/JS → `dist/public/`
- **Backend:** Firebase Functions (TypeScript) → `functions/src/`
- **Auth:** Firebase Auth (email/password + Google + GitHub OAuth)
- **DB:** Firestore
- **Hosting:** Firebase Hosting → rapidtriage.me
- **MCP:** `rapidtriage-mcp/` → published as `@rapidtriageme/mcp@2.1.0`

## Build & Run
```bash
npm run setup          # install all deps (root + functions)
npm run build          # compile functions TypeScript
npm run dev            # start Firebase emulators (hosting:5050, functions:5001)
npm run deploy         # build + deploy to Firebase prod
```

## Test
```bash
npx playwright test --project=auth-flows      # auth UI tests
npx playwright test --project=api-flows       # API/health tests
npx playwright test --project=marketing-flows # landing page tests
npx playwright test --project=session-flows   # session persistence
npx playwright test                           # all flows
```

## Key Files
- `functions/src/config/secrets.ts` — all env vars + secrets (defineString/defineSecret)
- `functions/src/` — API routes: health, auth, api, sse, metrics
- `playwright/helpers/selectors.ts` — ALL UI selectors (edit here first when UI changes)
- `playwright/flows/` — isolated test flows per feature
- `playwright/MANIFEST.md` — full test map
- `.firebaserc` — project: `rapidtriage-me`
- `functions/.env.local` — local dev secrets (gitignored)

## Auth
- Login page: `/login.html` — inputs: `#email`, `#password`, buttons: `#loginBtn`, `#googleBtn`, `#githubBtn`
- Signup page: `/signup.html`
- Token storage: `localStorage.rapidtriage_auth_token`
- API auth: `Authorization: Bearer <token>` header

## Endpoints (prod)
- `GET /health` — public, returns `{status:"healthy"}`
- `POST /mcp` — MCP JSON-RPC, requires Bearer token
- `GET /metrics` — metrics endpoint
- `GET /api-docs` — API documentation

## Local Emulator
- Hosting: `http://127.0.0.1:5050`
- Functions: `http://127.0.0.1:5001/rapidtriage-me/us-central1/<fn>`
- Secrets: `functions/.env.local` (all keys, gitignored)

## Staging
- URL: `https://rapidtriage-me--staging-hb55sy3z.web.app`
- Deploy: `firebase hosting:channel:deploy staging --expires 7d`

## npm Package
- `@rapidtriageme/mcp@2.1.0` — MCP server, published public
- Publish: `cd rapidtriage-mcp && npm publish --access public`

## DO NOT
- Commit `.secret.local`, `functions/.env.local`, `.env`
- Run `firebase deploy` without `npm run build` first
- Add selectors directly in spec files — use `playwright/helpers/selectors.ts`
- Delete `playwright/flows/` structure — add new flow files, don't rewrite existing ones
