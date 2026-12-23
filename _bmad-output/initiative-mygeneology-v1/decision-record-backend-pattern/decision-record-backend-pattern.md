---
title: "Backend pattern for the Go API"
template: decision-record
version: 1.4.0
status: final
created: "2026-12-23"
updated: "2026-12-23"
sources:
  - _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - docs/coding-standards.md
  - AGENTS.md
  - api/internal/
  - https://github.com/laravel/go
---

# Backend pattern for the Go API

## Status

Accepted by the owner on 2026-12-23.

## Context

- Stories S1 and S2 of the Family record epic built the Go API: about 4,700 hand-written lines in `api/internal/`.
- The API already follows one pattern, but no document states the pattern. Agents and people learn it only by reading S1 and S2.
- Three stories remain in the epic, then three more epics. Story S3 adds the `relative` table and more queries.
- The pattern must keep these rules intact: family data only through `record` (AD-2), viewer checked on every request (AD-12, AD-16), one API description with generated types (AD-13), and one error shape (spine Consistency conventions).
- The owner asked whether MVC, Laravel for Go or Goravel would be easier for agents and people to follow.

## Decision drivers

1. **Followable:** a person or an agent finds every part of a feature in one place and adds an endpoint the same way each time.
2. **Keeps the spine's rules:** AD-2, AD-12, AD-13 and AD-16 hold without extra work.
3. **Low churn:** no rewrite of S1 and S2 mid-epic.
4. **Cheap to run:** fits scale-to-zero Cloud Run and the 4 s phone load floor (INV-4, AD-14).

## Options considered

| Option | Followable | Keeps AD-2/12/13/16 | Churn | Run cost |
| --- | --- | --- | --- | --- |
| **A. Write down the current pattern** (feature packages, contract-first HTTP layer) | One folder per feature; generated routes | Yes, by construction | None | Same as today |
| **B. MVC folders** (`models/`, `controllers/`) | A feature spreads over several folders | Harder: any model reaches the tables | Move every file | Same |
| **C. Laravel for Go** ([laravel/go](https://github.com/laravel/go), v0.5.0, created 2026-11-10) | Familiar to Laravel users | No: its ORM, sessions, router and Inertia compete with AD-2, AD-15, AD-16, AD-13 and AD-1; no OpenAPI support found | Rewrite; 0.x releases weekly | Redis for cache and queues; heavier cold start |
| **D. Goravel** | Laravel-style | No: same conflicts as C | Rewrite | Heavier cold start |
| **E. Do nothing** | Pattern stays implicit; agents drift | Yes, until someone drifts | None | Same |

## Decision

We will keep option A and write the pattern down here. The API stays a layered design of feature packages behind a contract-first HTTP layer. Option A keeps AD-2, AD-12, AD-13 and AD-16 by its structure, and needs no rewrite.

**Layers**, outside in:

```mermaid
flowchart TD
  W[Next.js web service] -->|HTTP + Supabase token| H
  S[api/openapi.yaml] -->|oapi-codegen| G[internal/apigen: routes, types, request checks]
  G --> H[internal/httpapi: thin handlers]
  H --> A[internal/access: who is asking]
  H --> R[internal/record: rules + SQL for people, relationships, photos]
  R --> X[internal/shared: PartialDate, errors, pgx pool]
  A --> X
  X --> D[(Postgres / Supabase Storage)]
  M[cmd/api/main.go: config and wiring only] -.-> H
```

**Rules** for every package:

- **BP-1 — Contract first:** `api/openapi.yaml` describes every call. Go and TypeScript types come only from generation (AD-13).
- **BP-2 — Thin handlers:** an `httpapi` handler gets the `Viewer`, calls one feature method, and converts the result in `convert.go`. A handler holds no rule and no SQL.
- **BP-3 — Viewer on every method:** every `record` method takes `access.Viewer` and checks it first. A forbidden or missing person returns `shared.ErrNotFound` (AD-16).
- **BP-4 — One owner for family data:** only `record` reads or writes people, relationships and photos (AD-2). A new feature package calls `record`, never its tables.
- **BP-5 — Feature files:** one file per concern inside a feature package (`links.go`, `family.go`, `search.go`). One handler file per resource in `httpapi`.
- **BP-6 — Errors:** a rule failure returns a `*shared.Error` with a code from `shared/errors.go`. A database failure goes through `shared.DBError(op, err)`. Any other failure uses `fmt.Errorf("<op>: %w", err)`. Only `httpapi/errors.go` writes the error shape.
- **BP-7 — Transactions:** a write that touches more than one row or table runs in one transaction. Link writes also take the link advisory lock.
- **BP-8 — SQL:** queries live in `.sql` files, and sqlc generates typed Go that runs them through pgx with `$1` parameters. A query never sits as a string in a Go file.

**Recipe — add an endpoint:**

1. Add or change the call in `api/openapi.yaml`, with every response code it can return.
2. Run `cd api && go generate ./...` and `cd web && npm run generate`.
3. Add a goose migration in `api/migrations/` if the call needs a new table or column.
4. Add the queries to the feature's `.sql` file, then run sqlc.
5. Add the method to the feature package: check the `Viewer`, apply the rules, call the generated queries.
6. Add the handler to the resource's file in `httpapi`, replacing its stub in `later.go`.
7. Add table tests in the feature package for the rules.
8. Add integration tests with `newHarness` in `httpapi` for each response code.

## Consequences

- **Easier:** an agent builds S3 to S5 from this page and the recipe, without reading S1 and S2 first.
- **Easier:** a review checks one list (BP-1 to BP-8) instead of judging style.
- **Harder:** the pattern is ours alone. No framework documentation covers it, so this record must stay current.
- **Cost:** no rewrite of S1 and S2. The record, the sqlc change and one line in `AGENTS.md`.
- **Given up:** a framework's ready-made queues, workflows and broadcasting. No v1 epic needs them yet.
- **Follow-up — sqlc before S3:** about 24 SQL strings sit inside Go files today, most of them in `record/links.go`. One change before S3 moves them to `.sql` files and adds sqlc. sqlc then checks every query against the goose migrations at generation time. The cost is one more code generator, a version pin, and a clean-diff check in CI.
- **Follow-up — BP-5 in S1 code:** the S1 handlers for people, photos, sign-in and `/me` sit in `httpapi/server.go`. The same change before S3 moves them to one file per resource, such as `people.go` and `me.go`.
- **Follow-up — coding standards:** `docs/coding-standards.md` gains BP-6's error rule for database errors.
- **Follow-up — AGENTS.md:** `AGENTS.md` points to this record under "Where things are".

## Confirmation

- The reviewer of each S3 to S5 pull request checks the diff against BP-1 to BP-8.
- The Family record epic retrospective confirms that no story broke a BP rule.
- The owner revisits Laravel for Go after its 1.0 release, or when an epic needs queues or workflows.

## Links

- [Architecture spine](../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md): AD-1, AD-2, AD-12, AD-13, AD-14, AD-16, Consistency conventions.
- [Coding standards](../../../docs/coding-standards.md): API (Go).
- [Laravel for Go](https://github.com/laravel/go).
