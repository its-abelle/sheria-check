# Sheria Check

An anonymous, installable web app for Kenyan motorists. Look up a traffic offense and read the penalty set in law, including the instant fine where the Traffic (Minor Offences) Rules fix one, with its official source.

**Sheria Check provides legal information, not legal advice. It is not a lawyer. Seek advice from a qualified advocate about your circumstances.**

## Current implementation

- Motorist-only Expo web app (PWA): search plus a list of common traffic stops, and an offense page showing the instant fine or the statutory penalty wording, its source and check date. Hosted on Vercel as static files; online-only in this release.
- Private content core: Express/PostgreSQL with draft imports, source verification metadata, publication gates and history. It is not deployed publicly. `npm --prefix server run export:content` writes only published records to `client/public/content/`.
- Weekly source watch (`.github/workflows/source-watch.yml`) that proposes pull requests for legal review and never publishes. It fetches nothing until an authorized source is added to `server/data/watched-sources.json`.
- Source texts rather than generated legal explanations. No accounts, offline store, personal-case histories or identifying analytics. Search runs on the device.
- The supplied Traffic Act bundle contains **153 unverified draft sections and five draft offense references**, extracted from the local official 26 April 2024 PDF. It is **not** an approved launch corpus, and the Minor Offences Rules are not yet imported. Nothing is published until the consulting lawyer reviews it. Native app-store releases, judgments, the law library, translations and AI are deferred.

## Local development

Use Node 22 and npm, Docker Compose, and Expo Go or a development build compatible with the pinned Expo SDK.

```sh
docker compose up db -d
cd server
npm ci
cp .env.example .env
npm run migrate:dev
npm run seed:dev
npm run dev
```

In another terminal:

```sh
cd client
npm ci
npm run web
```

The web app reads `client/public/content/` from the same origin. After publishing in the content core, refresh it with `npm --prefix server run export:content -- ../client/public/content` and commit the result; merging to `main` deploys it. `EXPO_PUBLIC_CONTENT_URL` overrides the content location (native development only). Never place secrets in `EXPO_PUBLIC_` variables.

Open `/admin` on the local API to import and publish reviewed content. The admin token is held only in memory. See [content workflow](docs/CONTENT.md), [architecture/API](docs/ARCHITECTURE.md), [deployment](docs/DEPLOY.md), and [roadmap](docs/ROADMAP.md).

For populated visual previews without publishing unverified law, use the isolated [visual testing guide](docs/VISUAL_TESTING.md).

## Checks

```sh
npm --prefix client run typecheck
npm --prefix client test -- --runInBand
npm --prefix server run validate:data
npm --prefix server run build
# Dedicated PostgreSQL test database whose name ends in _test:
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/sheria_check_test npm --prefix server test
python3 scripts/verify_data.py
```

Integration tests create isolated schemas and never drop the database. TypeScript, tests, data validation, web/native JavaScript exports and Docker image builds run in CI. Exports do not replace signed builds and real-device validation.
