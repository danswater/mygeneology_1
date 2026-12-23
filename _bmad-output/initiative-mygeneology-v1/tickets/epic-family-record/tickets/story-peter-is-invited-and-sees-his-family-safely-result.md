---
title: "Peter is invited and sees his family safely"
type: feature
ticket: "3"
created: "2026-12-24"
status: built
interactive: true
review: medium
baseline_revision: "c761229e78484daf1454946a370531da164184b3"
route: full
risk: high
context:
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-peter-is-invited-and-sees-his-family-safely.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md
  - _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md
  - docs/coding-standards.md
---

## Intent

**Traces:** E01-REQ-03 to E01-REQ-07, E01-REQ-26 to E01-REQ-31; INV-1, INV-2, INV-4, INV-7; AD-3, AD-7, AD-15, AD-16, AD-18; story decisions of 2026-12-24.

**Approach:** Add the `relative` table and an `access` invitation service; widen sign-in and viewer resolution to invited and signed-in relatives; let `record.Get` serve relatives, shaped by AD-3; then the web Invite and access screen, the relative's profile view and admin-page guards.

## Code Map

- `api/migrations/00003_relative.sql` -- `relative` per the tech design; `citext` extension.
- `api/internal/access/sql/relative.sql`, `access/invitation.go` -- invite, resend, replace, access state; `email_in_use`, `email_not_sent`.
- `api/internal/access/viewer.go` -- admin first, then relative by user, then first sign-in by email (AD-16).
- `api/internal/access/signin.go`, `supabaseauth.go` -- links for invited and signed-in relatives; Supabase invite call with magic-link fallback for an existing user.
- `api/internal/record/person.go` -- `Get` for relatives; shaping in one function (AD-3).
- `api/openapi.yaml` -- `isViewer`, error notes, `PUT /people/{id}/invitation` and `GET /people/{id}/access` responses; regenerate both type files.
- `api/internal/httpapi/invitations.go` -- replaces the S3 stubs in `later.go`.
- `supabase/config.toml`, `supabase/templates/invite.html` -- invitation email to the sign-in link page.
- `web/modules/access` -- invite page, access card, confirm page `type`; `web/modules/person/components/ProfilePage` -- viewer-aware header, lock line, Invite button.
- `web/app/(signed-in)/people/[id]/{edit,family,invite}` -- admin-only guards.
- `tests/e2e/invite.spec.ts` -- the journeys; `api/internal/httpapi/privacy_test.go` -- the every-viewer raw-JSON privacy check.

## Implementation Notes

- `access` owns `relative`; `record.Get` now serves relatives and shapes the person in one function, `shapeFor` (AD-3). The admin sees every field; a relative's own record comes back in full without the stored living status and with `isViewer`; anyone else's comes back with city and country only and, while they count as living, the birth year and "about" mark only.
- `access.Invitations` owns the living rule through a small `People` interface that `record.Service.Living` implements (no photo signing); the handlers make one call each (BP-2). A missing person or a relative caller is `not_found`; a person who counts as deceased is `invalid_field` naming `id`.
- Viewer resolution order: the admin by user, then the admin email's first sign-in, then a relative by user, then an invited relative claimed by email on first sign-in (AD-16). Replacing an address unlinks the user, so the old session gets `not_found` on its next request.
- Sign-in requests now send links to invited and signed-in relatives through Supabase's invite call: it resends the invitation to a relative who has not opened it yet (an unconfirmed user, whom the sign-in link call refuses while sign-ups are off) and falls back to the sign-in link for one who has. A failed relative check still gives the same 202 and sends nothing.
- Invitations use Supabase's invite call and the new invite template (`type=invite`), which opens the same sign-in link page; the page passes the link type to `verifyOtp`.
- `loadViewer` is wrapped in React `cache`, so the layout and the page share one `GET /me` per request (INV-4).
- Ruling: `relative.email` is `text`, stored trimmed and lower-cased under a check constraint, instead of `citext` - a fresh test database has no `citext` extension, and one stored form keeps lookups simple - no behaviour cost; the tech design's `citext` is not used.
- Ruling: a resend to a user Supabase already knows (a relative who has signed in, or the admin inviting herself) sends the sign-in link email - Supabase's invite call answers `email_exists` for confirmed users (probed on the local stack) - the email reads as a sign-in link, not an invitation.
- Ruling: relatives get no disabled "See [name]'s tree" button yet - the story's requirements leave it out and the Family tree epic owns it - a small gap against EXPERIENCE.md's Profile header.
- Ruling: Access card wording "can't sign in yet", "is invited and hasn't signed in yet", "has signed in and can open MyGeneology" - EXPERIENCE.md gives the removed-state line only - wording may need Sally's pass.

## Review

Level: medium. Two fresh reviewers on the session model: group A (Go API, migration, Supabase config, and the API-to-web contracts) and group B (web and end-to-end tests). Both `Checked:` lists covered their assignments and key callers. Verdict: 4 findings, all confirmed and fixed; 0 rejected.

| # | Finding | Verdict | Evidence | Fix |
|---|---------|---------|----------|-----|
| 1 | A relative who never opened the invitation gets no email from the sign-in page | high, confirmed | Local stack: invite, then `admin/users` gives `email_exists` and `/otp` with `create_user:false` gives `422 signup_disabled`; Mailpit empty. New journey failed with the old path ("No sign-in email arrived"). | `SignIn.sendToRelative` uses the invite call; journey `AD-15: Mia, invited but never opening her invitation…` |
| 2 | `email_not_sent` (502) showed "MyGeneology is resting" instead of Try again | high, confirmed | `isOffline` treats status >= 502 as offline and ran first; new `actions.test.ts` case failed before the fix. | `email_not_sent` checked before `isOffline` |
| 3 | A refused address was wiped from the field (React resets to `defaultValue`) | medium, confirmed | `inUse` result carried no address; test failed before the fix. | `inUse` and `refused` carry the typed address; the field refills from it |
| 4 | `PutPeopleIdInvitation` held the living rule and made two feature calls (BP-2) | medium, confirmed | Handler read `EffectiveLiving` after `record.Get`, which also signed photo links. | Rule moved into `access.Invitations` behind `People`; `record.Living` |

Reviewer notes checked and not findings: a malformed address is refused with 422 `invalid_field` (new assertion in `TestInviteFromAProfile`); two concurrent first requests from one new user would give one transient 404 (no realistic trigger with `cache(loadViewer)`); `TouchInvitation` keeps any status, which S4 must handle for `removed` (the GitHub ticket store takes no script notes; raised in the build reply).

## Verification & AC Proof

| ID | Implementation (file:line) | Executed Test / Command | Observed Result |
| --- | --- | --- | --- |
| E01-REQ-04 Invite from a profile | `api/internal/access/invitation.go:65`, `web/modules/access/components/InvitePage/InviteForm.tsx` | `TestInviteFromAProfile`; e2e `E01-REQ-04, Access card…` | 200 `invited`; one "You're invited" email in Mailpit with `type=invite` |
| Decision — Living people only | `web/modules/person/components/ProfilePage/index.tsx:86` | e2e `Living people only…`; `ProfilePage` Vitest | Invite on Peter only; none on Lolo Ando or Rosa; `/invite` for Ando shows Not available |
| Decision — No invitation for the deceased | `api/internal/access/invitation.go:77` | `TestInviteLivingPeopleOnly` | 422 `invalid_field`, `details.field` = `id`; no row; no email |
| E01-REQ-05 Email already held | `api/internal/access/invitation.go:185`, `web/modules/access/services/actions.ts` | `TestEmailAlreadyHeld`; `actions.test.ts`; e2e `E01-REQ-05…` | 409 `email_in_use` naming Grace; banner "Grace Lim already uses this email address…"; field keeps the address |
| Contract — Same address, any case | `api/migrations/00003_relative.sql`, `access/viewer.go` `normalEmail` | `TestEmailAlreadyHeld` | " Grace@Example.TEST " is a resend; one row |
| E01-REQ-06 Email not sent | `api/internal/access/invitation.go:170`, `web/modules/access/services/actions.ts:75` | `TestEmailNotSent`; `actions.test.ts`; `InviteForm.test.tsx` | 502 `email_not_sent`; banner "We couldn't send Peter's invitation email…"; Try again |
| AD-16 — Saved on failure | `api/internal/access/invitation.go` `save` before `send` | `TestEmailNotSent` | Access reads `invited` after the failed send |
| Design — Try again | `InviteForm.tsx` | `TestEmailNotSent`; `InviteForm.test.tsx` | Second send 200; one email |
| Design — Access card | `web/modules/access/components/InvitePage/AccessCard.tsx:37` | e2e `E01-REQ-04, Access card…` and `AD-7…` | "can't sign in yet" → "is invited and hasn't signed in yet", "Invited as … on" → "has signed in" |
| Decision — New address replaces the old | `api/internal/access/sql/relative.sql` `ReplaceRelativeEmail` | `TestRelativeSignsIn` | 200 `invited` with the new address |
| Decision — Old address ends | same; `access/viewer.go:129` | `TestRelativeSignsIn`; `TestSignInLinksForRelatives` | Old session 404 on `/me` and the profile; old address gets no link |
| Decision — Same address resends | `invitation.go` `TouchInvitation` | `TestRelativeSignsIn` | 200, status stays `active`, session still works |
| Decision — The admin may invite herself; Admin stays admin | `access/viewer.go:87` (admin first) | `TestAdminMayInviteHerself` | 200; `/me` still `admin` |
| AD-15 — Links for relatives | `api/internal/access/signin.go:46`, `:89` | `signin_test.go`; `TestSignInLinksForRelatives`; e2e `AD-15: Mia…`, `AD-15, E01-REQ-03…` | Invited (unopened) and signed-in relatives get an email and sign in |
| E01-REQ-03 Uninvited email | `signin.go:41` | `TestSignInRequestsAlwaysAccepted`; e2e `AD-15, E01-REQ-03…` | 202 and "Check your email"; Mailpit empty for stranger@example.test |
| AD-7 — Link page first | `web/app/auth/confirm/page.tsx`, `SignInLinkPage` | e2e `AD-7, E01-REQ-07, E01-REQ-28…` | "Welcome back" page with one "Sign in" button |
| AD-16 — First sign-in | `access/viewer.go:129` | `TestRelativeSignsIn` | `/me` = relative with Peter's id; access `active`; second user with same address 404 |
| E01-REQ-07 Land on own profile | `web/modules/access/services/index.ts` `landingPath` | e2e `AD-7, E01-REQ-07…` | URL `/people/<peter>` |
| INV-2 — No access, no record | `access/viewer.go:87` | `TestStrangerSeesNothing`; `TestPrivacyForEveryViewer`; `TestSignedOutGetsNoPersonData` | 404 with only `error` for stranger and no token |
| AD-16 — Admin calls refused | record and access admin checks | `TestRelativeCannotUseAdminCalls` | 9 admin calls 404; record unchanged |
| Design — Admin pages refused | `web/app/(signed-in)/people/[id]/edit/page.tsx:18`, `invite/page.tsx:19`, `family/page.tsx` | e2e `Relative's actions, menu and admin pages…` | Not available on new, edit, family, invite |
| E01-REQ-28 Own record in full | `api/internal/record/person.go:218` | `TestShapeFor`; `TestPrivacyForEveryViewer`; e2e `AD-7…` | Full date, street; no lock line |
| Design — This is you | `ProfilePage/index.tsx:79` | e2e; Vitest | Badge on own profile only |
| INV-1 Living-person privacy | `person.go:218` | `TestShapeFor`; `TestPrivacyForEveryViewer`; e2e `INV-1, INV-7…` | Lola and Richard: `birth` keys `about`,`year` only; "Born 1941", "Born 1969" |
| INV-7 Address privacy | `person.go:218` | same | `address` keys `city`,`country`; no "Gallares" or "Rizal" in any reply to Peter |
| E01-REQ-26 Unknown and recent | `person.go` `EffectiveLiving` | `TestEffectiveLiving` (fixed clock, 1916); `TestPrivacyForEveryViewer` (Ben 1950, Lito none) | Shaped as living |
| E01-REQ-27 Unknown and old | same | `TestEffectiveLiving` (1915); `TestPrivacyForEveryViewer` (Rosa 1910); `TestInviteLivingPeopleOnly` | Shaped as deceased; not invitable |
| E01-REQ-29 Deceased dates in full | `person.go:218` | `TestShapeFor`; e2e `E01-REQ-29, INV-7…` | "Born 3 May 1915", "Died 20 January 1990", "Lived in Loay, Philippines" |
| AD-3 — Left out, not masked | `api/internal/httpapi/convert.go` `toPerson` | `TestPrivacyForEveryViewer` | No `null` in replies; withheld keys absent |
| Contract — Living status for the admin | `person.go:218`, `convert.go` | `TestPrivacyForEveryViewer` | `livingStatus` only in admin replies |
| Decision — Lock line | `ProfilePage/index.tsx:125` | Vitest; e2e `Lock line and E01-REQ-31…` | Ana (year only): "Born 1972" and the lock line |
| Design — Lives in or Lived in | `ProfilePage/index.tsx:133` | Vitest; e2e | "Lives in Tagbilaran…", "Lived in Loay…" |
| Design — Relative's profile actions | `ProfilePage/index.tsx` | Vitest; e2e | No Edit, Invite or Living badge |
| Design — Relative's menu | `web/components/PageShell/MenuButton.tsx` (unchanged) | e2e `Relative's actions…` | Menu holds Sign out only |
| E01-REQ-31 No empty labels | `ProfilePage/index.tsx` | Vitest; e2e | Ana: no Lives in row, no About card when nothing is recorded |
| AD-18 — Photos for relatives | `person.go:169` (photos signed for relatives) | e2e `Photos for relatives…` | Richard's photo loads; kin thumbnail on Peter's Family card |
| E01-REQ-30 Admin sees all | `person.go:218` | `TestShapeFor`; `TestPrivacyForEveryViewer` | Full dates, street, `livingStatus` |
| INV-4 Load floor | `web/modules/access/services/index.ts` (`cache(loadViewer)`) | — | NOT VERIFIED: phone load time is the person step and S5's measure |
| OKR-4, OKR-5 | access for relatives; load floor held | — | NOT VERIFIED here; S5 records and reads both |
| Person step (hitl) | `supabase/config.toml`, `supabase/templates/invite.html` | — | NOT VERIFIED: Gmail sender, invite and magic-link templates and sign-ups off on the cloud project, and a real invitation opened on a phone |

Commands (all after the last edit):
- `cd api && go generate ./...` and `cd web && npm run generate` -- no change beyond the committed generated files
- `cd api && PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig golangci-lint run ./...` -- 0 issues
- `cd api && PKG_CONFIG_PATH=… TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres go test -race -count=1 ./...` -- pass (access, httpapi, record, shared)
- `cd web && npm test` -- 14 files, 89 tests pass; `npm run lint`, `npx tsc --noEmit` -- pass
- `cd tests && npx tsc --noEmit && npx playwright test` -- 31 passed
- Mutation checks: removing address withholding fails `TestShapeFor`; removing birth trimming fails `TestPrivacyForEveryViewer`; the old relative send path fails the `AD-15: Mia…` journey
