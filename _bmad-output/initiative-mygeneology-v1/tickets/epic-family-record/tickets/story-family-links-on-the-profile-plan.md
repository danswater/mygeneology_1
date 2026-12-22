---
title: 'Family links on the profile'
type: feature
ticket: '2'
created: '2026-12-22'
status: built
baseline_revision: 'fa385a9ca34dc77dcefdb7faf98ed28827d78233'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-family-links-on-the-profile.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html
  - _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - docs/coding-standards.md
  - AGENTS.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-16, E01-REQ-17, E01-REQ-18, E01-REQ-19, E01-REQ-20, E01-REQ-21, E01-REQ-44, E01-REQ-45; INV-1, INV-2, INV-4, INV-7 (by inheritance); OKR-1

**Problem:** People exist but stand alone: the admin cannot link parents or spouses, and the profile shows no family.

**Approach:** Tracer bullet first: migration → `POST /parent-links` → `family` on `GET /people/{id}` → Family card. Then widen to spouse links, change and remove, the young-parent and own-ancestor rules, sibling types, labels, ordering, the family picker and the Link family screen.

## Boundaries & Constraints

**Always:** Relationships are stored only as `parent_link` and `spouse_link` rows; siblings are derived from shared parents at read time (AD-4). Only the admin reads or writes links in this story; no token → `not_found` (INV-2). The API sends `sex`, `relation` and `kind`, never labels; the web builds labels. Errors use `{ "error": { "code", "message", "details"? } }`. Logs carry ids and codes only. Invented families only in tests and fixtures.

**Never:** what relatives see, privacy shaping, the empty-field rule for relatives (S3, 1.3); the Search tab, its results page, no-match copy, `unaccent` matching, hiding people (S4, 1.4); analytics (S5, 1.5); the tree view (Family tree epic). Never change S1 person, sign-in or photo behaviour. No sibling or other relationship tables. No Tailwind, CSS modules or inline styles; no hand-edited generated types; no edits under `_bmad/` or `_bmad-output/` except this plan.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-16 | Parent links | Tomas biological, Carmen step → Richard; Ramon adoptive → Liza | 201 each; Richard: "Father", "Stepmother"; Liza: "Adoptive father" | — |
| E01-REQ-17 | Spouse links | Ana former, Grace current with Richard | Richard's Spouses: "Former wife", "Wife" | Self spouse → 422 `invalid_field`, nothing saved |
| Contract | Repeat link | Same parent pair or spouse pair again | 200 with the existing link's id; no new row | Pair match ignores the kind sent |
| Contract | Change and remove | Ana → current, then delete; Carmen step → adoptive, then delete | "Wife", then gone; "Adoptive mother", then gone | Unknown link id → 404 `not_found` |
| E01-REQ-18 | Own ancestor | Peter as Tomas's parent; Richard as Richard's parent | 422 `own_ancestor`, refusal banner, nothing saved | — |
| E01-REQ-19, AD-17 | Young parent | Parent born 1990, child 2000 | 409 `young_parent`, `details` names the age; warning banner; "Keep the link" resends with `acknowledgeWarnings` and saves | Either birth year missing → no warning |
| AD-4 | Siblings | Peter's profile | Mia "Half-sister", Leo "Half-sibling", Zoe (step-linked to Richard) "Stepsister"; Ben "Brother" on Lola Medy | No sibling rows in the database |
| E01-REQ-44, E01-REQ-45 | Labels | Every sex × relation × kind | Labels per the story's Notes, type word first; neutral for unknown sex | — |
| E01-REQ-20 | Order | Richard's profile | Groups Parents, Spouses, Siblings, Children, empty ones left out; oldest first, no birth year last, then by shown name | — |
| Design | Picker | "Gr"; "G" | Grace listed; one letter lists nobody | — |
| E01-REQ-21 | Open from a tile | Tap Mia on Richard's profile | Mia's profile opens | — |
| Design | No links | Admin opens an unlinked person | "No family linked yet." and "Link family" | — |

</frozen-after-approval>

## Code Map

- `api/internal/record/person.go` -- `Service` (raw pgx), `Get` L156, `load` L188, `personRow.person` L210; admin gate `viewer.IsAdmin()` → `shared.ErrNotFound`. `record.Person` has no family yet.
- `api/internal/record/duplicate.go` L29 -- the 409 warning pattern to copy for `young_parent`.
- `api/internal/shared/errors.go` -- `shared.Error`, code consts, `InvalidField`; add `young_parent`, `own_ancestor`. `shared/partialdate.go` `Compare` L39 compares common parts.
- `api/internal/httpapi/later.go` -- stubs `PostParentLinks` L29, `DeleteParentLinksId` L34, `PatchParentLinksId` L39, `GetPeople` L44, `PostSpouseLinks` L74, `DeleteSpouseLinksId` L79, `PatchSpouseLinksId` L84; move them to a new `links.go`. `convert.go` `toPerson` L50 sets an empty `Family`.
- `api/internal/httpapi/api_test.go` -- `newHarness` L106, `h.do`, `h.count`; `TestPossibleDuplicate` L389 is the model. `internal/testdb` needs `TEST_DATABASE_URL`.
- `api/openapi.yaml` -- link paths exist; spouse POST lacks 200/422; `Kin.kind` lacks `full`/`half`; `Link` is `{id}`.
- `web/app/(signed-in)/people/[id]/page.tsx` -- renders `ProfilePage`; `isAdmin` comes from `livingStatus !== undefined`. Edit at `people/[id]/edit/`.
- `web/modules/person/` -- `ProfilePage` (Card "About" L82), `DuplicateBanner`, `services/actions.ts` (`SaveResult` pattern); `web/components/{Banner,Avatar,Card,Button}`; `web/lib/api/client.ts` `unwrap`, `ApiError`.
- `tests/e2e/people.spec.ts`, `tests/support/{signIn,reset}.ts` -- serial spec, `resetStack`, `query()` for seeding.

## Tasks & Acceptance

**Execution:**
- [x] `api/migrations/00002_parent_link_and_spouse_link.sql` -- tables per the arch schema, FKs to `person`, unique pairs, `person_a_id < person_b_id`, RLS on, Down -- AD-4
- [x] `api/openapi.yaml` -- `Kin.kind` + `full`, `half`; optional `Kin.linkId`; 200 (existing link) on both POSTs; 422 on spouse POST; 404 on PATCH/DELETE; describe `young_parent` details; regenerate Go and TS -- story Notes, AD-13
- [x] `api/internal/shared/errors.go` -- `young_parent`, `own_ancestor` consts
- [x] `api/internal/record/links.go` -- create, change, remove parent and spouse links in one transaction under an advisory lock; repeat pair returns existing; own-ancestor via recursive CTE; young-parent via `Compare`; ids not found → `invalid_field` -- E01-REQ-16 to 19, AD-17
- [x] `api/internal/record/family.go` -- load parents, spouses, children and derived siblings with kinds, sort, sign thumbs in one batch; attach to `Get` -- E01-REQ-20, AD-4
- [x] `api/internal/record/search.go` -- `GET /people?name=`: admin, ≥2 letters, case-insensitive substring over the four names, 20 max -- Design (picker)
- [x] `api/internal/httpapi/links.go`, `convert.go` -- handlers replacing the stubs; `Family` from `record`
- [x] `web/utils/kinLabel.ts` -- label from sex, relation, kind -- E01-REQ-44, 45
- [x] `web/modules/person/components/FamilyCard/` -- groups, kin tiles (Avatar, shown name, label) linking to `/people/{id}`, empty state with "Link family" for the admin -- E01-REQ-20, 21
- [x] `web/app/(signed-in)/people/[id]/family/` and `web/modules/family/` -- Link family screen: current links with type select and Remove; add Parent, Spouse or Child with picker and type; refusal and warning banners; server actions -- E01-REQ-16 to 19
- [x] Profile and Edit -- Family card on the profile; "Family" entry on Edit opening Link family
- [x] Tests: Go unit (sibling type, young-parent compare, sort), Go integration (every API row in the matrix, `parent_link`/`spouse_link` only), Vitest (`kinLabel` every label, FamilyCard order and empty state, picker), Playwright `tests/e2e/family.spec.ts` for the end-to-end rows

**Acceptance Criteria:**
- AD-13: WHEN generation runs on a clean checkout, the system shall leave no diff.
- AD-4: WHEN any link is saved, the database shall hold only `parent_link` and `spouse_link` rows for it.
- INV-2: IF a request to a link call or `GET /people?name=` has no admin token, THEN the system shall answer `not_found`.
- Design: WHILE a link call is pending, the system shall disable its button.

## Implementation Notes

- `young_parent` `details.age` is the child's birth year minus the parent's, less one when the parent's birthday (by the parts both dates have) falls after the child's birth, so a parent born June 1990 with a child born March 2002 reads 11, not 12. Year-only dates give exactly child year − parent year (1990/2000 → 10).
- `PATCH /parent-links/{id}` and `PATCH /spouse-links/{id}` now return the `Link` (`{ id }`) with 200; both also document 404 and 422. Both POSTs document 404 for a caller who is not the admin.
- `GET /people?name=` matches each of the four name columns separately (no full-name match), trims the query, escapes `%` and `_`, and orders by first then last name; a non-admin gets `not_found`, but a one-letter query is refused by request validation (422) before the viewer is checked.
- Link family screen: banners show beside the call that caused them (add form or list of links); one transition disables every link control while a call is pending. Remove has no confirm sheet (EXPERIENCE: confirm sheets only for Hide and Remove access).
- Edit › Family is a "Family" card under the edit form with a "Link family" button; the profile's Family card shows the empty state and "Link family" only when nobody is linked.
- The profile skeleton gained a Family block (EXPERIENCE State Patterns).
- Decision: 2026-12-22, owner: kin and picker initials come from first and last name, matching the profile avatar. `Kin` and `SearchResult` carry `firstName` (required) and `lastName` (optional) for this.

## Plan Change Log

## Review Triage Log

Review 1 (quick lens), 2026-12-22. Verdicts: high 0, medium 3, low 5, false 0, maybe-false 0; one finding settled by the owner (#5).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| 1 | `compareKin` is not transitive and its input order varies, so a group's order can change between loads | medium | `shared.Compare` ties on missing parts and falls to the name; siblings came from map iteration and the link SQL had no `order by`. Fixed: kin are put in id order before the stable sort; a shuffled-input test was added. | patch |
| 2 | A malformed request with no admin token gets 422, not `not_found` (INV-2 AC) | low | `withValidation` runs before the viewer check for every route since S1; no person data leaks. | defer |
| 3 | `FamilyPicker` leaves an unhandled rejection and a stuck picker on an API error | medium | `findPeople` rethrew non-offline errors; `handleChange` had no catch, so `isSearching` stayed true. Fixed: a `failed` result with a message; fetching moved to `useFamilyPicker`. | patch |
| 4 | "Keep the link" resends the current form, not the warned request (AD-17) | medium | `chooseRelation` and `setKind` left the young-parent outcome in place. Fixed: changing either clears it; Vitest case added. | patch |
| 5 | Kin initials come from the shown name, unlike the person's own avatar | low | `Kin` carries only `displayName`, so "Lola Medy" shows "LM" on a tile and "RR" on her profile; the colour matches. Owner chose to match: `Kin` and `SearchResult` now carry `firstName`/`lastName`, and avatars build initials as the profile does. | patch |
| 6 | `TestFamilyCard` asserts the whole public schema | medium | It would fail when S3 adds `relative` or S5 adds `activity_event`. Fixed: asserts only relationship-named tables. | patch |
| 7 | Package-level `relationOrder` map | low | Breaks "No package-level mutable state". Fixed: `relationRank` function. | patch |
| 8 | `KinTile`/`OutcomeBanner` inline, picker logic in the UI, initials helper copied three times | low | Breaks "One folder per component" and "Keep business logic out of the UI". Fixed: own folders, a hook, `avatarPersonFromName` in `web/utils`. | patch |
| 9 | e2e picker check sleeps 500 ms then asserts absence | low | Can only pass falsely, never fail falsely; the one-letter rule is proven in Vitest, which asserts `findPeople` is never called. | reject |

## Design Notes

- **Sibling type:** shared = parents of both; a shared parent counts as non-step only when both links are non-step. No non-step shared parent → `step`; non-step parent sets equal → `full`; else `half`. A person reached through two parents is listed once.
- **Labels:** `[type] + base`. Base: Father/Mother/Parent, Son/Daughter/Child, Brother/Sister/Sibling, Husband/Wife/Spouse. Prefix: adoptive → "Adoptive father"; step → "Stepmother", "Stepson", "Stepsister"; former → "Former wife"; half → "Half-sister". Neutral step forms: "Step-parent" (EXPERIENCE), "Stepchild", "Step-sibling".
- **Order lives in the API:** `Kin` has no birth date, so `family` comes sorted by group, then by birth (`Compare` on common parts), missing year last, then shown name; the web keeps the order.
- **Link ids:** `Kin.linkId` (parents, spouses, children) lets the Link family screen change and remove; siblings have none.
- **Young parent:** warn when the child's birth is before the parent's birth + 12 years by common parts; `details: { parentId, age }`, age = child year − parent year.
- **Link family screen:** no mockup; uses Card, form field, Banner and Button patterns from S1.

## Verification

**Commands:**
- `cd api && go generate ./... && git diff --exit-code` -- expected: no diff
- `cd api && golangci-lint run && TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres go test -race ./...` -- expected: pass (Supabase running, migrations up)
- `cd web && npm run generate && npm run lint && npm run typecheck && npm test` -- expected: pass
- `npm run typecheck --prefix tests && cd tests && npx playwright test` -- expected: pass
