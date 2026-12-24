---
title: "Find anyone, fix anything"
type: feature
ticket: "4"
created: "2026-12-24"
status: built
interactive: true
review: medium
baseline_revision: "b34a343fb1e7a5316e50bf4720239614102406b1"
route: full
risk: high
context:
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-find-anyone-fix-anything.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md
  - _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md
  - docs/coding-standards.md
---

## Intent

**Traces:** E01-REQ-08, E01-REQ-22 to E01-REQ-25, E01-REQ-40 to E01-REQ-42; INV-1, INV-2, INV-4, INV-7; AD-16, AD-19; story decisions of 2026-12-24.

**Approach:** Add `person.hidden_at` and `unaccent` (migration 00004). Filter hidden people out of every `person` read except the hidden list and the duplicate check. Open search to relatives. Hide, restore and remove access end a relative's access in the same transaction, then delete that relative's Supabase sessions. Web: Search page, Hide sheet with an Undo note, Hidden people page, Remove access sheet, and a Not available page that signs a refused viewer out.

## Code Map

- `api/migrations/00004_hidden_person_and_search.sql`: `hidden_at`, `unaccent`.
- `api/internal/record/hide.go`: Hide, Restore, Hidden, Known; `AccessEnder` seam to `access`.
- `api/internal/record/sql/*.sql`: `hidden_at is null` on GetPerson, UpdatePerson, KinPeople, PersonExists, PersonPhotoID, SetPersonPhoto, ClearPersonPhoto, SearchPeople; `hidden` flag on DuplicateCandidates.
- `api/internal/access/removal.go`, `access/authsql/`: EndAccessTx (relative to `removed`), EndSessions (delete `auth.sessions` rows; never the admin's).
- `api/internal/access/invitation.go`: Remove; inviting a removed relative replaces the row (invited, sign-in unlinked); a second hidden check under the invitation lock.
- `api/internal/access/token.go`, `viewer.go`, `sql/relative.sql`: sign-in time from `amr` and the fresh-sign-in rule on ClaimRelative; ClaimAdminRelative for the admin's own invitation.
- `api/internal/httpapi/{people,hidden_people,invitations}.go`: the four S4 endpoints replace the `later.go` stubs.
- `web/modules/search`, `web/modules/hide`, `web/components/{ConfirmSheet,PersonRow,LocalDate}`, `web/modules/access/components/{NotAvailable,InvitePage/RemoveAccessButton}`, `web/modules/person/components/DuplicateBanner`, `web/app/(signed-in)/{search,hidden}`.
- `tests/e2e/find-and-fix.spec.ts`: the journeys. `api/internal/httpapi/{hide,search,remove_access}_test.go`: API cases, including the high-risk walk `TestHiddenNeverLeaks`.

## Verification & AC Proof

| ID | Implementation (file:line) | Executed Test / Command | Observed Result |
| --- | --- | --- | --- |
| E01-REQ-40 — Search by name | `api/internal/record/sql/search.sql:8` | `TestSearchByName`; e2e "E01-REQ-40, E01-REQ-41" | Pass: Peter finds Lola Medy |
| Contract — Any viewer searches | `api/internal/record/search.go:37` | `TestSearchByName`, `TestSearchRefusesStrangers` | Pass: relative 200; stranger 404 |
| Contract — Part of a name | `api/internal/record/sql/search.sql:8` | `TestSearchByName` ("reme", "CRUZ", "medy") | Pass |
| Arch — Accents ignored | `api/migrations/00004_hidden_person_and_search.sql:4`, `search.sql:8` | `TestSearchByName`; e2e "Accents ignored" | Pass: "Pena" finds Luz Peña |
| Contract — Two letters | `api/internal/record/search.go:37` | `TestSearchNeedsTwoLetters` ("L", "  L ") | Pass: 200, empty list |
| Contract — Twenty at most | `api/internal/record/search.go:18` | `TestSearchTwentyAtMost` (25 Santos) | Pass: 20 |
| AD-19 — Hidden not found (search) | `api/internal/record/sql/search.sql:8` | `TestHideAndRestore`, `TestHiddenNeverLeaks` | Pass |
| E01-REQ-41 — Search results | `web/components/PersonRow/index.tsx:41` | `SearchPage` page test; e2e "E01-REQ-40, E01-REQ-41" | Pass: row opens Lola's profile |
| Design — Nickname in row | `web/components/PersonRow/index.tsx:41` | `SearchPage` page test; e2e | Pass: "Remedios Cruz Reyes · Lola Medy" |
| Design — Birth year in row | `web/components/PersonRow/index.tsx:41` | `SearchPage` page test; e2e | Pass: "Born 1941" |
| Design — As you type | `web/modules/search/components/SearchPage/useSearch.ts:26` | `SearchPage` "As you type" | Pass: nothing after "L"; results after "Lo" |
| E01-REQ-42 — No match | `web/modules/search/components/SearchPage/index.tsx:86` | `SearchPage` page test; e2e | Pass: "Nobody matches “Lolo Pepe”" |
| Design — Nickname hint | `web/modules/search/components/SearchPage/index.tsx:86` | `SearchPage` page test; e2e | Pass |
| Design — Search entry points | `web/components/PageShell/index.tsx:105` | e2e "Search entry points" | Pass: tab enabled; both open Search |
| E01-REQ-22 — Delete hides | `api/internal/record/hide.go:37` | `TestHideAndRestore`; e2e "E01-REQ-22, Hidden page" | Pass: gone for admin and Peter |
| Design — Confirm before hiding | `web/modules/hide/services/index.ts:44` | `HideButton` tests (he/she/they); e2e | Pass |
| Design — Undo | `web/modules/hide/components/HideButton/index.tsx:79` | `HideButton` "Undo" tests; e2e "Confirm before hiding, Undo" | Pass: back to `/search?q=Richard`, note 8 s |
| Design — Undo restores | `web/modules/hide/components/UndoNote/index.tsx:78` | `UndoNote` tests; e2e "Undo restores" | Pass: back in search and on Ana's card |
| AD-19 — Kept, not erased | `api/internal/record/hide.go:37` | `TestHideAndRestore` (fields, photo, link) | Pass |
| AD-19 — Gone from profiles | `api/internal/record/family.go:219` | `TestHideAndRestore`, `TestHiddenNeverLeaks` | Pass |
| AD-19 — Gone from the picker | `api/internal/record/sql/search.sql:8` | `TestHideAndRestore` | Pass |
| Decision — Hidden page | `api/internal/record/sql/people.sql:18` | `TestHideAndRestore`; e2e "Hidden page" | Pass: 404 `not_found`; Not available |
| Decision — Siblings stay siblings | `api/internal/record/family.go:219` | `TestSiblingsStaySiblings` | Pass: Mia still full sister |
| Decision — The admin may hide herself | `api/internal/record/hide.go:37` | `TestTheAdminMayHideHerself` | Pass: 204 |
| Decision — Admin stays admin | `api/internal/access/removal.go:77` | `TestTheAdminMayHideHerself` | Pass: role admin; adds a person; sessions kept |
| E01-REQ-23 — Delete ends access | `api/internal/access/removal.go:55` | `TestHidingARelativeEndsAccess` | Pass: removed; `/me` 404; sessions ended |
| Decision — Hidden matches warn | `api/internal/record/duplicate.go:18` | `TestHiddenMatchesWarn` | Pass: 409 names both |
| Contract — Hidden flag on a match | `api/internal/record/duplicate.go:18` | `TestHiddenMatchesWarn` | Pass: only the duplicate flagged |
| Decision — Hidden matches marked | `web/modules/person/components/DuplicateBanner/index.tsx:57` | `DuplicateBanner` test | Pass |
| Design — Hidden people page | `web/modules/hide/components/HiddenPeoplePage/index.tsx:42` | `HiddenPeoplePage` test; e2e "E01-REQ-24" | Pass |
| Design — Nobody hidden | `web/modules/hide/components/HiddenPeoplePage/index.tsx:42` | `HiddenPeoplePage` test; e2e | Pass |
| E01-REQ-24 — Restore | `api/internal/record/hide.go:67` | `TestHideAndRestore`; e2e "E01-REQ-24" | Pass: former husband again |
| E01-REQ-25 — Restore needs a new invitation | `api/internal/record/hide.go:37` | `TestHidingARelativeEndsAccess` | Pass |
| Design — Restored relative's reply | `api/internal/access/invitation.go:157` (CanSignIn: invited or signed-in only) | `TestHidingARelativeEndsAccess`; e2e "E01-REQ-25" (Mailpit) | Pass: 202, no email |
| AD-16 — Admin only (hide, restore, list) | `api/internal/record/hide.go:37`, `:67`, `:82` | `TestHideAndRemoveNeedTheAdmin` | Pass: 404, nothing changed |
| E01-REQ-08 — Remove access | `api/internal/access/invitation.go:122` | `TestRemoveAccess`; e2e "E01-REQ-08" | Pass |
| Design — Confirm before removing | `web/modules/access/components/InvitePage/RemoveAccessButton.tsx:60` | `AccessCard` tests; e2e | Pass |
| Design — Pronouns by sex | `web/utils/pronouns.ts:14` | `pronouns` tests; `HideButton`, `AccessCard` tests; e2e Grace | Pass |
| Design — Removed access card | `web/modules/access/components/InvitePage/AccessCard.tsx:52` | `AccessCard` test; e2e | Pass |
| AD-16 — Signed out everywhere | `api/internal/access/authsql/sessions.sql:7` | `TestRemoveAccess` (recording stub); `TestAuthSessionsEndsEverySession` (SQL); e2e counts `auth.sessions` | Pass: 0 sessions left |
| Design — Removed relative's next visit | `web/modules/access/components/NotAvailable/index.tsx:4`, `web/app/(signed-in)/search/page.tsx:20` | e2e "E01-REQ-08" (profile and Search) | Pass |
| Design — Signed out on refusal | `web/modules/access/components/NotAvailable/index.tsx:4` | e2e "E01-REQ-08" | Pass: cookies cleared; next page Sign in |
| Arch — Invite again | `api/internal/access/invitation.go:185` | `TestInviteARemovedRelativeAgain` | Pass: invited, same and new address |
| Arch — Fresh sign-in after re-invite | `api/internal/access/sql/relative.sql:15` | `TestInviteARemovedRelativeAgain`; e2e "Invite again" | Pass: old token 404; new link lands on profile |
| AD-16 — Admin only (remove) | `api/internal/access/invitation.go:122` | `TestHideAndRemoveNeedTheAdmin` | Pass |
| High-risk walk (story Notes) | all `person` reads | `TestHiddenNeverLeaks` | Pass |
| INV-1, INV-7 | search returns birth year only, no address | `TestHiddenNeverLeaks`, `TestPrivacyForEveryViewer` | Pass |
| INV-2 | `api/internal/access/removal.go:55` | `TestRemoveAccess`, `TestHidingARelativeEndsAccess` | Pass |
| INV-4 | search limit 20, one query | `TestSearchTwentyAtMost` | Pass; load floor itself NOT VERIFIED (no load test) |

Commands, run after the last edit:

- `go generate ./...` in `api/` and `npm run generate` in `web/`: no diff.
- `go vet ./...`, `golangci-lint run ./...`: 0 issues.
- `TEST_DATABASE_URL=… go test -race -count=1 ./...`: access, httpapi, record, shared ok.
- `npm test` in `web/`: 22 files, 127 tests passed. `npm run lint`, `npm run typecheck`: pass.
- `npx playwright test` in `tests/`: 43 passed.
- Mutation checks: 12 Go mutants and 3 web mutants (tab bar above the Undo note, Search page viewer check, back to a hidden person's sub-page) each fail a test.

## Rulings

- Ruling: removal deletes the relative's `auth.sessions` rows directly, by auth user id or email (owner decision in this session, 2026-12-24). Local GoTrue 2.199 has no admin logout endpoint, and a ban does not end sessions. Winston adds this to AD-16.
- Ruling: a relative's claim needs a sign-in at or after the invitation (`date_trunc('second', invited_at) <= signed_in_at`; sign-in time from the latest `amr` timestamp, else `iat`). This keeps a removed relative's old session out after a re-invite. The admin's own invitation is exempt (ClaimAdminRelative).
- Ruling: hide, restore and remove are idempotent (204 again). Remove on a person with no invitation gives 204. Remove on a missing person gives 404.
- Ruling: a failed session delete is logged with ids and code `sessions_not_ended`, not returned; access already ended in the committed transaction.
- Ruling: the migration's Down drops `unaccent` too.
- Ruling: the Undo note lives in the signed-in layout and in sessionStorage, so it outlasts the move back. The previous screen is read again after it shows. When that screen belongs to the hidden person, the admin goes to her own profile.
- Ruling: search rows read "Born [year]" with no "about"; `SearchResult` has no about flag.
- Ruling: `contract.yaml` still says `minLength: 2` on `GET /people` `name`; `api/openapi.yaml` (canonical) drops it so "L" gives 200 with an empty list, as the story's Two letters row asks. Winston updates `contract.yaml`, with three more differences `api/openapi.yaml` (canonical) has: `HiddenPerson` lists `id`, `name` and `hiddenAt` as required; hide, restore, `GET /hidden-people` and `DELETE /people/{id}/access` add 404; and a `possible_duplicate` match carries `hidden: true` for a hidden person.
- Ruling (code review, 2026-12-24): migration 00005 adds `relative.access_from`, the start of a relative's current access; a sign-in counts only when it began since then, on the first claim and on every request. A resend leaves it; a new invitation after a removal or a new address moves it. The same migration frees a removed relative's address (partial unique index). Winston adds both to AD-16 and the data schema.
- Ruling (code review, 2026-12-24): `/me` leaves out `personId` while the viewer's own record is hidden, so the admin who hides herself lands on Welcome.
- Ruling (code review, 2026-12-24): Search keeps the name in the tab's `sessionStorage`, not in `?q=`, so no name reaches request logs or history; signing out clears it. The design's "Back returns to the same results" still holds.

## Review

- Level: medium. Two fresh reviewers on the session model: `api/` (with the API-to-web contract) and `web/` plus `tests/`. Coverage matched both assignments.
- Verdict: 7 confirmed defects, all fixed and re-verified:
  1. The admin's own access card stayed "invited" when her session predated her self-invite. Fixed with ClaimAdminRelative; `TestAdminMayInviteHerself` now uses a two-day-old session and failed before the fix.
  2. An invite racing a hide could invite a hidden person. Fixed with a second check under the invitation lock.
  3. A photo upload or removal racing a hide could change a hidden person's photo. Fixed with `hidden_at is null` on the writes; 0 rows gives `not_found`. Race only, so no behaviour test.
  4. A removed relative opening Search got the search box and stayed signed in. Fixed with the viewer check on the Search page; e2e added.
  5. Going back after a hide could land on the hidden person's Edit page. Fixed; `HideButton` test added.
  6. A failed Undo cleared the note silently. Fixed; the note now says the person is still hidden.
  7. Hidden people rows showed one initial. Fixed.
- Also fixed: an e2e step depended on an 8-second note started in the previous test (moved), and an API test fake whose clock could trail the database's (fake sign-in now one second ahead).
- Rejected: none.
- NOT VERIFIED (hosted Supabase):
  - That the API's database role may delete from `auth.sessions`.
  - That `amr` keeps the first sign-in time after a refresh. Local GoTrue does.
  - That `unaccent` resolves on the API's `search_path`.
  - Check each on the hosted project before going live (story 1.7).
- Accepted as is, matching the codebase: ConfirmSheet has no focus trap, like the Menu sheet. The Restore buttons share one name, with a `title` for each person.

## Code Review

### 2026-12-24

> **Code review complete.** 5 `decision-needed` (all resolved to `patch`), 17 `patch`, 0 `defer`, 24 rejected.

Level: high. Target: branch `feat/5-find-anyone-fix-anything` (b34a343..3138d4f), sharded, cleanroom checkout. Eleven fresh reviewers on the session model; every lens covered its slice.

- [x] [Review][Patch] (Decided 2026-12-24: option a, access-start time on claim) Old sessions of a re-invited relative come back — `RelativeByAuthUser` matches `auth_user_id` only [api/internal/access/sql/relative.sql:4]. After a re-invite and a fresh claim, every pre-removal session of the same Supabase user works again (for its access token's hour, or for good when ending sessions failed). `TestInviteARemovedRelativeAgain` passes only because `relativeToken` mints a new user id [api/internal/httpapi/remove_access_test.go:84]; comments at relative.sql:8-11 and invitation.go:66-68 overclaim. Options: (a) store an access-start time on claim and require `signed_in_at >=` it in `RelativeByAuthUser`; (b) accept, fix the test to reuse Peter's user id, and correct the comments. Recommended: (a) — the story's high risk is a removed relative's old phone.
- [x] [Review][Patch] (Decided 2026-12-24: option a, partial unique index migration) A removed or hidden relative's address stays taken — `relative.email` is unique across every status [api/migrations/00003_relative.sql:10] and `EmailHolder` ignores status, so inviting another person with it gives `email_in_use`; for a hidden holder the web banner names nobody (`GET /people/{id}` is 404). Options: (a) a new migration with a partial unique index excluding `removed`, and `EmailHolder` skipping removed rows; (b) release the address on removal; (c) keep, and make the banner say the holder is hidden. Recommended: (a) — keeps the row and frees the address.
- [x] [Review][Patch] (Decided 2026-12-24: option a, hidden own record counts as none) The admin who hides her own linked record lands on Not available — `/me` still returns the hidden `personId`, so `/` and "Go to my profile" loop to it. Options: (a) leave a hidden person out of the viewer's `personId` so she lands on Welcome; (b) refuse Hide on her own record in the web; (c) send her to Hidden people. Recommended: (a) — keeps the owner's decision that she may hide herself.
- [x] [Review][Patch] (Decided 2026-12-24: option a, name kept out of the URL; applied with the tab's sessionStorage, since Next.js drops custom history.state on every refresh) [Spec conflict] Searched names go into the URL as `?q=` [web/modules/search/components/SearchPage/useSearch.ts:38] and so into Cloud Run request logs and browser history, against "never log names". Options: (a) keep the name in `history.state` instead of the URL; (b) keep `?q=` and accept it. Recommended: (a) — Back still returns to the results.
- [x] [Review][Patch] (Decided 2026-12-24: option a, re-read status, skip send) Hide racing an invite still emails the link — `save` holds the lock, reads `Living` on the pool (sees the uncommitted hide as shown) and commits; the hide then removes the row; `Invite` still sends and returns 200 with status `removed` [api/internal/access/invitation.go:85]. Options: (a) re-read the status after `save` and skip the send with not_found when removed; (b) take `LockInvitation` before `HidePerson` and accept the leftover email window. Recommended: (a).
- [x] [Review][Patch] Link writes by link id ignore hidden people: a stale tab deletes a hidden person's link, lost on Restore; Hide does not take `LockLinks` [api/internal/record/sql/links.sql:29]
- [x] [Review][Patch] Session ending runs on the request context after commit; a disconnect cancels it — use `context.WithoutCancel` [api/internal/access/removal.go:77]
- [x] [Review][Patch] A removed relative typing on an open Search page gets "Try again" forever and is not signed out; `findPeople` maps not_found to failed [web/modules/family/services/actions.ts:77]
- [x] [Review][Patch] Back after Hide can leave MyGeneology: `history.length > 1` counts other sites and Sign in [web/modules/hide/components/HideButton/index.tsx:81]
- [x] [Review][Patch] A second tap on Hide after success goes back two screens: the sheet stays enabled until unmount [web/modules/hide/components/HideButton/index.tsx:39]
- [x] [Review][Patch] The "Undo restores" e2e test clicks the 8-second note left by the previous test [tests/e2e/find-and-fix.spec.ts:145]
- [x] [Review][Patch] No test that offline or no token never signs a viewer out [web/modules/access/services/index.ts:32]
- [x] [Review][Patch] No tests for the failed and offline paths of Remove access and Restore [web/modules/access/components/InvitePage/RemoveAccessButton.tsx:33]
- [x] [Review][Patch] No test that Hide and Remove still give 204 and end access when ending sessions fails [api/internal/httpapi/api_test.go:90]
- [x] [Review][Patch] No test decodes a Supabase-shaped token for the `amr` sign-in time [api/internal/access/token.go:34]
- [x] [Review][Patch] Siblings over a hidden parent tested only as full siblings; the story names half and step too [api/internal/httpapi/hide_test.go:210]
- [x] [Review][Patch] `useSearch` repeats `useFamilyPicker`'s sequenced lookup; share one hook [web/modules/search/components/SearchPage/useSearch.ts:23]
- [x] [Review][Patch] Restore from Hidden people leaves a stale "is hidden. Undo" note [web/modules/hide/components/HiddenPeoplePage/RestoreButton.tsx:26]
- [x] [Review][Patch] `Sex` union declared by hand and literal `minHeight: '64px'`, against the coding standards [web/modules/hide/components/HideButton/index.tsx:16]
- [x] [Review][Patch] Hide, Remove access and Undo outcome and navigation logic sits in components, not hooks [web/modules/hide/components/HideButton/index.tsx:79]
- [x] [Review][Patch] Hidden people rows copy `PersonRow`'s row style [web/modules/hide/components/HiddenPeoplePage/index.tsx:24]
- [x] [Review][Patch] Rulings hand-off misses the other contract.yaml drift (HiddenPerson required, new 404s, `hidden` flag); the proof row for "Restored relative's reply" cites removal.go:55, not `CanSignIn` [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-find-anyone-fix-anything-result.md:101]

Rejected (24): AD-16 session delete (owner ruling); routes without Not available (every page load goes through it; typed Search is a patch above); Peter's hide and restore and the hidden match proven at API and component level; wording and rune counting (low); restore keeps access removed (E01-REQ-25); sign-out redirect on Not available (low, lands on Sign in); ConfirmSheet focus (settled in prior review); hosted `auth.sessions` grant, `amr` stability, `unaccent` schema and Down (settled: NOT VERIFIED for story 1.7, Down is a ruling); invite pool nesting (MaxConns 8, one admin); resend racing a first claim (low, `/me` claims at once); unaccent vs `foldName` (separate features); `web/AGENTS.md` (written by `next dev`).

Applied 2026-12-24, all 22 items, uncommitted in the working tree. Checks run fresh after the last edit:
- `go generate ./...` (api), `npm run generate` (web): regenerated, no hand edits.
- `go test -race ./...` against the local stack, migrated to 00005: pass. With each fix reverted, `TestInviteARemovedRelativeAgain`, `TestARemovedRelativesAddressIsFree`, `TestTheAdminMayHideHerself` and `TestHiddenLinksStayForTheRestore` failed.
- `golangci-lint run ./...`: 0 issues. Web `npm run lint`, `npm run typecheck`, `npm test`: pass (143 tests). `tests` typecheck: pass.
- `npx playwright test`: 43 passed.
- Not tested by a behaviour test: the hide-versus-invite race (race only).

Gap sweep after the fixes (one fresh reviewer on the full diff since b34a343): 3 confirmed, all fixed and re-verified.
- [x] [Review][Patch] The invite re-check alone left a window: Hide took the invitation lock only after hiding. Hide now ends access (and takes the lock) before it hides the person; a plain Remove access racing an invite gives 200 removed with no email, not 404 [api/internal/record/hide.go:44]
- [x] [Review][Patch] With her own record hidden the admin landed on "Add yourself first" and could add a second record of herself. `/me` adds `ownRecordHidden`; Welcome shows "Your own record is hidden." with Hidden people, and `/people/new?self=1` no longer adds herself [web/app/(signed-in)/welcome/page.tsx:13]
- [x] [Review][Patch] Migration 00005's Down failed once an address was reused; it now deletes the removed duplicate rows first [api/migrations/00005_relative_access_start_and_free_address.sql:26]
- Checks after these: `go test -race ./...` pass, golangci-lint 0 issues, goose down/up of 00005 on the local stack OK, web lint/typecheck/144 unit tests pass, `npx playwright test` 43 passed.
