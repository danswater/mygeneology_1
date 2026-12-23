---
title: 'Bring the API in line with the backend pattern'
type: refactor
ticket: '6'
created: '2026-12-23'
status: built
baseline_revision: 'c6d71eb68721c3ec3be03ecf7b8917d117aa7fc8'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-bring-the-api-in-line-with-the-backend-pattern.md
  - _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md
  - docs/coding-standards.md
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** BP-5, BP-6, BP-8 (decision record); INV-1, INV-2, INV-7 (unchanged, by inheritance)

**Problem:** 27 SQL queries sit as strings in Go files across `record` and `access`, the story 1 handlers sit in `httpapi/server.go`, and the coding standards lack the database-error rule. S3 would add the `relative` queries on top of this drift.

**Approach:** Move every query into `.sql` files that sqlc (pinned as a `go tool`, schema read from the goose migrations) turns into typed pgx code in each feature's private generated package. Then split the handlers one file per resource, and add the BP-6 rule to the standards. No behaviour changes.

## Boundaries & Constraints

**Always:** Every `record` and `access` method keeps its `Viewer` check and its `shared.DBError(op, err)` op names (BP-3, BP-6). Transactions and the link advisory lock stay as they are (BP-7). Only `record` reaches the people, link and photo tables (AD-2); only `access` reaches `app_admin`. Generated files are never hand-edited.

**Decision (2026-12-23, owner):** BP-8 covers the API's own code only. Test files (`*_test.go`) and `internal/testdb` keep their raw SQL for seeding, counts and goose.

**Never:** change `api/openapi.yaml`, either generated API type file, any migration, any web or `tests/` file, or any response code, error code or message. No `relative` table or S3 query (1.3). No ORM, query builder or `fmt.Sprintf` SQL. No edits under `_bmad/` or `_bmad-output/` except this plan.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| No behaviour change | Existing suites | Go `-race` with `TEST_DATABASE_URL`, Vitest, Playwright | All pass; no assertion edited | — |
| BP-8 | Query strings | Hand-written non-test Go under `api/internal` and `api/cmd` | No SQL string literal | — |
| BP-8 | Schema drift | A `.sql` query names a column the migrations lack | `go generate ./...` fails naming it | — |
| BP-8 | Stale output | Generated query file differs from fresh generation | CI clean-diff step fails | — |
| BP-5 | Server file | `httpapi/server.go` | Constructor, `Handler()` and `viewer()` only | — |
| BP-6 | Standards | `docs/coding-standards.md` API › Errors | Names `shared.DBError(op, err)` for database failures | — |
| E01-REQ-32 | Database down | Pool cannot connect | Still `database_unavailable` 503 via `DBError` | unchanged |

</frozen-after-approval>

## Code Map

- `api/go.mod` -- `tool (...)` block holds oapi-codegen and goose; add `github.com/sqlc-dev/sqlc/cmd/sqlc` v1.31.1 (needs pgx v5.9.2, x/text v0.36.0, below ours, so nothing is downgraded; pg_query_go needs cgo, which CI has for libvips).
- `api/internal/record/person.go` -- `Create` insert L102, `Update` L137 (`RowsAffected()==0` → `ErrNotFound`), `load` L215. `personRow`, `nullable`, `deref` stay. `shared.DateColumns` is `*int32`/`*int16`/`bool`, matching sqlc's pointer types.
- `api/internal/record/duplicate.go` L33 -- `$2::uuid is null` optional except → `sqlc.narg`.
- `api/internal/record/family.go` -- `directKin` union L188 (literal relation column, `case` for spouse), `siblingKin` L216, `fillKin` L249 (`id = any($1)`).
- `api/internal/record/links.go` -- queries at L88, L97 (recursive CTE), L116, L135/L145/L202/L212 through `mustAffect` (use `:execrows`), L169/L181 (least/greatest), L237, L275 advisory lock, L290 exists. `inLinkTx` gives a `pgx.Tx`; use `Queries.WithTx`. `optionalID` maps `pgx.ErrNoRows` → nil.
- `api/internal/record/photo.go` L130, L156, L171; `search.go` L44 (`ilike $1` ×4, `limit $2`).
- `api/internal/access/viewer.go` L91, L117, L137 -- `app_admin` queries; `access` takes a pool today.
- `api/internal/httpapi/server.go` L104–221 -- sign-in, me, people, photo handlers plus `filePart`, `photoRequestError`, `errReader`; `links.go` L104 holds `GetPeople` (the `/people` resource).
- `api/internal/apigen/generate.go` -- the `//go:generate go tool …` pattern to copy.
- `api/.golangci.yml` -- `exclusions.generated: strict` already skips sqlc output.
- `.github/workflows/ci.yml` L59–64 -- clean-diff check covers only `internal/apigen`.
- `docs/coding-standards.md` API › Errors and › Database.
- Test SQL lives in `httpapi/api_test.go`, `links_test.go` (counts, seeding) and `testdb` (goose); left as is per the owner's decision.

## Tasks & Acceptance

**Execution:**
- [x] `api/go.mod`, `api/go.sum` -- add sqlc v1.31.1 as a tool; `go mod tidy` -- BP-8 pin
- [x] `api/internal/record/sqlc.yaml`, `api/internal/record/sql/{people,duplicate,family,links,photos,search}.sql`, `api/internal/record/generate.go` -- engine postgresql, schema `../../migrations`, `sql_package: pgx/v5`, `emit_pointers_for_null_types`, uuid → `github.com/google/uuid.UUID` (nullable → pointer), output `internal/recorddb` -- BP-8
- [x] `api/internal/access/sqlc.yaml`, `api/internal/access/sql/admin.sql`, `api/internal/access/generate.go` -- same settings, output `internal/accessdb` -- BP-8
- [x] `api/internal/record/*.go` -- `Service` holds `*recorddb.Queries`; replace each query call, keeping op names, error mapping and transactions -- BP-8, BP-6, BP-7
- [x] `api/internal/access/viewer.go` -- same for `app_admin` -- BP-8
- [x] `api/internal/httpapi/{signin,me,people,photos}.go`, `server.go`, `links.go` -- move handlers one file per resource, `GetPeople` to `people.go`, photo helpers to `photos.go` -- BP-5
- [x] `.github/workflows/ci.yml` -- clean-diff check over `internal/` so it covers sqlc output too -- BP-8
- [x] `docs/coding-standards.md` -- Errors: database failures go through `shared.DBError(op, err)`; Database: queries live in `.sql` files and sqlc generates the Go -- BP-6, BP-8
- [x] Tests -- no new tests; existing Go integration suites prove each moved query. Run the schema-drift check by hand and revert.

**Acceptance Criteria:**
- BP-8: WHEN `go generate ./...` runs on a clean checkout, the system shall leave no diff.
- BP-4: The generated query packages shall be importable only from their own feature package.
- AD-13: `api/openapi.yaml` and both generated API type files shall be byte-identical to the baseline.

## Implementation Notes

- sqlc v1.31.1 added with `go get -tool`; `go mod tidy` added only new indirect modules and dropped the unused `kr/text`; nothing downgraded.
- A `:many` query now fails as one call, so the former `scan …`/`read …` op names (duplicate candidates, kin, birth dates, search results, links, sibling links) collapse into the query's `select …`/`search people` op name. Every `select`/`insert`/`update` op name a caller can reach is kept.
- Some parameters carry a `::uuid`, `::integer` or `::bigint` cast so sqlc types them as the old call passed them; the query text is otherwise the same.
- The BP-8 grep in Verification still matches the `shared.DBError("select …", err)` op-name labels and `storage.go`'s `"delete photos"` op label; none is SQL. Filtering out `DBError(` and `s.do(req` leaves no match.

- Review correction: the `internal` packages stop other packages importing generated queries; they do not stop a feature querying another feature's tables, since each sqlc config reads every migration. AD-2 between `record` and `access` still rests on review.

## Plan Change Log

## Review Triage Log

Review 1 (quick lens), 2026-12-23. Verdicts: high 0, medium 2, low 2, false 0, maybe-false 0. The reviewer found no correctness bug in the moved queries.

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| 1 | The coding standards' new "never put a query in a Go string" rule has no test exception, against the owner's decision | medium | `docs/coding-standards.md` Database line had no carve-out; `api_test.go`, `links_test.go` and `testdb` hold raw SQL by decision. A reviewer applying the standard would flag every test. Fixed: the rule excludes `*_test.go` and `internal/testdb`. | patch |
| 2 | AGENTS.md says to regenerate only after `api/openapi.yaml` changes, and "never hand-edit" names only the API types | medium | AGENTS.md › Running and verifying, Policy unchanged; an agent editing a `.sql` file would skip `go generate` and fail the CI clean-diff step. The fix edits an agent-context file. | defer |
| 3 | Design Notes claim the private packages enforce AD-2 at compile time | low | True of imports only: both sqlc configs read every migration, so `accessdb/models.go` carries `person` structs and an `access` query on `person` would compile. No code violates AD-2 and the acceptance criterion (importable only from the owning package) holds; the claim lives in the plan only. Implementation Notes now state the limit. | reject |
| 4 | `httpapi/links.go` still holds `/parent-links` and `/spouse-links` | low | The ticket's BP-5 line asks each resource's handlers in that resource's own file. Fixed: split into `parent_links.go` and `spouse_links.go`, no logic change. | patch |

## Design Notes

- **Private generated packages:** `record/internal/recorddb` and `access/internal/accessdb`. Go's `internal` rule then stops any other package from reaching `person` or `app_admin`, enforcing AD-2/BP-4 at compile time. Same-package output would clash (`models.go` emits a `Person` struct).
- **Pin as `go tool`:** matches oapi-codegen and goose; `go generate` and CI need nothing extra. The cost is a slow first build of pg_query_go (cgo), then cached.
- **Generated rows vs domain types:** keep `Person`, `Kin`, `personRow` as they are; convert at each call site. Name result columns in SQL so sqlc's field names read well:

```sql
-- name: DirectKin :many
select 'parent'::text as relation, pl.id as link_id, pl.parent_id as person_id, pl.kind
from parent_link pl where pl.child_id = sqlc.arg(id)
union all ...
```

- **Errors:** `pgx.ErrNoRows` still maps to `ErrNotFound` or nil exactly where it does today; `:execrows` returns the row count for `mustAffect`.

## Verification

**Commands:**
- `cd api && go generate ./... && git status --porcelain -- internal` -- expected: empty after commit
- `cd api && PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig golangci-lint run ./...` -- expected: pass
- `cd api && PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres go test -race ./...` -- expected: pass (Supabase running, migrations up)
- `grep -rnE '"(select|insert|update|delete|with)\b|`\s*(select|insert|update|delete|with)\b' -i api/internal api/cmd --include='*.go' | grep -v '_test.go' | grep -v '/internal/recorddb/\|/internal/accessdb/'` -- expected: no match
- `git diff c6d71eb -- api/openapi.yaml api/internal/apigen web/lib/api` -- expected: empty
- `cd web && npm test` and `cd tests && npx playwright test` -- expected: pass (ports 3000 and 18080 free)

**Manual checks:**
- Rename a column in one `.sql` query to one the migrations lack; `go generate ./...` fails naming it; revert.
