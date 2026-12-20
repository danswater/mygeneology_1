<!-- bmad:context -->
<!-- Verified 2026-12-20 against 46f0b06. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## MyGeneology

A private family-tree website for one extended family. Next.js web service and Go API on Google Cloud Run (Singapore), with Supabase for Postgres, sign-in and photos. Planning lives in `_bmad-output/initiative-mygeneology-v1/`; tickets are GitHub Issues on danswater/mygeneology_1. No application code exists yet; story S1 (issue #2) creates the folder layout.

## Policy

- Never push to `main`; work on a branch named as in `docs/coding-standards.md` (Branches) and open a pull request.
- Never edit `_bmad/` or `_bmad-output/`; planning changes go through the BMad planning skills.
- Use invented families only in tests, fixtures, seed data, screenshots, issues and commit messages, because this repository is public; never commit real names, photos, emails, addresses or GEDCOM files.
- Keep secrets in environment variables; commit `.env.example` with placeholders, never `.env`.
- Prefix a web variable with `NEXT_PUBLIC_` only when the browser may see it; database and storage keys belong to the Go API alone (AD-2).
- Log ids only; never names, birth dates, addresses, emails or tokens.
- Change the schema only with a new goose migration in `api/migrations/`; never edit a merged one.
- Never hand-edit generated API types; change `api/openapi.yaml` and regenerate (AD-13).

## Where things are

- Before writing Go, TypeScript, React or StyleX, read `docs/coding-standards.md`.
- Architecture decisions AD-1 to AD-14 and the full conventions table: `_bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md`.
- Family record epic: tech design (AD-15 to AD-22) and `contract.yaml` in `_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/`; screens in `EXPERIENCE.md` and `DESIGN.md` beside it.
- Building a story? Its requirements and verification table are in its file under `tickets/epic-family-record/tickets/`; the GitHub issue mirrors it.

## Running and verifying

- TODO (S1): Go 1.27.5 build, golangci-lint and `go test -race` commands for `api/`.
- TODO (S1): Node 26 LTS web commands: lint, typecheck, Vitest 5.1.2.
- TODO (S1): Playwright 1.66.0 end-to-end and privacy tests in `tests/`.
- TODO (S1): goose 3.30.2 migrations; oapi-codegen 2.9.0 and openapi-typescript 7.13.0 generation.

## Conventions that differ from defaults

- Only the Go API reads or writes the database and photo storage; the web service uses Supabase for sign-in only and calls the API for data.
- People, relationships and photos go through the API's `record` package; other packages call it, never its tables.
- Style with StyleX only, using tokens from `web/app/tokens.stylex.ts`; no Tailwind, CSS modules or inline style objects.
- Return API errors only as `{ "error": { "code", "message" } }`.
- Use the PRD's nouns in code: person, relationship, relative, admin, fill-in link, submission, gap question.

<!-- /bmad:context -->
