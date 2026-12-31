# Sheria Check agent guide

## Product

An online, installable web app (PWA) that lets Kenyan motorists, starting with ride-hailing drivers, look up a traffic offense and privately read the penalty set in law, with its official source. Anonymous; no login, identifying analytics, offline persistence, personal-case history, payment collection, reporting or insights. Release one is online-only and English, sources-only. Explanations, translations, summaries and AI are deferred until qualified review. Always state that the product provides legal information, is not a lawyer, and that users should seek a qualified advocate's advice. It informs; it never tells a driver to refuse, argue with or report an officer.

The server and database are the private legal content core (review and publication). Approved records are exported as static JSON in `client/public/content/` and deployed with the web app on Vercel. A broader law-and-judgments API is a later, separate project; keep the core reusable. Design: `docs/superpowers/specs/2026-12-30-motorist-pwa-design.md`.

## Stack

Expo SDK 57 / React Native / Expo Router / NativeWind v4 (Tailwind 3); Express 4 / PostgreSQL 16; strict TypeScript and npm. Node 22 in CI/production. Keep system fonts and the existing primary brown/caution palette. Web is a client-rendered SPA hosted on Vercel (`client/vercel.json`) that reads same-origin static content. Native Android/iOS targets remain in the code but are not built or released.

## Conventions

- Functional React components (ErrorBoundary lifecycle exception), PascalCase component files, hooks under `client/src/hooks`, shared object interfaces under domain types. Explicit function parameter and return types. No `any` or TypeScript error suppression.
- Use NativeWind utility classes and `cn()` for conditional classes. Preserve semantic labels, readable contrast, 44px+ targets, keyboard/assistive access, text scaling and clear error/empty/retry states. Keep UI strings separate from original legal text for later reviewed translation.
- All client data goes through `client/src/services/api.ts` (static content files today; a live API later); cancel stale/unmounted requests, bound request duration, and never silently return an empty array for a failure.
- Express 4 async routes must use `asyncHandler`. Validate inputs with Zod, use parameterized SQL, return consistent `{ data, pagination? }` or `{ error, details? }`. Cursors currently mean numeric offsets.
- Never log IPs, query/search text, URLs, request bodies, authorization or personal case information. Do not trust incoming trace headers as log IDs. Rate-limit network keys are transient only.
- Do not add runtime dependencies without considering frontend size or backend security. Do not commit secrets, signing files or `.env` files.

## Legal content

Imports are private drafts. An instant-fine amount (`instant_fine_kes`) is set only when the Traffic (Minor Offences) Rules schedule fixes it, linked to its schedule provision, and approved by the consulting lawyer. Publication requires actual source verification, official HTTPS source references, a documented rights basis, version/retrieval/check dates and published parent/referenced provisions. Do not invent amounts or interpret generic maxima as fixed fines. Do not infer severity labels, determine guilt or predict outcomes. Separate bail/bond from fines. Preserve original judgment anonymization and distinguish publisher commentary from original source text.

Use version-specific instrument/provision IDs; preserve history. Never edit a committed migration. New migrations apply once through `_migrations`. Migration 002 intentionally deletes legacy report data. Read docs/CONTENT.md before sourcing/importing legal material; structural validation is not legal verification.

## Development and verification

See README.md for quickstart and docs/DEPLOY.md for production. Core commands:

- `docker compose up db -d`
- `npm --prefix server run migrate:dev`, `npm --prefix server run seed:dev`, `npm --prefix server run dev`
- `npm --prefix client start`
- `npm --prefix client run typecheck`, `npm --prefix client test -- --runInBand`
- `npm --prefix server run validate:data`, `npm --prefix server run build`
- `npm --prefix server run export:content -- ../client/public/content` (after publishing), `python3 -m unittest discover -s scripts -p 'test_*.py'`
- `DATABASE_URL=.../sheria_check_test npm --prefix server test`

Integration tests require a dedicated database ending in `_test` and create isolated schemas. Add meaningful tests for API contracts, publication gates, source/version integrity and client request races. Do not claim device/production/legal verification from compilation or JavaScript exports alone.

Use feat/* or fix/* branches and conventional commits. Preserve existing user changes and validate changes before committing or deploying. Current implementation/release gaps live in docs/ROADMAP.md.
