---
title: "Family record — epic technical design"
template: arch-epic
label: "Epic Technical Design"
version: 1.0.0
status: final
created: "2026-12-19"
updated: "2026-12-19"
sources:
  - ../epic-family-record.md
  - ../prd-epic-family-record/prd-epic-family-record.md
  - ../ux-epic-family-record/EXPERIENCE.md
  - ../ux-epic-family-record/DESIGN.md
  - ../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - ../../../initiative-mygeneology-v1.md
companions: [contract.yaml]
---

# Family record — epic technical design

## Table of Contents

- [Context and inherited spine](#context-and-inherited-spine): what the spine already fixes
- [Codebase grounding](#codebase-grounding): greenfield; S1 lays the folders
- [Story seam contracts](#story-seam-contracts): API calls, person shape, viewer, errors, events
- [Data schema and migrations](#data-schema-and-migrations): tables, columns, which story adds each
- [Component and state flows](#component-and-state-flows): sign-in, invitation, access, hide and restore
- [Invariants and decisions](#invariants-and-decisions): AD-15 to AD-22
- [Stack](#stack): StyleX, govips, libvips, age
- [Spine impact and deferred](#spine-impact-and-deferred): AD-3, Stack, deferred decisions, contract index
- [Open questions](#open-questions): the sex field in the epic PRD

## Context and inherited spine

Designs the [Family record epic](../epic-family-record.md) (CAP-1, CAP-2, CAP-3, CAP-8) from its [epic PRD](../prd-epic-family-record/prd-epic-family-record.md) requirements E01-REQ-01 to E01-REQ-42 and [Sally's UX design](../ux-epic-family-record/EXPERIENCE.md). Targets: tree growth (OKR-1), relatives coming back (OKR-4) and load time (OKR-5), all at Passable. Binding invariants: living-person privacy (INV-1), invite-only access (INV-2), load floor (INV-4), address privacy (INV-7).

Binding parent decisions from the [architecture spine](../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md): two Cloud Run services and Supabase (AD-1), family data only through `record` (AD-2), the viewer decides the shape of a person (AD-3, amended by this epic), two stored relationship kinds (AD-4), partial dates (AD-5), emailed-link sign-in (AD-7), events in our own table (AD-9), a copy outside Supabase (AD-11), only the web service calls the API (AD-12), one API description (AD-13), and measuring cold starts (AD-14).

## Codebase grounding

No application code exists. Story S1 creates the folder layout from the spine's [structural seed](../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md#structural-seed-and-operations): `api/` (Go, `internal/record`, `internal/access`, `internal/analytics`, `internal/shared`, `migrations/`), `web/` (Next.js), `tests/`. Story S1 also copies [contract.yaml](contract.yaml) to `api/openapi.yaml`; from then on `api/openapi.yaml` is the canonical contract (AD-13) and this file is history.

## Story seam contracts

The machine-readable contract is [contract.yaml](contract.yaml) (OpenAPI 3.1). The parts several stories and sibling epics depend on:

| Call | Story | Who | Covers |
| --- | --- | --- | --- |
| `POST /sign-in-requests` | S1, S3 | Anyone | E01-REQ-01, E01-REQ-03 |
| `GET /me` | S1 | Signed in | E01-REQ-02, E01-REQ-07 |
| `PUT /me/person` | S1 | Admin | Links the admin to her own person record |
| `POST /people`, `PATCH /people/{id}` | S1 | Admin | E01-REQ-09 to E01-REQ-13, E01-REQ-15 |
| `PUT /people/{id}/photo`, `DELETE /people/{id}/photo` | S1 | Admin | E01-REQ-14 |
| `GET /people/{id}` | S1, S2, S3 | Signed in | E01-REQ-20, E01-REQ-26 to E01-REQ-31 |
| `POST /parent-links`, `POST /spouse-links`, `PATCH` and `DELETE` on each | S2 | Admin | E01-REQ-16 to E01-REQ-19 |
| `PUT /people/{id}/invitation` | S3 | Admin | E01-REQ-04 to E01-REQ-06 |
| `DELETE /people/{id}/access` | S4 | Admin | E01-REQ-08 |
| `POST /people/{id}/hide`, `POST /people/{id}/restore`, `GET /hidden-people` | S4 | Admin | E01-REQ-22 to E01-REQ-25 |
| `GET /people?name=` | S4 | Signed in | E01-REQ-40 to E01-REQ-42 |
| `POST /events/appeared` | S5 | Signed in | E01-REQ-37 |
| `GET /activity` | S5 | Admin | E01-REQ-33, E01-REQ-34, E01-REQ-36, E01-REQ-38 |

**The person shape.** One `Person` object for every viewer. A field the viewer may not see is absent from the JSON, never null or masked (AD-3). Dates use the shared `PartialDate` shape `{ year, month?, day?, about }` (AD-5). For a living person seen by another relative, `birth` holds only `{ year, about }` and `address` holds only `{ city, country }`. `family` lists parents, spouses, siblings and children as `Kin` items `{ id, displayName, sex, relation, kind, photo? }`, where `relation` is `parent`, `spouse`, `sibling` or `child`, and `kind` is `biological`, `adoptive`, `step`, `current` or `former`. The web service turns `sex` plus `relation` plus `kind` into labels such as "Stepmother" or "Former wife" (Sally's KIN-1 rule); the API never sends display labels.

**The viewer.** `GET /me` returns `{ role: "admin" | "relative", personId? }`. The API works out the viewer from the Supabase token on every call (AD-12, AD-16).

**Errors.** One shape `{ "error": { "code", "message", "details"? } }` (spine conventions). Codes this epic adds:

| Code | HTTP | When |
| --- | --- | --- |
| `not_found` | 404 | Missing person, hidden person for a relative, forbidden call, removed relative |
| `possible_duplicate` | 409 | Name and birth year match; `details.matches` names them (E01-REQ-13) |
| `young_parent` | 409 | Parent younger than 12 at the child's birth (E01-REQ-19) |
| `own_ancestor` | 422 | Parent link makes a person their own ancestor (E01-REQ-18) |
| `death_before_birth` | 422 | E01-REQ-12 |
| `photo_refused` | 422 | Wrong type or over 20 MB; `details.reason` (E01-REQ-14) |
| `email_in_use` | 409 | Another relative holds the email; `details.personId` names them (E01-REQ-05) |
| `email_not_sent` | 502 | Invitation saved, email failed (E01-REQ-06) |
| `database_unavailable` | 503 | Database unreachable (E01-REQ-32) |

**Events (AD-9).** Names this epic defines: `profile_opened` (relative id, person id), `profile_appeared` (relative or admin id, duration in milliseconds, device `phone` or `other`). The Family tree epic adds `tree_opened` and `tree_appeared` with the same fields; the Contribute by link epic adds its own names through the same `analytics.Record` call.

## Data schema and migrations

Postgres, `snake_case`, UUID ids, goose migrations (spine conventions). Each story adds the migration for the tables it first needs.

| Table | Columns | Story |
| --- | --- | --- |
| `person` | `id`, `first_name`, `middle_name`, `last_name`, `nickname`, `sex` (`male`, `female`, `unknown`; default `unknown`), `birth_year`, `birth_month`, `birth_day`, `birth_about`, `death_year`, `death_month`, `death_day`, `death_about`, `living_status` (`living`, `deceased`, `unknown`), `address_line`, `city`, `country`, `photo_id`, `hidden_at`, `created_at`, `updated_at` | S1 (`hidden_at` in S4) |
| `app_admin` | `id`, `auth_user_id` (unique), `email`, `person_id` (nullable), `created_at`; at most one row | S1 |
| `parent_link` | `id`, `parent_id`, `child_id`, `kind` (`biological`, `adoptive`, `step`), `created_at`; unique (`parent_id`, `child_id`) | S2 |
| `spouse_link` | `id`, `person_a_id`, `person_b_id`, `status` (`current`, `former`), `created_at`; check `person_a_id < person_b_id`; unique pair | S2 |
| `relative` | `id`, `person_id` (unique), `email` (`citext`, unique), `auth_user_id` (nullable, unique), `status` (`invited`, `active`, `removed`), `invited_at`, `removed_at` | S3 |
| `activity_event` | `id`, `name`, `actor_id` (nullable), `person_id` (nullable), `duration_ms` (nullable), `device` (nullable), `occurred_at`; index (`name`, `occurred_at`) | S5 |

```mermaid
erDiagram
    PERSON ||--o{ PARENT_LINK : "parent or child"
    PERSON ||--o{ SPOUSE_LINK : "partner"
    PERSON ||--o| RELATIVE : "invited as"
    PERSON ||--o| APP_ADMIN : "is the admin"
    RELATIVE ||--o{ ACTIVITY_EVENT : "causes"
```

- Partial dates: month needs a year, day needs a month; a check constraint enforces both (AD-5).
- Search: `unaccent(lower(...))` over the four name columns, so "Pena" finds "Peña"; the `unaccent` extension is enabled in S4's migration.
- Photos live in the private bucket `person-photos` as `{person_id}/{photo_id}-large.jpg` and `-thumb.jpg` (AD-18).
- Rollback: every migration has a `-- +goose Down` that drops only what it added. Before real family data, migrations may be squashed; after, never.
- Row level security stays on with no public policies (AD-2).

## Component and state flows

Sign-in and invitation (AD-15):

```mermaid
sequenceDiagram
    participant P as Phone
    participant W as Web service
    participant A as Go API
    participant S as Supabase Auth
    P->>W: email on Sign in page
    W->>A: POST /sign-in-requests
    alt admin email, or relative invited or active
        A->>S: send sign-in link (no new user unless admin email)
    else anyone else
        A-->>A: send nothing
    end
    A-->>W: 202, same reply every time
    P->>W: opens link, taps "Sign in"
    W->>S: verify the link's token, set session cookie
    W->>A: GET /me with the session token
    A-->>W: role and own person id
```

Relative access states (AD-16):

```mermaid
stateDiagram-v2
    [*] --> invited: admin sends invitation
    invited --> active: first verified sign-in
    invited --> removed: admin removes access, or hides the person
    active --> removed: admin removes access, or hides the person
    removed --> invited: admin invites again
```

- A hidden person's `relative` row moves to `removed`. Restoring the person leaves it `removed` until a new invitation (E01-REQ-25).
- An invitation that fails to send leaves the row `invited`; the admin resends with the same call (E01-REQ-06).
- Every request re-reads the viewer's row, so a removal ends access on the next request (E01-REQ-08); the API also asks Supabase to sign the user out everywhere.

## Invariants and decisions

### AD-15 — Sign-in and invitations go through the API

- **Binds:** S1, S3, S4
- **Prevents:** A sign-in page that leaks which emails are invited, and a web service that holds Supabase's service key.
- **Rule:** The web service sends every sign-in request to the Go API. The web service holds only Supabase's public key.
- **Rule:** The Go API asks Supabase Auth to email a sign-in link only for the admin email address set at deployment or a relative whose status is `invited` or `active`.
- **Rule:** The Go API returns the same 202 reply for every sign-in request.
- **Rule:** The Go API sends invitations through Supabase Auth's invite call, using the Gmail sender (AD-7).
- **Rule:** The Supabase project keeps public sign-ups off, so only users the Go API created can get a link.
- **Why:** The web service's public key can reach Supabase Auth directly; with sign-ups off, that path gives no new account, and AD-16 refuses any removed user.

### AD-16 — The API works out access on every request

- **Binds:** all stories; the Family tree, Contribute by link and Family archive export epics
- **Prevents:** A removed or hidden relative who keeps a working session.
- **Rule:** `access.Viewer` verifies the Supabase token, then reads `app_admin` and `relative` on every request.
- **Rule:** IF the token's user is neither the admin nor a relative with status `invited` or `active` and a shown person, THEN the Go API answers `not_found`.
- **Rule:** WHEN a relative's first verified request arrives, `access` links the token's user to the `relative` row by email and sets the status to `active`.

### AD-17 — Warnings need an explicit go-ahead

- **Binds:** S1, S2
- **Prevents:** A duplicate or a young-parent link saved without the admin seeing the warning, or a warning that blocks her for good.
- **Rule:** IF a save matches a warning rule, THEN the Go API refuses it with `possible_duplicate` or `young_parent` and names the match.
- **Rule:** WHEN the same request repeats with `acknowledgeWarnings: true`, the Go API saves it.

### AD-18 — Photos are shrunk and cleaned on the server

- **Binds:** S1; the Family tree epic reads the thumbnails
- **Prevents:** 20 MB originals in a 1 GB free bucket, and phone photos leaking GPS location in their metadata.
- **Rule:** The Go API accepts JPEG, PNG or HEIC up to 20 MB, judged by the file's bytes, not its name.
- **Rule:** The Go API decodes with libvips through govips, applies the photo's rotation, removes all metadata, and writes two JPEGs: 1200 px and 240 px on the long edge.
- **Rule:** The Go API stores only the two JPEGs, never the original.
- **Rule:** `record` returns each photo as a signed link that expires after 1 hour, only to a viewer who may see that person.
- **Rule:** `record` signs all photo links of one response in one batch call to Supabase storage.
- **Rule:** The Go API processes one photo upload at a time per instance.

### AD-19 — Hiding is a timestamp, not a delete

- **Binds:** S4, S5; every sibling epic that reads people
- **Prevents:** Lost history when the admin deletes by mistake, and hidden people leaking through relationships, search or counts.
- **Rule:** WHEN the admin hides a person, `record` sets `hidden_at` and keeps the person's links.
- **Rule:** `record` leaves out hidden people, and every link that touches them, from every read except the admin's hidden list.

### AD-20 — "Appeared" means the profile header is on screen

- **Binds:** S3, S5; the Family tree epic measures the tree the same way
- **Prevents:** Load-time numbers that measure different things and cannot be compared against the 4 s floor (INV-4).
- **Rule:** The web service measures from navigation start, or from the tap for in-app moves, until the profile header renders with data.
- **Rule:** The web service sends `profile_appeared` with the duration and `device: phone` WHEN the browser reports a mobile device.
- **Rule:** `analytics` reports the 75th percentile of `phone` durations for the current month (E01-REQ-38).

### AD-21 — Backups are encrypted with a key only the owner holds

- **Binds:** S5 (the backup job ships with the live site)
- **Prevents:** A stolen Google Cloud account reading the family record, and backups that silently stop.
- **Rule:** The nightly backup job encrypts the database dump and photos with an `age` public key before upload.
- **Rule:** The `age` private key stays only in the owner's password manager, never in Google Cloud or the repository.
- **Rule:** The backup job writes to a Standard bucket in `us-central1` and keeps the last 30 nightly copies.
- **Rule:** IF a nightly backup fails, THEN a Google Cloud alert on the job emails the owner.
- **Why:** Owner's choice, 2026-12-19. A lost private key means unreadable backups, so a restore test with the real key comes before the first fill-in link (AD-11).

### AD-22 — Measures are counted at read time from shown people and relatives with access

- **Binds:** S5
- **Prevents:** Activity numbers that disagree with the profiles.
- **Rule:** `analytics` counts tree growth as people with no `hidden_at` (E01-REQ-34).
- **Rule:** `analytics` counts relatives with access as `relative` rows with status `invited` or `active` and a shown person, leaving out the admin (E01-REQ-36). [ASSUMPTION: invited-but-not-yet-signed-in relatives count as having access]

Every decision here holds the 4 s Passable load floor (INV-4): profile reads are one person plus close family (AD-10's shape), photos are 240 px thumbnails in family tiles, and StyleX compiles to one static CSS file.

## Stack

New pinned dependencies, read from npm, the Go module proxy and GitHub releases on 2026-12-19:

| Name | Version |
| --- | --- |
| StyleX (`@stylexjs/stylex`) | 0.19.2 |
| StyleX PostCSS plugin with Next.js wrapper (`@stylexjs/postcss-plugin`) | 0.19.2 |
| StyleX Babel plugin (`@stylexjs/babel-plugin`) | 0.19.2 |
| PostCSS | 8.5.35 |
| govips, Go bindings for libvips | 2.20.0 |
| libvips, with HEIC support, in the API's container image | 8.19.0 |
| age, backup encryption (Go module and command line) | 1.4.0 |

StyleX setup, from the [official Next.js guide](https://stylexjs.com/docs/learn/installation/nextjs): wrap `next.config` with `withStylex` from `@stylexjs/postcss-plugin/next`, which works with Turbopack on Next.js 15.3 and later. Use the Babel compiler, not the experimental Rust one, and set `unstable_moduleResolution` for theming. DESIGN.md's tokens live in `web/app/tokens.stylex.ts` as named `defineVars` exports, each colour with a default and an `@media (prefers-color-scheme: dark)` value. Do not use the deprecated `@stylexjs/nextjs-plugin`.

## Spine impact and deferred

Applied to the [architecture spine](../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md) in this session:

| Where | Change |
| --- | --- |
| AD-3 | Adds effective living status (the 110-year rule) and the own-record exception; settles E01-OQ-1 |
| Stack | Tailwind CSS 4.3.5 replaced by StyleX 0.19.2 and its PostCSS plugin |
| Consistency conventions | Adds a Styling row: StyleX, tokens from DESIGN.md in one `tokens.stylex.ts` |
| Explicitly deferred decisions | Tables, columns and photo sizes, and the backup key and bucket, marked settled here |
| Contract index | API description: seeded by this epic's contract.yaml; `record`, `access` and `analytics` rows point here |

Deferred to `bmad-build`, per story: handler and file layout, SQL query shapes, test fixtures, the libvips container build, the exact Supabase Auth endpoints and their Go calls, and the web's label-wording table.

## Open questions

- **E01-OQ-3 — Sex field in the epic PRD:** `person.sex` follows the owner's 2026-12-19 decision (KIN-1), but E01-REQ-09 does not list the field yet. John updates the epic PRD, then Sofia re-syncs the epic, before S1 is detailed.
