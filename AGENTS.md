<!-- bmad:context -->
<!-- Verified 2026-12-23 against 74f2cf6. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## MyGeneology

A private family-tree website for one extended family. Next.js web service (`web/`) and Go API (`api/`) on Google Cloud Run (Singapore), with Supabase for Postgres, sign-in and photos; Playwright journeys live in `tests/`. Planning lives in `_bmad-output/initiative-mygeneology-v1/`; tickets are GitHub Issues on danswater/mygeneology_1.

## Policy

- Never push to `main`; work on a branch named as in `docs/coding-standards.md` (Branches) and open a pull request.
- Never edit `_bmad/` or `_bmad-output/`; planning changes go through the BMad planning skills.
- Use invented families only in tests, fixtures, seed data, screenshots, issues and commit messages, because this repository is public; never commit real names, photos, emails, addresses or GEDCOM files.
- Keep secrets in environment variables; commit `.env.example` with placeholders, never `.env`.
- Prefix a web variable with `NEXT_PUBLIC_` only when the browser may see it; database and storage keys belong to the Go API alone (AD-2).
- Log ids only; never names, birth dates, addresses, emails or tokens.
- Change the schema only with a new goose migration in `api/migrations/`; never edit a merged one.
- Never hand-edit generated API types; change `api/openapi.yaml` and regenerate (AD-13).
- Never hand-edit generated query code in `api/internal/*/internal/*db/`; change the feature's `sql/*.sql` and regenerate (BP-8).

## Where things are

- Before writing Go, TypeScript, React or StyleX, read `docs/coding-standards.md`.
- Before adding or changing an API call, follow the backend pattern (rules BP-1 to BP-8 and the add-an-endpoint recipe): `_bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md`.
- Architecture decisions AD-1 to AD-14 and the full conventions table: `_bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md`.
- Family record epic: tech design (AD-15 to AD-22) and `contract.yaml` in `_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/`; screens in `EXPERIENCE.md` and `DESIGN.md` beside it.
- Building a story? Its requirements and verification table are in its file under `tickets/epic-family-record/tickets/`; the GitHub issue mirrors it.

## Running and verifying

- Go 1.27.5, Node 26 and libvips 8.19 with HEIC support; Supabase CLI for the local stack.
- On macOS, prefix Go builds and tests with `PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig`; cgo cannot find libvips's libarchive otherwise.
- Go integration tests skip silently without a database: run `supabase start`, then in `api/` `go tool goose -dir migrations postgres "postgresql://postgres:postgres@127.0.0.1:54322/postgres" up` and `TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres go test -race ./...`.
- After changing `api/openapi.yaml`, run `go generate ./...` in `api/` and `npm run generate` in `web/`; CI fails on any diff in either generated file.
- After changing a `.sql` query file or adding a migration, run `go generate ./...` in `api/`; sqlc checks every query against the migrations, and CI fails on any diff under `api/internal`.
- Before `npx playwright test` in `tests/`, stop any server on port 3000 or 18080; Playwright reuses it instead of building the current code.
- Playwright truncates the local stack's people and admin; never point it at data you want to keep.
- Run `npm install` in `web/` once per clone; it turns on the gitleaks pre-commit hook, which refuses every commit until gitleaks is installed.

## Conventions that differ from defaults

- Only the Go API reads or writes the database and photo storage; the web service uses Supabase for sign-in only and calls the API for data.
- People, relationships and photos go through the API's `record` package; other packages call it, never its tables.
- Style with StyleX only, using tokens from `web/app/tokens.stylex.ts`; no Tailwind, CSS modules or inline style objects.
- Return API errors only as `{ "error": { "code", "message" } }`.
- Use the PRD's nouns in code: person, relationship, relative, admin, fill-in link, submission, gap question.

## Known pitfalls

- A merged pull request closes its issue but leaves the `backlog` label, so the ticket board still reads the story as backlog; remove the label after merge.

<!-- /bmad:context -->
