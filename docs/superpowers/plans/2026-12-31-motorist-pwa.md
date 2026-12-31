# Motorist PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Narrow Sheria Check to a motorist-only, installable web app served as static files on Vercel. Content is exported from the private, lawyer-reviewed content core, and a weekly source watch proposes updates.

**Architecture:** The Express/Postgres server stays private as the content core. It gains an instant-fine field and an export script that writes only published records to `client/public/content/*.json`. The Expo web client reads those static files through `client/src/services/api.ts` and searches on the device. A GitHub Actions job fetches permitted official sources weekly and opens a PR when something changes.

**Tech Stack:** Expo SDK 57 / Expo Router / NativeWind 4 / Jest (client); Express 4 / PostgreSQL 16 / Zod / Vitest (server); Python 3 stdlib (scripts); GitHub Actions; Vercel static hosting.

**Spec:** `docs/superpowers/specs/2026-12-30-motorist-pwa-design.md`

## Global Constraints

- Strict TypeScript, explicit parameter and return types, no `any`, no `@ts-ignore`. Functional components. NativeWind classes and `cn()`.
- No new runtime dependencies on the client or server.
- Every screen: loading, empty, error and retry states; 44px+ touch targets; `accessibilityRole` on headers, buttons and links.
- UI strings live in `client/src/i18n/en.ts`, separate from legal text.
- The disclaimer wording stays exactly: "Sheria Check provides legal information, not legal advice. It is not a lawyer. Seek advice from a qualified advocate about your circumstances."
- Never show an amount unless `instant_fine_kes` is set, the fine provision is published, and the offense is verified. Never turn penalty maxima into amounts.
- No offline caching, no service worker that caches content, no analytics, no persisted queries. Requests use `credentials: "omit"` and `cache: "no-store"` and abort after 15 s.
- Never edit migrations 001/002; the new migration is `003_instant_fines.sql`.
- Only published, verified records are exported; the export fails loudly rather than writing partial output.

## Review Focus

1. **A content file missing or returning the SPA HTML** (stale link, deleted offense): the app shows "This published record could not be found." and not a parse crash. Owned by Task 4 (`404` and non-JSON tests) and Task 7 (Vercel rewrite excludes `/content/`).
2. **An empty export (zero published offenses, today's real state)**: home shows a clear "no offenses published yet" state; the build and deploy still succeed. Owned by Task 3 (empty snapshot test) and Task 6 (empty state test).
3. **Search typed with odd casing, extra spaces, or a partial word** (" INSURANCE", "reflect"): finds the offense through name or aliases. Owned by Task 5 tests.
4. **An offense ID with path characters in a URL** (`/offense/..%2Fadmin`): it never fetches outside `/content/offenses/`. Owned by Task 4 (invalid-id test).
5. **An instant-fine amount whose provision is unpublished or withdrawn**: the offense drops out of the public view and so out of the export. It is never exported with a dangling amount. Owned by Task 2 (view test) and Task 3.

---

### Task 1: Instant-fine data model (migration, schema, publish gate)

**Files:**

- Create: `server/src/db/migrations/003_instant_fines.sql`
- Modify: `server/src/utils/contentSchema.ts` (`offenseSchema`), `server/src/controllers/adminController.ts` (offense publish gate), `server/src/models/offense.ts` (`OffenseRow`)
- Test: `server/src/__tests__/api.test.ts` (new `describe("Instant fines")`)

**Interfaces:**

- Produces: `offenses.instant_fine_kes INTEGER NULL CHECK (instant_fine_kes > 0)`, `offenses.instant_fine_provision_id TEXT NULL REFERENCES legal_provisions(id)`, and `CHECK ((instant_fine_kes IS NULL) = (instant_fine_provision_id IS NULL))`.
- `public_offenses` view appends these columns (existing columns unchanged, in order): `instant_fine_kes`, `instant_fine_provision_id`, `instant_fine_text`, `instant_fine_source_url`, `instant_fine_act`, `instant_fine_section`, `instant_fine_source_version`. Uses LEFT JOIN `legal_provisions f` / `legal_instruments fi`, plus `AND (o.instant_fine_provision_id IS NULL OR (f.publication_status = 'published' AND fi.publication_status = 'published'))`.
- `OffenseRow` gains the same seven fields (`number | null` and `string | null`).

- [ ] **Step 1: Write failing tests.** Reuse the existing fixtures in `api.test.ts`. Add a third synthetic provision `test-fine` ("TEST ONLY instant fine schedule entry") under `penaltyInstrument`.
  - `"rejects an amount without its schedule provision"`: import an offense with `instant_fine_kes: 500` and no `instant_fine_provision_id` → `POST /admin/import` returns 400.
  - `"refuses to publish an offense whose fine provision is unpublished"`: with the instruments and definition/penalty provisions published but `test-fine` still a draft, publishing the offense returns 409.
  - `"exposes the fine only when its provision is published, and hides the offense when withdrawn"`: publish all records → `GET /offenses/test-offense-fine` has `instant_fine_kes === 500`, `instant_fine_section === "3"`. Then unpublish `test-fine` → the same GET returns 404.
- [ ] **Step 2: Run** `DATABASE_URL=postgres://sheria:sheria_test@localhost:5432/sheria_check_test npm --prefix server test` → the new tests FAIL.
- [ ] **Step 3: Implement.** Write the migration (ALTER TABLE plus `CREATE OR REPLACE VIEW public_offenses` with the appended columns). In `offenseSchema`, add `instant_fine_kes: z.number().int().positive().max(1_000_000).nullable().default(null)` and `instant_fine_provision_id: id.nullable().default(null)`, then `.refine(both-or-neither, "An instant-fine amount requires its schedule provision")`. In the offense publish gate, add `row.instant_fine_provision_id` (when not null) to the set of provisions that must be published.
- [ ] **Step 4: Run** the server tests and `npm --prefix server run validate:data && npm --prefix server run build` → PASS.
- [ ] **Step 5: Commit** `feat(server): add reviewed instant-fine amounts to offenses`.

### Task 2: (merged into Task 1; the view behaviour is tested there)

### Task 3: Static content export

**Files:**

- Create: `server/src/export/exportContent.ts`, `server/data/common-offenses.json` (`{"ids": []}`, edited by the owner after legal review)
- Modify: `server/package.json` (scripts `export:content` = `node --env-file-if-exists=.env --import tsx src/export/exportContent.ts`)
- Test: `server/src/__tests__/export.test.ts`

**Interfaces:**

- Produces (shared JSON contract; Task 4 mirrors these types):
  - `ContentIndex { schema: 1; content_version: string; content_updated_at: string | null; offenses: OffenseSummary[] }`
  - `OffenseSummary { id: string; name: string; aliases: string[]; category: string; citation: string; instant_fine_kes: number | null; common_rank: number | null }`
  - Detail file `offenses/<id>.json` = full `OffenseRow` (the public view row with all fields).
- `buildSnapshot(commonIds: string[]): Promise<{ index: ContentIndex; details: OffenseRow[] }>`. It reads `public_offenses` ordered by `name, id`. `common_rank` is the position in `commonIds`, or null; IDs that are not published are ignored. `content_version` is the first 16 hex characters of the SHA-256 of the canonical JSON of details. `content_updated_at` is `status.last_updated`.
- `writeSnapshot(snapshot, outDir: string): Promise<void>`. It validates every `source_url`, `penalty_source_url` and `instant_fine_source_url` (when set) with `officialUrl` and checks `verified_at` is not null; it throws before writing anything if one fails. It writes to `outDir + ".tmp"`, then replaces `outDir` (`index.json`, `offenses/<id>.json`, 2-space JSON plus trailing newline). It does not touch `outDir/source-check.json`; copy it across if present.
- CLI: `npm --prefix server run export:content -- ../client/public/content`.

- [ ] **Step 1: Write failing tests**:
  - `"exports only published offenses with their fine and common rank"`: publish the synthetic offense, then `buildSnapshot(["test-offense", "missing"])` → one offense, `common_rank === 0`, a detail with `instant_fine_kes`, and the draft offense absent.
  - `"writes an empty but valid index when nothing is published"`: `offenses: []`, and the file parses.
  - `"refuses to write when a source URL is not official"`: a hand-built snapshot with `source_url: "https://example.com/x"` → rejects, and `outDir` is unchanged.
  - `"is deterministic"`: two `buildSnapshot` calls produce an equal `content_version`.
  - `"preserves source-check.json"`.
- [ ] **Step 2: Run** the server tests → FAIL.
- [ ] **Step 3: Implement** the functions above, plus a `main()` guarded by `import.meta.url === pathToFileURL(process.argv[1]).href` that reads `data/common-offenses.json`, calls `initDb`, builds, writes and closes the database.
- [ ] **Step 4: Run** the server tests and build → PASS. Run the CLI against the dev database to produce `client/public/content/index.json` (empty today) and commit it.
- [ ] **Step 5: Commit** `feat(server): export published offenses as static content`.

### Task 4: Client static data layer

**Files:**

- Modify: `client/src/services/api.ts` (rewrite), `client/src/types/index.ts`, `client/src/hooks/useResource.ts`, `client/app.config.ts` (EAS check now uses `EXPO_PUBLIC_CONTENT_URL`)
- Test: `client/src/services/api.test.ts` (rewrite), `client/src/hooks/useResource.test.tsx` (update)

**Interfaces:**

- Consumes: the Task 3 JSON contract.
- Produces:
  - Types `Offense` (existing fields plus the seven `instant_fine_*` fields), `ContentIndex`, `OffenseSummary`, `SourceCheck { checked_at: string | null }`. Remove `LegalInstrument`, `LegalProvision`, `InstrumentDetail`, `JudgmentReference`, `Pagination`, `ApiResponse`, `ApiStatus`, `OffenseCategory`.
  - `CONTENT_BASE = process.env.EXPO_PUBLIC_CONTENT_URL || "/content"`
  - `class ApiError` (unchanged shape)
  - `fetchStatic<T>(path: string, isValid: (body: unknown) => body is T, signal?: AbortSignal): Promise<T>`. Keeps the abort, 15 s timeout, credentials, no-store and error messages. A non-JSON body, including SPA HTML, or a failed `isValid` gives `ApiError("The service returned an unexpected response.", 502)`.
  - `getContentIndex(signal?: AbortSignal): Promise<ContentIndex>`
  - `getOffenseById(id: string, signal?: AbortSignal): Promise<Offense>`. Rejects an id not matching `/^[a-z0-9][a-z0-9._-]*$/` with `ApiError("This published record could not be found.", 404)` without fetching.
  - `getSourceCheck(signal?: AbortSignal): Promise<SourceCheck>`. A 404 resolves to `{ checked_at: null }`.
  - `useResource<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>): Resource<T>` where `Resource<T> = { data: T | undefined; loading: boolean; error: string | null; retry: () => void }`. It refetches when `key` changes, and `load` is read through a ref.

- [ ] **Step 1: Rewrite the tests**: the index is fetched from `/content/index.json` with `cache: "no-store"` and `credentials: "omit"`; the detail is fetched from `/content/offenses/test-offense.json`; `getOffenseById("../admin")` rejects and `fetch` is not called; an HTML body (json() throws) gives "unexpected response"; 404 → "could not be found"; a network failure → "Check your internet connection"; a 404 from `getSourceCheck` gives null `checked_at`; `useResource` aborts on unmount and ignores a stale key's result.
- [ ] **Step 2: Run** `npm --prefix client test -- --runInBand src/services src/hooks/useResource` → FAIL.
- [ ] **Step 3: Implement** the above; the type guards check the presence and type of required fields.
- [ ] **Step 4: Run** the tests → PASS. `npm --prefix client run typecheck` fails only in files that Tasks 5–6 rewrite or delete.
- [ ] **Step 5: Commit** (together with Task 6 if typecheck must stay green for each commit).

### Task 5: On-device search

**Files:**

- Create: `client/src/utils/searchOffenses.ts`, `client/src/hooks/useOffenseSearch.ts`
- Delete: `client/src/hooks/useSearch.ts`, `client/src/hooks/useSearch.test.tsx`, `client/src/hooks/useOffenses.ts`
- Test: `client/src/utils/searchOffenses.test.ts`, `client/src/hooks/useOffenseSearch.test.tsx`

**Interfaces:**

- `searchOffenses(offenses: OffenseSummary[], query: string): OffenseSummary[]`. Normalise to lowercase, collapse whitespace and strip punctuation. An empty query returns `[]`. Every query token must be a substring of the offense's haystack (name + aliases + citation). Rank: name starts with the query (0) < name contains it (1) < alias contains it (2) < other (3), then by name.
- `commonOffenses(offenses: OffenseSummary[]): OffenseSummary[]`: those with `common_rank !== null`, sorted by rank.
- `useOffenseSearch(): { query: string; setQuery: (v: string) => void; results: OffenseSummary[]; common: OffenseSummary[]; total: number; index: Resource<ContentIndex> }`. Loads the index once through `useResource("index", getContentIndex)`; filtering is synchronous with no debounce.

- [ ] **Step 1: Write failing tests**: `"  INSURANCE"` matches an offense whose alias is "insurance"; `"reflect"` matches "Failing to wear reflective jacket"; multi-token `"carry licence"` requires both; a name prefix ranks above an alias match; empty → `[]`; `commonOffenses` orders by rank and drops nulls; the hook reports `index.error` from a rejected load and recovers on `retry`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(client): search offenses on device`.

### Task 6: Motorist screens and route pruning

**Files:**

- Modify: `client/app/(tabs)/_layout.tsx` (two tabs: `index` "Check", `disclaimer` "About"), `client/app/(tabs)/index.tsx`, `client/app/offense/[id].tsx`, `client/app/(tabs)/disclaimer.tsx`, `client/app/_layout.tsx` (stack screens: only `(tabs)` and `offense/[id]`), `client/src/i18n/en.ts`, `client/src/components/OffenseCard.tsx` (takes `OffenseSummary`; shows "Fine set in law: KSh N" when `instant_fine_kes` is set)
- Delete: `client/app/(tabs)/library.tsx`, `client/app/(tabs)/rights.tsx`, `client/app/category/`, `client/app/law/`, `client/app/provision/`, `client/src/data/categories.ts`, `client/src/data/library.ts`, `client/src/components/CategoryCard.tsx`, `client/src/components/ProvisionLink.tsx`, plus any other component left unused (check with grep)
- Create: `client/src/components/FineSummary.tsx`
- Test: `client/src/components/FineSummary.test.tsx`, `client/app/__tests__/home.test.tsx` (or the closest location Jest picks up that is outside `app/`, to avoid creating a route; use `client/src/screens.test.tsx` if `app/__tests__` would become a route)

**Interfaces:**

- `FineSummary({ offense }: { offense: Offense }): React.JSX.Element`. When `instant_fine_kes` is set: heading "Fine set in law", the amount as `KSh 1,000` (format with `en-KE`), "{instant_fine_act}, {instant_fine_section}", a source link to `instant_fine_source_url`, and `en.instantFineNotice`. Otherwise: heading `en.penalties`, the full `penalty_text`, `en.penaltyNotice` and the penalty source link. **Never** shows a number derived from `penalty_text`.
- New `en` strings (exact): `heading: "What were you stopped for?"`, `introduction: "Look up a traffic offense and read what Kenyan law sets as the penalty, with its official source."`, `searchPlaceholder: "Search, e.g. insurance, speeding, licence"`, `commonHeading: "Common traffic stops"`, `noOffenses: "No traffic offenses have been published yet. Each one is checked against the official source by a lawyer before it appears here."`, `noResults: "No published offense matches your search. An absent result does not mean the conduct is lawful."`, `instantFineNotice: "This is the instant fine set in the cited schedule for this offense. It is not a demand, a receipt or a prediction of a court's decision. Bail and bond are separate from fines."`. Keep `disclaimer`, `penalties`, `penaltyNotice`, `coverage`. Drop `casesNotice`.
- Offense screen order: name; citation; "Checked {date} · later changes may apply"; `FineSummary`; a "Show the offense wording" toggle (Pressable, `accessibilityState={{ expanded }}`) revealing `defining_text` and its source link; the share button. No judgments and no provision links.
- Home: heading, introduction, search bar, common chips when the query is empty and `common.length > 0`, results list, `RequestState` for the index, empty/no-results text, `en.coverage`.
- About: scope narrowed to traffic offenses; "Sources last checked: {date}" from `getSourceCheck` when not null; the privacy text minus the judgments wording.

- [ ] **Step 1: Write failing tests**: `FineSummary` with `instant_fine_kes: 1000` renders "KSh 1,000" and the act/section; with null it renders the penalty text, and no "KSh" appears anywhere. The home screen with an empty index renders `en.noOffenses`, with a mocked index renders the common chips, and with `searchOffenses` filtering renders the matching card.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**, then run `node client/scripts/generate-routes.cjs` and `grep -r "library\|judgment\|/law/\|/provision/\|/category/" client/app client/src` to confirm no references remain.
- [ ] **Step 4: Run** `npm --prefix client run typecheck && npm --prefix client test -- --runInBand` → PASS.
- [ ] **Step 5: Commit** `feat(client): narrow the app to motorist offense lookup`.

### Task 7: PWA shell and Vercel hosting

**Files:**

- Create: `client/public/manifest.webmanifest`, `client/public/icons/icon-192.png`, `client/public/icons/icon-512.png`, `client/public/icons/apple-touch-icon.png` (180), generated from `client/assets/images/icon.png` with Pillow (a one-off command, not a committed script), `client/public/index.html` (Expo's SPA template customised: manifest link, `theme-color` `#6B3A2A`, `apple-mobile-web-app-capable`, apple touch icon, viewport, `lang="en"`), `client/vercel.json`
- Modify: `client/app.json` (`web.name`, `web.shortName`, `web.themeColor`, `web.backgroundColor`), `.github/workflows/ci.yml` (client job: assert `dist/manifest.webmanifest` and `dist/content/index.json` exist after `export:web`)
- Test: CI assertion, plus a local `export:web` check

**Interfaces:**

- Manifest: `name "Sheria Check"`, `short_name "Sheria Check"`, `start_url "/"`, `scope "/"`, `display "standalone"`, `background_color "#FAFAF8"`, `theme_color "#6B3A2A"`, icons 192 and 512 (512 also `purpose: "maskable"` only if the safe area allows; otherwise `"any"`).
- `vercel.json`: `buildCommand "npm run export:web"`, `outputDirectory "dist"`, `installCommand "npm ci --no-audit --no-fund"`, rewrites `[{ "source": "/((?!content/|icons/|manifest.webmanifest|_expo/|assets/).*)", "destination": "/index.html" }]`. Headers: `/content/(.*)` → `Cache-Control: public, max-age=0, must-revalidate`; all routes → `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: DENY`.
- No service worker.

- [ ] **Step 1:** Generate the icons; write the manifest, `index.html` and `vercel.json`.
- [ ] **Step 2: Run** `npm --prefix client run export:web` and check that `client/dist/manifest.webmanifest`, `client/dist/content/index.json`, `client/dist/icons/icon-512.png` exist, and that `client/dist/index.html` contains `rel="manifest"`. If Expo ignores `public/index.html`, use the documented mechanism for SDK 57 (`app/+html.tsx` applies only to static output; check the docs) and note which one worked.
- [ ] **Step 3:** Add the CI assertions.
- [ ] **Step 4: Commit** `feat(client): installable PWA shell and Vercel config`.

### Task 8: Source watch

**Files:**

- Create: `scripts/watch_sources.py`, `server/data/watched-sources.json` (`{"sources": []}`; documented entry shape: `id`, `url`, `permission_reference`, `approved_sha256`, `format` ("akn" | "pdf"), `enabled`), `.github/workflows/source-watch.yml`
- Test: `scripts/test_watch_sources.py`

**Interfaces:**

- `check_sources(manifest: dict, workdir: Path, fetch=fetch_legal_source.download, now: datetime) -> dict` returns `{"checked_at": iso, "sources": [{"id", "status": "unchanged"|"changed"|"error"|"disabled", "sha256"?: str, "error"?: str}]}`. Disabled entries are never fetched. A changed file is kept at `workdir/<id>.<ext>` with its provenance sidecar.
- `main()`: writes `client/public/content/source-check.json` as `{"checked_at": <iso or null>}`. `checked_at` is set only when at least one source is enabled and all enabled sources are unchanged; otherwise the previous value is kept. Writes `source-watch-report.json` in the workdir and exits 0 (all unchanged or none enabled), 3 (changed) or 1 (errors).
- Workflow: `schedule: cron "0 5 * * 1"` plus `workflow_dispatch`; `permissions: contents: write, pull-requests: write`. Runs the script with `workdir=$RUNNER_TEMP/watch`. On exit 3, copies changed files into `server/data/watch/` and opens a PR "Source change detected — legal review required" with the report in the body via `gh pr create`, using `GITHUB_TOKEN`. On exit 0 with a diff in `source-check.json`, opens or updates the PR "Update sources-checked date". It never runs the export and never publishes.

- [ ] **Step 1: Write failing tests** (fake `fetch`): a disabled source is not fetched and `checked_at` stays unchanged; an unchanged hash → "unchanged" and `checked_at` is set; a different hash → "changed" and exit code 3; a fetch exception → "error" and exit 1; no enabled sources → exit 0 and `checked_at` stays unchanged.
- [ ] **Step 2: Run** `cd scripts && python3 -m unittest test_watch_sources` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS, then `python3 -m unittest discover -s scripts -p 'test_*.py'` → PASS.
- [ ] **Step 5: Commit** `feat(data): weekly source watch that proposes reviewed updates`.

### Task 9: Docs and project rules

**Files:**

- Modify: `AGENTS.md` (Product: motorist traffic-offense lookup, PWA on Vercel, online-only release one, native targets dormant; Stack line; publication flow including export), `README.md` (current implementation, local dev with `export:content`, Vercel), `docs/ROADMAP.md`, `docs/DEPLOY.md` (Vercel section: project root `client`, no env vars needed, domain; the Docker/nginx path remains for the private core), `docs/ARCHITECTURE.md`, `docs/CONTENT.md` (instant-fine fields, `common-offenses.json`, export step, source watch)

- [ ] **Step 1:** Edit the docs; there are no stale mentions of the library, judgments or rights tabs as live features.
- [ ] **Step 2: Run** `npx prettier --check` on the changed docs (repo root) → PASS.
- [ ] **Step 3: Commit** `docs: motorist PWA scope, export and Vercel deployment`.

### Task 10: Full verification

- [ ] Run: `npm --prefix client run typecheck`, `npm --prefix client test -- --runInBand`, `npm --prefix client run export:web`, `npm --prefix server run validate:data`, `npm --prefix server run build`, the server tests against `sheria_check_test`, `python3 -m unittest discover -s scripts -p 'test_*.py'`, `python3 scripts/verify_data.py`. All pass.
- [ ] Serve `client/dist` locally (`npx serve -s client/dist` is not a dependency; use `python3 -m http.server` from `client/dist` for a static smoke test) and load `/`, `/offense/does-not-exist` and `/manifest.webmanifest`.
