---
id: 6
type: story
title: "Bring the API in line with the backend pattern"
parent: epic-family-record
covers: []
context: [_bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, docs/coding-standards.md]
after: ["3"]
refined: true
hitl: false
risk: low
tracker_id: "12"
remote: "https://github.com/danswater/mygeneology_1/issues/12"
tracker_status: backlog
---

# Bring the API in line with the backend pattern

## Description

Before S3 adds the relative table and its queries, the Go API takes up the three follow-ups the backend pattern decision record sets before S3: generated queries (BP-8), one handler file per resource (BP-5), and the database-error rule in the coding standards (BP-6). Relatives and the admin see no change; S3 then starts from code that already follows BP-1 to BP-8.

## Requirements

**Queries (BP-8)**

- **BP-8 — Queries in .sql files:** The Go API shall keep every SQL query in a `.sql` file of the feature package that owns it.
- **BP-8 — Generated query code:** sqlc shall generate the typed Go that runs each query through pgx with `$1` parameters.
- **BP-8 — No query strings in Go:** The Go API shall hold no SQL query as a string literal in a hand-written Go file.
- **BP-8 — Checked against migrations:** sqlc shall read the goose migrations in `api/migrations/` as its schema.
- **BP-8 — Pinned generator:** The repository shall pin the sqlc version that `go generate ./...` runs.
- **BP-8 — Clean diff in CI:** IF the committed sqlc output differs from fresh generation, THEN CI shall fail the pull request.

**Handlers (BP-5)**

- **BP-5 — One file per resource:** The `httpapi` package shall hold each resource's handlers in that resource's own file, such as people, photos, sign-in and me.
- **BP-5 — Server file holds wiring:** The `httpapi` server file shall hold the server's construction and routing only, with no resource handler.

**Coding standards (BP-6)**

- **BP-6 — Database-error rule:** The coding standards' Go section shall state that a database failure goes through `shared.DBError(op, err)`.

## Invariants & Boundaries

- Binding invariants: none change. `INV-1`, `INV-2` and `INV-7` hold through the move, since every `record` method keeps its `Viewer` check (BP-3, AD-16).
- Must not change: any API call, response code or error shape in `api/openapi.yaml`; any migration; any web page; S1 and S2 behaviour as their tests describe it.
- Out of this story: the `relative` table and every S3 query (S3); any rule beyond BP-5, BP-6 and BP-8, which S1 and S2 code already follows.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| No behaviour change | Run the Go suite against the local database, the Vitest suite and the Playwright journeys | Every S1 and S2 test passes with no test edited except moves between files | `go test -race ./...` with `TEST_DATABASE_URL`, `npm test`, `npx playwright test` |
| BP-8 — No query strings in Go | Search hand-written Go files under `api/internal` for `SELECT`, `INSERT`, `UPDATE`, `DELETE` or `WITH` in string literals | No match | Search in review |
| BP-8 — Checked against migrations | Rename a column in a query's `.sql` file to one the migrations lack | `go generate ./...` fails naming the column | Manual check in review, then revert |
| BP-8 — Clean diff in CI | Edit a generated query file by hand and push | The CI generation check fails | CI run on a throwaway commit, or review of the CI step |
| BP-5 — Server file holds wiring | Read `httpapi`'s server file | It holds the server constructor and routing; no `Get…`, `Post…`, `Put…`, `Patch…` or `Delete…` handler | Review |
| BP-6 — Database-error rule | Read the coding standards' Go section | It names `shared.DBError(op, err)` for database failures | Review |
| BP-1 — Contract unchanged | Diff `api/openapi.yaml` and both generated API type files against `main` | No change | `git diff main -- api/openapi.yaml` |

Verify: On the local stack, Tita Marie signs in, adds a person with a photo and links a parent and a spouse exactly as before the change, and the pull request's CI passes with the new sqlc clean-diff check in it.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md, Decision (BP-5, BP-6, BP-8), Recipe: add an endpoint, Consequences (follow-ups before S3)
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-2, AD-13, Consistency conventions
- standards — docs/coding-standards.md, API (Go)

## Notes

- Risk is low: no behaviour changes, and the S1 and S2 suites guard every moved line. The user decides.
- Decision: 2026-12-23 — (owner) This chore lands before S3, which now waits on it.
