---
title: 'Tita Marie starts the record'
type: feature
ticket: '1'
created: '2026-12-20'
status: built
baseline_revision: 'c403c8164b19a7bf8279e7e9f27710d57362b12c'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-tita-marie-starts-the-record.md
  - _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html
  - docs/coding-standards.md
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-01, E01-REQ-02, E01-REQ-09, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15, E01-REQ-32, E01-REQ-43; INV-2; OKR-1

**Problem:** No code exists. The admin cannot sign in, become the admin, or add the first people, and later stories have no layout, contract, tokens or checks to build on.

**Approach:** Lay the spine's structural seed (`api/`, `web/`, `tests/`), make contract.yaml `api/openapi.yaml` plus `invalid_field`, and build a tracer bullet first: admin sign-in → `GET /me` → add person → profile. Then widen to every field, partial dates, warnings, photos, offline page, and the lint, secret-scan and CI checks.

**Decisions (2026-12-20, owner):**
- Toolchain: the agent installs Go 1.27.5, libvips 8.19 with HEIC, the Supabase CLI, gitleaks, golangci-lint and goose with Homebrew, and Node 26 through a version manager.
- Development and automated tests use a local Supabase stack in Docker through the Supabase CLI; Mailpit catches sign-in emails. The Singapore cloud project is used only for the phone check.
- CI starts the local Supabase stack and runs Playwright with the Go and Vitest tests on every pull request.
- The sign-in pages name the family and the admin from server-only `FAMILY_NAME` and `ADMIN_NAME`, falling back to "The family record" and "ask the family admin". Real names are never committed.

## Boundaries & Constraints

**Always:** INV-2 — a visitor without access sees the Sign in page and the API returns no person data. Only the Go API holds database and storage keys; the web uses Supabase's public key for sign-in only (AD-2, AD-15). The API works out the viewer from the Supabase token on every request (AD-12, AD-16). Every `POST /sign-in-requests` returns the same 202. Photos are stored only as two metadata-free JPEGs (1200 px, 240 px), served by 1-hour signed links (AD-18). Errors use `{ "error": { "code", "message", "details"? } }`. Logs carry ids and error codes only. Test data, fixtures and screenshots use invented families only.

**Never:** invitations, relatives' sign-in or the `relative` table (S3, 1.3); relationships, the Family card or `parent_link`/`spouse_link` (S2, 1.2); privacy shaping for relatives and the empty-field rule for relatives (S3, 1.3); search, hide, restore, `hidden_at`, `unaccent` (S4, 1.4); analytics, Cloud Run deployment, backups (S5, 1.5). No Tailwind, CSS modules or inline styles. No hand-edited generated types. No edits under `_bmad/` or `_bmad-output/` except this plan.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-01 | Other address, no admin yet | `POST /sign-in-requests` with a non-admin email | 202, "Check your email" page | No email sent; nothing logged but a request id |
| E01-REQ-02 | Admin's first verified sign-in | Admin email token on `GET /me` | `{ role: "admin" }`; one `app_admin` row | A second, different user never becomes admin |
| INV-2 | Signed out | Open `/people/{id}` | Sign in page; API answers `not_found` with no person data | No token → 404 |
| E01-REQ-09, E01-REQ-43 | Add Lola, sex left empty | Every field but sex | 201, profile opens, sex `unknown` | No error expected |
| E01-REQ-10 | Partial birth dates | 1941 about; 1941-03; 1941-03-12 | Stored apart; shown "about 1941", "March 1941", "12 March 1941" | Day without month → 422 `invalid_field` |
| E01-REQ-11 | Death date added | Status living, death year 2020 | Saved as `deceased` | No error expected |
| E01-REQ-12 | Death before birth | Birth 1950, death 1940; birth 1941 + death March 1941 | First: 422 `death_before_birth`, banner, both date fields outlined, nothing saved; second: saved | Compare only parts both dates have; "about" is not exempt |
| Contract | Empty first name | `firstName: ""` | 422 `invalid_field`, `details.field: "firstName"`, nothing saved | — |
| E01-REQ-13 | Second Richard Santos, born 1969 | Same first, last name and birth year, any case or accents | 409 `possible_duplicate`, `details.matches` names him; banner links to him | Repeat with `acknowledgeWarnings: true` saves; no birth year → no match |
| E01-REQ-14 | Photo limits | 21 MB JPEG; GIF; JPEG named `.png` | 422 `photo_refused` with size reason; with type reason; accepted | Judged by bytes, not name |
| E01-REQ-15 | Edit every field | `PATCH /people/{id}` | Each change shows on the profile | Same validation as add |
| E01-REQ-32 | Database down | Any page | Offline page with "Try again"; API 503 `database_unavailable` | No error text, stack or code shown |

</frozen-after-approval>

## Code Map

Greenfield: nothing to reuse. Repo today holds only `AGENTS.md`, `CLAUDE.md`, `docs/coding-standards.md`, `.gitignore` and planning files.

- `_bmad-output/.../arch-epic-family-record/contract.yaml` -- source for `api/openapi.yaml`; copy, then add `invalid_field`. Never edit the source.
- `_bmad-output/.../ux-epic-family-record/DESIGN.md` front matter -- 14 colours each with a `-dark` key, typography, rounded, spacing (numeric keys need names), and component composites.
- `_bmad-output/.../ux-epic-family-record/EXPERIENCE.md` -- screen copy, partial date input, state patterns, voice. It wins over the mockup, and DESIGN wins over the mockup's off-token values.
- Arch epic "Data schema" -- `person` (without `hidden_at`) and `app_admin` (at most one row); partial-date check constraints; RLS on, no policies.
- Arch epic "Stack" -- StyleX through `withStylex` from `@stylexjs/postcss-plugin/next` with the Babel compiler; not `@stylexjs/nextjs-plugin`.

## Tasks & Acceptance

**Execution:** (tracer bullet T1–T5, then widen)
- [x] Toolchain -- install the tools in Decisions; record the versions in Implementation Notes -- owner decision
- [x] `supabase/config.toml`, `supabase/templates/magic_link.html` -- local stack: sign-ups off, Data API off, private `person-photos` bucket, Magic Link template pointing at `/auth/confirm` -- AD-2, AD-15
- [x] `api/go.mod`, `web/package.json`, `tests/package.json`, `.env.example`, `api/.env.example`, `web/.env.example` -- scaffold at the pinned versions -- the spine's seed
- [x] `api/openapi.yaml`, `api/oapi-codegen.yaml`, `api/internal/apigen/`, `web/lib/api/` -- copy the contract, add `invalid_field` (422, `details.field`) to the Error description and to the people calls, then generate Go server types and TS types plus an `openapi-fetch` client -- AD-13
- [x] `api/migrations/00001_person_and_app_admin.sql` -- create `person` and `app_admin` with checks, a single-row admin constraint, RLS on, and Down -- AD-5, schema
- [x] `api/internal/shared/` -- partial date (validate, compare by common parts, convert to and from columns), API errors, pgx pool with unavailable → `database_unavailable` -- AD-5, E01-REQ-32
- [x] `api/internal/access/` -- `Viewer` from the Supabase JWT (JWKS), admin bootstrap on the first verified admin-email token in one transaction, sign-in requests that send a link only for the admin email via Supabase Auth -- AD-15, AD-16, E01-REQ-01/02
- [x] `api/internal/record/` -- create, patch and get (admin shape), `PUT /me/person`, death sets deceased, death-before-birth, duplicate check (case- and accent-insensitive in Go), `acknowledgeWarnings` -- E01-REQ-09 to 13, 15, AD-17
- [x] `api/internal/record/photo*.go` -- sniff type from bytes, cap 20 MB, govips autorotate, strip metadata, write 1200/240 px JPEGs to `person-photos/{person_id}/{photo_id}-large.jpg|-thumb.jpg`, delete the old ones, batch-sign 1-hour links, one upload at a time -- AD-18
- [x] `api/internal/httpapi/`, `api/cmd/api/main.go` -- thin handlers, OpenAPI request validation, slog JSON, wiring -- spine conventions
- [x] `web/app/tokens.stylex.ts` -- every DESIGN.md token as `defineVars`, colours with a dark value under `@media (prefers-color-scheme: dark)` -- Setup check
- [x] `web/lib/supabase/`, `web/lib/logger/`, `web/proxy.ts` -- sign-in session (public key), API calls from the server with the token, logger with ids and codes only -- AD-2, Standards
- [x] `web/app/` routes and `web/modules/{access,person}/` -- Sign in, Check your email, Sign-in link page (`/auth/confirm` with a "Sign in" button that verifies `token_hash`), Add yourself first, Add and Edit person, Profile, Offline, Not available; banners, partial date input, photo picker -- EXPERIENCE copy
- [x] `web/utils/formatPartialDate.ts` -- the shared display format -- E01-REQ-10
- [x] `web/eslint.config.mjs`, `api/.golangci.yml`, `.gitleaks.toml`, `.githooks/pre-commit`, `.github/workflows/ci.yml` -- the lint rules in the story, gitleaks as a hook and in CI, CI runs lints, gitleaks, generation with a clean-diff check, Go and Vitest tests, and Playwright on the local Supabase stack -- Standards
- [x] Tests: Go table tests (partial date, duplicate match, death-before-birth, photo sniff and sizes, sign-in request), Go integration tests on Postgres, Vitest (`formatPartialDate`, forms), Playwright in `tests/e2e/` against the local stack, reading links from Mailpit, for the rows marked end-to-end -- Verification table

**Acceptance Criteria:**
- Setup (AD-13): WHEN type generation runs on a clean checkout, the system shall leave no diff.
- Setup: The tokens file shall hold every DESIGN.md colour with its dark value.
- Design: WHILE the admin has no own person, the system shall show "Add yourself first, then your family." after sign-in; WHEN she has linked one, the system shall open her profile.
- Design: WHEN the admin adds a person, the system shall open the new profile.
- AD-18: WHEN a HEIC with GPS and rotation is saved, storage shall hold only two upright JPEGs with no metadata.
- AD-18: WHEN a signed photo link is over 1 hour old, it shall no longer load.
- Standards: WHEN a `console.log`, a `../` import, an `enum` or `fmt.Println` is added, the matching lint shall fail and name the line.
- Standards: WHEN an invented Supabase service key is committed, the pre-commit hook shall refuse it, and CI shall fail if the hook is skipped.
- AD-2: The browser shall make no Supabase request except sign-in and signed `person-photos` links.

## Implementation Notes

- 2026-12-21, owner: a root `.env` (gitignored) holds `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `SUPABASE_JWKS_URL` for the Singapore cloud project. Use it only for the phone check; development and tests use the local stack's keys. Never print, log or commit its values. `ADMIN_EMAIL`, `FAMILY_NAME` and `ADMIN_NAME` are not set there yet: use invented values for the local stack and list what the owner must add.
- Do not commit, and leave the untracked BMad install files (`_bmad/`, `.claude/`, `skills-lock.json`) alone; the owner commits after review.

- 2026-12-21, build: toolchain installed — Go 1.27.5, libvips 8.19.0 (HEIF load via libheif), golangci-lint 2.16.0, gitleaks 8.30.1, goose 3.30.2, exiftool 13.68 (fixtures only) with Homebrew; Supabase CLI 3.7.0 from its GitHub release (checksum checked) because Homebrew refused the tap over the installed Xcode 16.2; Node 26.15.1 (npm 11.21.3) through `n`. oapi-codegen 2.9.0 and goose 3.30.2 are also pinned as `go tool` entries in `api/go.mod`.
- 2026-12-21, build: on macOS, cgo needs `PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig` to find Homebrew's keg-only libarchive (a libvips dependency).
- 2026-12-21, build: invented local values — `ADMIN_EMAIL=tita.admin@example.test`, `FAMILY_NAME=Reyes`, `ADMIN_NAME=Tita Marie` (tests only). The owner must add `ADMIN_EMAIL`, `FAMILY_NAME` and `ADMIN_NAME` to the root `.env` for the phone check, then set the cloud project's Magic Link template to `supabase/templates/magic_link.html` and its Site URL to the web address.

## Plan Change Log

- 2026-12-21, build: Supabase CLI 3.7.0 generates `config.jsonc`; `supabase/config.toml` (the plan's name) is still read and is used. `[auth.email] enable_signup` must stay true (false turns the email provider off); `[auth] enable_signup = false` blocks new users.
- 2026-12-21, build: StyleX 0.19.2 ships no `@stylexjs/postcss-plugin/next` wrapper (`withStylex`), so the web uses the PostCSS plugin plus `babel.config.js` (`next/babel` + `@stylexjs/babel-plugin`), which Turbopack in Next.js 16 picks up on its own. `web/package.json` has no `"type": "module"` because the Next.js Babel loader refuses `.cjs`/`.mjs` configs.
- 2026-12-21, build: TypeScript 7.0.2 has no JavaScript compiler API, which Next.js, typescript-eslint (<6.1) and openapi-typescript (^5) need. `npm run typecheck` runs TypeScript 7.0.2 (aliased as `typescript-7`); those tools get TypeScript 5.9.3. ESLint resolved to 9.39.5 to fit eslint-config-next's plugins.
- 2026-12-21, build: the browser makes no Supabase request at all except signed photo links: the "Sign in" button verifies `token_hash` in a server action, and the proxy refreshes the session on the server. No `NEXT_PUBLIC_` variable is needed.
- 2026-12-21, build: `PATCH /people/{id}` replaces every field (empty clears it); the duplicate warning runs on add only. Unbuilt calls from later stories answer `not_found`.

## Review Triage Log

Review 1 (quick lens, plus one orchestrator finding), 2026-12-21:

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| 1 | `access/signin.go` sends the link in a goroutine after the 202 | high | The spine scales both services to zero, so Cloud Run gives CPU only during a request. The goroutine can stall, and the admin may never get a link. "Same reply" in AD-15 is about the reply, not its timing. | patch |
| 2 | `web/proxy.ts`: a database outage sends viewers to Sign in, not Offline | medium | `getClaims()` errors are dropped and read as signed out. Auth shares Postgres, so a refresh during an outage fails, and E01-REQ-32 is missed for those viewers. | patch |
| 3 | `.env.example` files: `DATABASE_URL`/`API_URL` missing from the root file; `api/.env` is never read | low | `loadConfig` reads only `os.Getenv`, and the root example lacks both keys. The owner's phone check would fail to start. | patch |
| 4 | Nothing turns on the pre-commit hook in a fresh clone | medium | `core.hooksPath` is set only by a comment in the hook, so on a fresh clone the acceptance criterion fails locally. | patch |
| 5 | No test shows a link over 1 hour old is refused | low | The test checks only `exp - iat == 3600` and that a fresh link loads, so the acceptance criterion is unproven. | patch |
| 6 | `isHEICBrand` accepts AVIF with major brand `mif1`/`msf1` | low | The Go and TS sniffers accept generic HEIF brands without checking for AVIF compatible brands. | patch |
| 7 | `savePerson` self mode ignores a failed `PUT /me/person` | low | Real, but it needs the API to fail between two calls a moment apart, and the fix needs new copy and a new result branch. | reject |
| 8 | Literal sizes, weights, radii and colours instead of tokens | medium | Breaks the coding standards' StyleX rule. Several of these have tokens already (`fontWeight.strong`, `colors.onPrimary`, `radii`, `space`), and off-token mockup values must snap to DESIGN tokens. | patch |
| 9 | `Avatar` uses a dynamic style function | low | StyleX dynamic styles become inline `style` attributes, against AGENTS.md and the standards. A static map of the 10 colours fixes it. | patch |
| 10 | Routes import `@/modules/*/services` rather than the module `index.ts` | low | `services/` is the module's own services index. Re-exporting server-only services from a module index that client components import risks bundling server code into the client, so the fix is not a direct correction. | reject |
| 11 | No loading skeleton for Profile and Edit | low | The EXPERIENCE State Patterns Profile row asks for skeleton blocks, and the diff has no `loading.tsx`. The Family block is S2 (1.2). | patch |
| 12 | The CI generation check misses untracked files, and CI skips the `tests/` typecheck | low | `git diff --exit-code` ignores untracked files. | patch |
| 13 | `PATCH /people/{id}` skips the duplicate check (orchestrator) | medium | The frozen matrix's E01-REQ-15 says "Same validation as add", and contract.yaml lists 409 on PATCH. The duplicate check runs on add only. | patch |

## Design Notes

- **Sign-in link page:** the Supabase "Magic Link" email template points at `{SITE_URL}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. The page verifies only when "Sign in" is tapped, so an email scanner can't spend the link (AD-7).
- **Admin bootstrap:** for the admin email, the API creates the Supabase user if it is missing, then asks for the link. `access` inserts `app_admin` only when the verified token's email equals `ADMIN_EMAIL` and no row exists, relying on the single-row constraint so two concurrent first sign-ins can't both win.
- **Duplicate match:** select candidates by `birth_year`, then compare first and last names in Go after NFD and removing combining marks, case-folded. This keeps `unaccent` in S4.
- **Pronoun in the duplicate banner:** "his", "her" or "their", from the match's sex.
- **Names in copy:** read `FAMILY_NAME` and `ADMIN_NAME` on the server only, never with `NEXT_PUBLIC_`.
- **Package manager:** npm. The web and tests are separate packages; no workspace.
