# Motorist PWA: design

Date: 30 December 2026. Status: draft for approval.

## Intent

Kenyan drivers, starting with ride-hailing (Uber, Bolt) drivers, are stopped for minor traffic offenses. They often do not know the lawful penalty, so they pay officers far more than the law sets (for example KSh 2,000 handed over for an offense whose lawful fine is a few hundred). Sheria Check narrows to one job: **during or after a traffic stop, a driver can find the offense they are accused of and privately read what the law says, including the penalty set in law, with its official source.** The driver decides how to handle the stop. The app informs; it does not advise.

This is the first product on a reusable legal-content core. The owner's long-term aim is to grow that core into a broad law-and-judgments API platform. That is a separate later project (see Non-goals), but release-one choices must not block it: the content core stays the single source of truth, and the client reads data only through one data layer.

## Users and the moment of use

- Primary: ride-hailing drivers, who already have mobile data on.
- Typical use: at the roadside, officer present, phone in hand. The screen is for the driver only; it is not shown to the officer. Secondary use: checking before or after a stop.
- Needs: open from the home screen in seconds, find the offense in a few taps, read the penalty and source clearly.

## Goals

1. An installable web app (PWA) hosted on Vercel, usable on Android and iPhone browsers.
2. Search bar plus a short list of common traffic offenses on the home screen.
3. Each offense page: offense wording, the penalty set in law (including the instant-fine amount where the Traffic (Minor Offences) Rules fix one), the instrument/rule/section, an official source link and the date checked.
4. Only content approved by the project's consulting lawyer reaches drivers.
5. An automatic weekly source watch that proposes updates for review and never publishes on its own.
6. Scales with traffic at near-zero cost; can move to a live API later without rewriting screens.

## Non-goals (release one)

- General law library, non-traffic offenses, judgments and judgment references, and rights topics unrelated to traffic stops.
- Native Android/iOS store releases. The Expo native targets stay in the code but are not built or released.
- Offline mode. Release one is online-only (drivers have data); offline comes in a later release.
- Public API, accounts, reporting, analytics that identify users, translations, explanations, AI.
- The law-and-judgments API platform. That is project two, brainstormed after this ships and after source permissions are in place.

## Anti-goals (failure even if it works)

- Showing an amount the lawyer has not approved, or an amount that is out of date or wrong.
- Turning a maximum penalty into a stated "fine", or inventing an amount where the law sets none.
- Telling drivers to refuse, argue with, or report an officer; deciding guilt; predicting outcomes.
- Collecting anything about who searched for what.
- A slow or broken first load at the roadside.

## Constraints

- Existing project rules in `AGENTS.md` and `docs/CONTENT.md` still apply: source verification, rights basis, version-specific IDs, no invented amounts, bail/bond kept separate from fines, privacy-safe logging, no unapproved content published.
- Kenya Law's terms (checked 22 November 2026) require an authorized route for automated or bulk access. `docs/SOURCE_ACCESS_REQUEST.md` is still unsent. Until permission is granted, the source watch cannot fetch from Kenya Law; sources are obtained manually or from another authorized official source such as Kenya Gazette PDFs.
- The Traffic (Minor Offences) Rules are not in the repo yet. The 153 Traffic Act sections are unverified drafts.
- Stack stays Expo / Expo Router / NativeWind on the client and Express / PostgreSQL on the server.

## Approaches considered

|                | Approach                                                                                                                                            | Trade-off                                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A (chosen)** | The private server/database holds and approves content; each approved release is exported as static JSON files and deployed with the PWA on Vercel. | No live server for drivers: fast, cheap and handles any traffic. Each content change needs a redeploy of about 2 minutes, which suits content that changes a few times a year. |
| B              | Run the Express server on Vercel functions with hosted Postgres (Neon or Supabase).                                                                 | Live admin publishing, but it costs money, has more parts that can fail, and cold starts can add seconds to the first request at the roadside.                                 |
| C              | PWA on Vercel, server on Railway or Fly.                                                                                                            | Like B but with two hosts. Only worth it with daily content edits.                                                                                                             |

The user chose A, but rejected a hand-maintained content file. That is resolved by the automated source watch below. Live auto-publishing from sources was rejected because it bypasses lawyer review.

## Design

### Architecture

```
 official sources ──(weekly watch, GitHub Actions)──► PR with diff + alert
                                                          │ lawyer approves, owner merges
                                                          ▼
 private content core (Express + Postgres, local/private) ── publish ──► export script
                                                                          │
                                                       static JSON in client/public/content/
                                                                          ▼
                                       Vercel: Expo web export (PWA) + content files on CDN
```

- **Content core**: the existing server, database, migrations, review UI (`/admin`) and publication rules, unchanged in purpose. It is not deployed publicly in release one.
- **Export step** (new): a server script that reads only _published_ records and writes versioned static JSON, for example `content/index.json` (offense list for search and the common list, plus `generated_at`, `sources_checked_at` and a content version) and `content/offenses/<id>.json` (full offense detail with provision text and sources). It fails if any record lacks verification, rights basis or sources. The output is committed so every deployed state is reviewable in Git.
- **Client**: `client/src/services/api.ts` remains the only data layer. Its functions (`searchOffenses`, `getOffenseById`, status) read the static files instead of `/api/v1`. Search runs on the device over the index. Screens do not know where data comes from, so a later switch to a live API changes only this layer.
- **Hosting**: Vercel builds `expo export --platform web` and serves `client/dist` with an SPA fallback for direct links. No server functions and no environment secrets in the client.

### Content model change

Offenses already link a defining provision and a penalty provision. The instant-fine schedule needs:

- The Traffic (Minor Offences) Rules imported as their own instrument version, with each schedule entry as a version-specific provision.
- A structured instant-fine amount (KSh) on the offense **only** when the schedule fixes one, linked to the schedule provision it comes from and approved by the lawyer. Added through a new migration (003). Committed migrations are not edited.
- Where no fixed amount exists, the page shows the penalty wording as written (for example a maximum) and no amount.

### Screens

1. **Home**: search bar ("What were you stopped for?"), chips for about 8–10 common offenses (the lawyer confirms the list), and a short line saying the app is legal information and not a lawyer.
2. **Offense**: offense name; "Penalty set in law", showing the amount when fixed or the penalty wording otherwise; instrument, rule or section; official source link; "checked" date; expandable full provision text; brief not-a-lawyer notice.
3. **Traffic-stop rights card** (one screen): only lawyer-approved provisions on what happens if a fine is not paid on the spot, for example a notice or a court date. It quotes the source and gives no advice. Omitted from release if not approved in time.
4. **About / disclaimer**: existing disclaimer screen, narrowed to the motorist scope, including when content was last checked.

The library, law, category, judgment and broader rights screens are removed from navigation. Remove or keep their code as the plan decides, but they must not be reachable.

Every screen keeps clear loading, empty, error and retry states; touch targets of 44px or more; readable contrast; text scaling; system fonts and the existing brown palette.

### PWA

- Web app manifest (name, short name, icons, theme colour, `display: standalone`, start URL) and Apple touch icons and meta tags so it can be added to the home screen on Android and iPhone.
- No offline caching of legal content in release one. If a service worker turns out to be needed for installability on target browsers, it must not cache content and must stay small.
- Content files are served with short cache lifetimes so drivers see an approved update soon after deploy.

### Source watch

- A weekly GitHub Actions job (also runnable by hand) fetches each tracked official source through `scripts/fetch_legal_source.py` (which records SHA-256 hashes and provenance) and compares it against the approved version.
- No change: it updates a recorded "sources checked" date through a small PR or commit, so the app can show when content was last checked.
- Change: it re-extracts the affected instrument into a draft bundle, opens a PR showing the text diff, and notifies the owner. Nothing is published until the lawyer approves the import and the owner merges.
- **Blocked on permission.** The job is only enabled for a source once an authorized access route exists, recorded through the existing permission reference. Until then, sources are checked manually on the same cadence.

### Publication flow

1. The lawyer reviews a draft (new offense or a watch-proposed change) against the official source.
2. The owner imports and publishes it in the private core (`/admin`); the core's publication gates apply.
3. The owner runs the export script and commits the generated files; CI validates them.
4. Merging to `main` deploys to Vercel.

## Decided by the user

- Motorists only, starting with ride-hailing drivers; the PWA ships first and the API platform is a later separate project.
- PWA on Vercel; no app-store release now.
- Online-only in release one; offline later.
- The screen is private to the driver; no "show the officer" mode.
- Search bar plus a short list of common offenses.
- A consulting lawyer reviews and approves all content.
- Approach A, with sources pulled and checked automatically rather than maintained by hand.

## My calls (correct any of these)

- The instant-fine schedule (Traffic (Minor Offences) Rules) is the priority content; first release targets 20–40 common offenses.
- Content is a set of static JSON files deployed with the app, split per offense; the existing server becomes the private content core.
- Source watch runs weekly on GitHub Actions and works by proposing PRs.
- One traffic-stop rights card, only if approved; otherwise left out.
- Expo native targets stay in the code but are not built or released.
- `AGENTS.md`, `README.md` and `docs/ROADMAP.md` are updated to the motorist scope, the Vercel/PWA deployment and the release-one online-only rule.

## Left to the builder

- The exact JSON file shapes and versioning, the search matching (keywords and synonyms, for example "reflective jacket" or "insurance"), Vercel config details, and how unreachable screens are removed.
- How the watch job notifies the owner (a GitHub PR notification is enough).
- Tests: the export gate (unpublished or unverified records never exported), the api.ts static reads (including abort and timeout), search behaviour, and the absence of removed routes.

## Outside the code (owner's track, in parallel)

1. Lawyer: confirm the common-offense list and review the Minor Offences Rules schedule entries.
2. Obtain an official copy of the Traffic (Minor Offences) Rules and current amendments, and record its rights basis.
3. Send (or revise) `docs/SOURCE_ACCESS_REQUEST.md` so the automated watch can run against Kenya Law; ask the lawyer about redistribution rights with the later API in mind.
4. A domain name for the Vercel deployment.
