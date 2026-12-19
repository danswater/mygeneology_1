---
title: "MyGeneology v1 architecture"
template: arch-spine
label: "Architecture Spine"
version: 1.1.0
status: final
created: "2026-12-17"
updated: "2026-12-19"
sources:
  - ../initiative-mygeneology-v1.md
  - ../prd-mygeneology/prd-mygeneology.md
  - ../brainstorm-mygeneology-web-app/ideas.md
---

# MyGeneology v1 architecture

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants)
- [Coupling radar](#coupling-radar)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [Invariants and decisions](#invariants-and-decisions): AD-1 to AD-14
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack): pinned versions
- [Structural seed and operations](#structural-seed-and-operations): hosting, free plan limits, data model
- [Contract index](#contract-index)
- [Capability map](#capability-map)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)

## Context and inherited invariants

This document fixes the technical choices that the four epics of [MyGeneology v1](../initiative-mygeneology-v1.md) share. The [PRD](../prd-mygeneology/prd-mygeneology.md) holds the product detail. There is no existing code.

| Inherited | What it demands of the architecture |
| --- | --- |
| Load time (OKR-5) and load floor (INV-4) | Passable 4 s, Good 2.5 s, on a phone, for 75% of opens |
| Living-person privacy (INV-1), address privacy (INV-7) | Private values never leave the server for a relative |
| Invite-only access (INV-2), link gives no access (INV-6) | Two separate kinds of access: signed-in relative, and link holder |
| Approval before the tree (INV-3) | Submissions live apart from the record |
| No information overload (INV-5) | The tree loads one person and close family at a time |
| Gap question privacy (INV-8) | Questions are filtered on the server before a link holder sees them |
| Tree growth, form completion, new knowledge, relatives coming back (OKR-1 to OKR-4) | Events are recorded in one place and one format |

Expected size: about 30 relatives in the first month, and possibly thousands of people in the tree.

## Coupling radar

| Signal | Touches | Settled in |
| --- | --- | --- |
| Who is looking decides what is shown | E01, E02, E03, E04 | AD-2, AD-3 |
| Living status, with the 110-year rule for unknown | E01, E02, E03 | AD-3 |
| Relationships, including remarriage and parent type | E01, E02, E03, E04 | AD-4 |
| Dates that are only partly known | E01, E02, E03, E04 | AD-5 |
| An approved answer becomes part of the record | E01, E03 | AD-6 |
| Activity events | E01, E02, E03 | AD-9 |

## Design paradigm and boundaries

Two Cloud Run services and one database. The Next.js **web** service draws the screens. The Go **API** service owns every rule and is the only code that touches the database. Inside the API, packages split by job, and only packages touch the database.

| Go package | Owns | Epic |
| --- | --- | --- |
| `record` | People, relationships, photos, privacy shaping | E01 |
| `access` | Admin, relatives, invitations, the current viewer | E01 |
| `analytics` | Activity events and the analytics page data | E01 |
| `tree` | Close-family view and walking up the line | E02 |
| `contribute` | Fill-in links, gap questions, submissions, review queue | E03 |
| `export` | GEDCOM file | E04 |

```mermaid
flowchart TD
    B[Phone browser] --> W[web service: Next.js]
    W --> SA[Supabase sign-in]
    W --> H[API service: Go handlers]
    H --> T[tree]
    H --> C[contribute]
    H --> X[export]
    H --> R[record]
    H --> N[analytics]
    T --> R
    C --> R
    X --> R
    R --> A[access]
    T --> N
    C --> N
    R --> DB[(Supabase Postgres)]
    C --> DB
    A --> DB
    N --> DB
    R --> ST[(Supabase photo storage)]
```

## Invariants and decisions

### AD-1 — A Next.js web service and a Go API service, with Supabase

- **Binds:** all
- **Prevents:** Epics adding their own services, databases or sign-in.
- **Rule:** Run two Google Cloud Run services in Singapore: Next.js for screens, Go for the API. Use Supabase's free plan for Postgres, sign-in and photo storage.
- **Why:** Chosen by the owner, who is comfortable with Go, over one Go service serving prebuilt screens.

### AD-2 — Family data leaves only through the record module

- **Binds:** all
- **Prevents:** A page, link or export that skips the privacy rules.
- **Rule:** Only the Go API service holds database and storage keys. Only `record` reads or writes people, relationships and photos. The web service and the browser never query Supabase data. The Supabase Data API stays off, and row level security stays on with no public policies.
- **Why:** Hiding a birth date on the page is not enough if the browser already received it.

### AD-3 — The viewer decides the shape of a person

- **Binds:** all
- **Prevents:** Each epic deciding separately what counts as private.
- **Rule:** Every `record` read takes the viewer: admin, relative or link holder. Relatives receive a person without the withheld fields, not with hidden ones. Photos stay in a private bucket and are served by short-lived links.
- **Rule:** `record` works out each person's effective living status in one function. Unknown status counts as living, unless the birth year is more than 110 years before the current year. Unknown status with no birth year counts as living.
- **Rule:** WHEN a relative reads their own person record, `record` returns it in full.
- **Rule:** `record` shapes every other read for a relative by the effective living status (INV-1, INV-7).

### AD-4 — Store two kinds of relationship and derive the rest

- **Binds:** all
- **Prevents:** Sibling, cousin or half-sibling records that contradict the parents.
- **Rule:** Store parent-and-child (biological, adoptive, step) and spouse (current, former) once each. Derive siblings and every other relation. Refuse a link that makes a person their own ancestor.

### AD-5 — Dates may be partly known

- **Binds:** all
- **Prevents:** A known birth year stored as a false 1 January.
- **Rule:** Store year, month and day separately, with month and day optional, plus a marker for "about". Use one shared date type in forms, pages and the export.
- **Why:** The fill-in form requires only a birth year, and elders often know no more than that.

### AD-6 — Approval is one transaction

- **Binds:** E01, E03
- **Prevents:** An unapproved or half-applied answer in the tree.
- **Rule:** Submissions live in their own table. The Go API's approval writes the person, the relationships and the submission state through `record` in one database transaction.

### AD-7 — Sign-in by emailed link, for invited people only

- **Binds:** all
- **Prevents:** Open registration, and a sign-in link spent by an email scanner.
- **Rule:** The web service signs people in through Supabase by emailed link. Only an email address the admin invited can sign in. The link opens a page with a "Sign in" button, works on any device, and starts a session that lasts until sign-out or removal. The request page gives every address the same reply.
- **Why:** Emailed link chosen by the owner. A separate Gmail account sends the emails through Supabase's custom email setting, because the built-in sender allows 2 emails an hour.

### AD-8 — A fill-in link opens the form only

- **Binds:** E03
- **Prevents:** A forwarded link exposing the family.
- **Rule:** A fill-in link holds a long random token, stored only as a hash. The admin can switch it off. It allows reading the form and its gap questions, and sending a submission, at a limited rate. It never creates a session.
- **Rule:** `contribute` shows a link holder only gap questions that name no living person, using the living status from `record`.

### AD-9 — Activity is recorded in our own database

- **Binds:** E01, E02, E03
- **Prevents:** Measures that cannot be combined, and family data sent to an analytics company.
- **Rule:** All Go packages record events through `analytics`, in one table. Events carry ids, never names, dates or answers. Phones report page load time through the web service to the same table.

### AD-10 — The tree loads close family only

- **Binds:** E02
- **Prevents:** Load time growing with the size of the family.
- **Rule:** One request returns one person with parents, spouses, siblings and children. Walking up the line loads one generation per step. No request loads the whole tree except the export.

### AD-11 — A copy of the record lives outside Supabase

- **Binds:** all
- **Prevents:** Losing the family record with a free account.
- **Rule:** A Cloud Run job, started nightly by Cloud Scheduler, copies the database and photos, encrypted, to a Google Cloud Storage bucket in a US region covered by the free allowance. A restore is tested before the first fill-in link goes out.
- **Why:** Supabase's free plan has no automatic backups and pauses after a week of low activity.

### AD-12 — Only the web service calls the API, and the API checks who is asking

- **Binds:** all
- **Prevents:** A public API that skips the screens' rules, and a web service that claims to be someone else.
- **Rule:** The Go API service accepts calls only from the web service's Cloud Run identity.
- **Rule:** The web service passes on the signed-in person's Supabase token, or the fill-in link token.
- **Rule:** The Go API verifies that token and works out the viewer itself. It never accepts a viewer named in the request.

### AD-13 — One API description, with types generated for both languages

- **Binds:** all
- **Prevents:** Go and TypeScript disagreeing about the same data.
- **Rule:** `api/openapi.yaml` describes every API call. Go server types and TypeScript client types are generated from it, never written by hand.

### AD-14 — Stay on free Google Cloud options until production, and measure speed first

- **Binds:** E01, E02
- **Prevents:** Paying before there is a need, and missing the 4-second load floor (INV-4) without knowing it.
- **Rule:** Before production, both services scale to zero with startup CPU boost, and every Google Cloud service stays within its free allowance.
- **Rule:** Before the first fill-in link goes out, the owner measures phone load time on cold starts.
- **Rule:** IF phone load time misses 4 s for 75% of opens, THEN the owner keeps one web instance always running, a paid option.
- **Why:** Chosen by the owner on 2026-12-18. A cold Next.js server can take several seconds, so cold starts are the main risk to INV-4.

## Consistency conventions

| Concern | Convention |
| --- | --- |
| Names | The PRD's shared nouns, in code too: person, relationship, relative, admin, fill-in link, submission, gap question |
| Ids | Random UUIDs; no names or sequence numbers in web addresses |
| Database | `snake_case` tables and columns; schema changes only through committed migrations |
| Timestamps | UTC in storage; shown in the viewer's time zone |
| Input | The Go API checks every request against the API description; screens may check earlier, but the API decides |
| API data | JSON with `camelCase` field names; dates in the shared partial-date shape (AD-5) |
| API errors | One shape: `{ "error": { "code": "...", "message": "..." } }` |
| Errors | A missing person and a forbidden person give the same "not found" page |
| Logs | Ids only; never names, birth dates, addresses, emails or tokens |
| Secrets | Environment variables only; never in the repository or the browser |
| Secret storage | Google Secret Manager, within its free 6 secret versions; only the API service gets database and storage keys |
| Test data | Invented families only |
| Styling | StyleX only; the look's tokens live in one `web/app/tokens.stylex.ts`, copied from the Family record epic's DESIGN.md |

## Stack

Versions read from the npm, Go module and Go release lists on 2026-12-18.

| Name | Version |
| --- | --- |
| Go | 1.27.5 |
| Go HTTP routing | Go's standard library `net/http` |
| pgx, Postgres driver | 5.13.0 |
| goose, database migrations | 3.30.2 |
| oapi-codegen, Go types from the API description | 2.9.0 |
| golang-jwt, token checks | 5.4.0 |
| Node.js, for the web service | 26 LTS |
| Next.js, standalone output | 16.5.3 |
| React | 19.3.1 |
| TypeScript | 7.0.2 |
| openapi-typescript, TypeScript types from the API description | 7.13.0 |
| Supabase sign-in in the web service (`@supabase/ssr`, `@supabase/supabase-js`) | 0.12.7, 2.120.1 |
| StyleX (`@stylexjs/stylex`, `@stylexjs/postcss-plugin`, `@stylexjs/babel-plugin`) | 0.19.2 |
| PostCSS | 8.5.35 |
| Vitest, web tests | 5.1.2 |
| Playwright, end-to-end tests | 1.66.0 |

## Structural seed and operations

| Concern | Choice |
| --- | --- |
| Hosting | Google Cloud Run, Singapore (`asia-southeast1`): web service, API service, backup job; needs a Google Cloud billing account |
| Email | A separate Gmail account with an app password, used as Supabase's sender |
| Backups | Nightly encrypted copy to a Google Cloud Storage bucket in a free-allowance US region (AD-11); within the 5 GB free storage |
| Database, sign-in, photos | Supabase free plan; a pause takes the site offline until the owner restores it in the Supabase dashboard |
| Environments | Local development with invented data, and one live site |
| Region | Cloud Run and Supabase both in Singapore, the nearest region to the Philippines, where most relatives live |
| Photos | Shrunk to about 300 KB on upload, so 1 GB holds about 3,000 |
| Before release | Privacy tests for every viewer type must pass: admin, relative, link holder, stranger |

Free plan limits: 500 MB database, 1 GB of files, 5 GB of downloads a month, no automatic backups, pause after a week of low activity. Google Cloud stays within its free allowances until production; it still needs a billing account with a card. Move Supabase to the paid plan ($25 a month) when the database or files pass 80% of a limit, or after the first unplanned pause.

```mermaid
erDiagram
    PERSON ||--o{ PARENT_CHILD : "is parent or child in"
    PERSON ||--o{ SPOUSE : "is partner in"
    PERSON ||--o{ PHOTO : "has"
    PERSON ||--o| RELATIVE : "may be invited as"
    PERSON ||--o{ GAP_QUESTION : "has blank spots"
    FILL_IN_LINK ||--o{ SUBMISSION : "collects"
    SUBMISSION }o--o{ GAP_QUESTION : "may answer"
    RELATIVE ||--o{ ACTIVITY_EVENT : "causes"
    RELATIVE ||--o| ADMIN_ROLE : "may hold"
```

```text
api/                   Go API service
  openapi.yaml         the API description (AD-13)
  cmd/api/  cmd/backup/
  internal/
    record/  access/  analytics/  tree/  contribute/  export/
    shared/            partial dates, errors, database connection
  migrations/          goose migrations
web/                   Next.js web service
  app/                 screens
  lib/api/             generated API client types
tests/                 privacy tests and end-to-end journeys
```

## Contract index

| Contract | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| API description: every call between web and API | Seeded by [E01's contract.yaml](../tickets/epic-family-record/arch-epic-family-record/contract.yaml); S1 copies it | E01; later epics add their calls | `api/openapi.yaml` |
| `record` package: viewer-shaped people and relationships | Designed in [E01 tech design](../tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md#story-seam-contracts) | E01 | `api/internal/record` |
| `access` package: current viewer | Designed in [E01 tech design](../tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md#invariants-and-decisions) (AD-16) | E01 | `api/internal/access` |
| `analytics` package: event names | Designed in [E01 tech design](../tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md#story-seam-contracts) | E01 | `api/internal/analytics` |

## Capability map

| Capability | Epic | Go package | Governed by |
| --- | --- | --- | --- |
| Person profiles (CAP-1) | E01 | `record` | AD-2, AD-3, AD-5 |
| Invite-only access and living-person privacy (CAP-2) | E01 | `access`, `record` | AD-2, AD-3, AD-7, AD-12 |
| Activity analytics (CAP-3) | E01 | `analytics` | AD-9 |
| Person-centred tree (CAP-4) | E02 | `tree` | AD-4, AD-10, AD-14 |
| Fill-in link with gap questions (CAP-5) | E03 | `contribute` | AD-5, AD-8 |
| Review queue (CAP-6) | E03 | `contribute` | AD-6 |
| GEDCOM export (CAP-7) | E04 | `export` | AD-2, AD-4, AD-5 |
| Family relationships (CAP-8) | E01, E02 | `record`, `tree` | AD-4 |

## Explicitly deferred decisions

| Deferred | Owner | Revisit when |
| --- | --- | --- |
| Tables, columns and photo sizes | E01 | Settled 2026-12-19 in the [Family record tech design](../tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md) |
| How the tree is drawn | E02 | E02 is refined, with UX |
| How gap questions are generated and worded | E03 | E03 is refined |
| Matching a submission to an existing person | E03 | E03 is refined |
| GEDCOM version, and how photos and partial dates map to it | E04 | E04 is refined |
| Backup encryption key and bucket location | E01 | Settled 2026-12-19 in the [Family record tech design](../tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md) (AD-21) |
| An always-running web instance, a paid option | Owner | When cold-start load time misses 4 s for 75% of phone opens |
| A domain of the family's own, for the web address and emails | Owner | When Gmail emails land in spam, or hit Gmail's daily limit |

## Open questions

None. The owner chose a Gmail sender, online backup storage and a Philippines-nearest region on 2026-12-18, then Cloud Run hosting with a Next.js web service and a Go API service.
