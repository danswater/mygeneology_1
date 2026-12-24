---
title: "Is the family using it?"
ticket: "1.5"
status: built
interactive: true
review: "medium"
baseline_revision: "5a22a2037c0a44b83a0adddd94960596c620c7df"
---

# Result: Is the family using it? (1.5)

## Verification & AC Proof

Commands, all run after the last edit:

- `cd api && PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres go test -race ./...`: all packages ok.
- `cd api && golangci-lint run ./...`: 0 issues. `go generate ./...`: no diff beyond this change.
- `cd web && npm run lint && npm run typecheck && npx vitest run`: 30 files, 177 tests pass.
- `cd tests && npx playwright test`: 49 passed, the 6 in `e2e/activity.spec.ts` among them. `e2e/activity.spec.ts` was run again after the review fixes: 6 passed.

| ID | Implementation (file:line) | Executed Test / Command | Observed Result |
| --- | --- | --- | --- |
| E01-REQ-35 — Open events | api/internal/httpapi/people.go:35, api/internal/analytics/events.go:24 | `TestProfileOpenedEvents` | Two `profile_opened` rows, each with Peter's relative id, the person id and the time |
| Arch — Profile opened | api/internal/analytics/events.go:24 | `TestProfileOpenedEvents`; e2e "Appeared event" | Pass |
| Arch — No event on refusal | api/internal/httpapi/people.go:31 (records only after `record.Get` succeeds) | `TestNoOpenEventOnRefusalOrForTheAdmin` | 404 `not_found`; no event |
| Arch — Admin opens not counted | api/internal/analytics/events.go:25 | `TestNoOpenEventOnRefusalOrForTheAdmin` | No event |
| E01-REQ-37 — Load time events | web/modules/activity/components/AppearedReport/index.tsx, api/internal/httpapi/events.go | e2e "Appeared event: Peter opens Lola on a phone"; `AppearedReport` test | One `profile_appeared` with Lola's id, a duration above 0 and `phone` |
| AD-20 — What is measured | web/modules/activity/services/appearTimer.ts, components/TapTimer/index.tsx | `appearTimer.test.ts` (6 cases); e2e "a move inside the app is timed from the tap" | Page load is timed from navigation start, a move from the tap; Back is left out |
| AD-20 — Phone or other | web/modules/activity/services/index.ts:61 | Vitest `deviceOf`; e2e "Phone or other" (Desktop Chrome) | `phone` on a Pixel 7; `other` on Desktop Chrome |
| Arch — Appeared event | api/internal/analytics/events.go:35 | `TestAppearedEvent` | Row holds the viewer's id (relative id, or the `app_admin` id for the admin), person id, ms and device |
| Contract — Bad report | api/openapi.yaml `/events/appeared`, api/internal/httpapi/middleware.go:137 | `TestBadAppearedReport` (−5, `tablet`, no `personId`, text, fraction, `Phone`, unknown surface) | 422 `invalid_field` naming the field; no row |
| Contract — Signed in only | api/internal/analytics/events.go:36 | `TestBadAppearedReport` (no token, stranger) | 404 `not_found`; no row |
| Design — Silent report | web/modules/activity/services/actions.ts, AppearedReport `.catch` | `AppearedReport` test "Silent report" | The profile's HTML is unchanged; no alert or status |
| E01-REQ-39 — Events carry ids only | api/migrations/00006_activity_event.sql | `TestEventsCarryIdsOnly` | Columns are exactly id, name, actor_id, person_id, duration_ms, device, occurred_at; no name, email or year in any row |
| E01-REQ-33 — Analytics for the admin only | web/app/(signed-in)/activity/page.tsx | `MenuButton` test; e2e "Not available" | A relative has no Activity menu item and sees no page |
| AD-16 — Admin only | api/internal/analytics/activity.go:35 | `TestActivityIsForTheAdminOnly` | 404 `not_found` for Peter, no token and a stranger |
| Design — Not available | web/app/(signed-in)/activity/page.tsx (`AdminRefusal`) | e2e "Not available" | "This page isn't available" |
| Design — Menu item | web/components/PageShell/MenuButton.tsx:108 | `MenuButton` test; e2e "Verify" | The admin's Menu offers Activity |
| Decision — Philippine month | api/internal/analytics/activity.go:69 | `TestMonthOf`; `TestActivityMonthIsPhilippineTime` | Mia (00:30 on 1 December, Manila) counts in December; Peter (23:30 on 30 November) counts in November |
| Design — Heading | web/modules/activity/services/index.ts:18 | ActivityPage test; e2e "Verify" | "Activity · December 2026" |
| E01-REQ-34 (OKR-1) — Approved people | api/internal/record/hide.go:144 | `TestActivityMeasures` | 12 (hidden person left out, the admin's record included) |
| E01-REQ-36 (OKR-4) — Relatives coming back | api/internal/analytics/activity.go:51 | `TestActivityMeasures` | came back 2 (Peter, Lito), with access 3 |
| AD-22 — Relatives with access | api/internal/access/sql/relative.sql:47, api/internal/access/viewer.go:200 | `TestActivityMeasures` (also after the admin invites herself) | 3; the admin is not counted |
| Decision — Came back counts every opener | api/internal/analytics/sql/events.sql (CountOpeners) | `TestCameBackCountsEveryOpener`; `TestActivityMeasures` (Lito removed) | Hiding Mia keeps came back at 2; with access drops from 3 to 2 |
| Design — People label | web/modules/activity/components/ActivityPage/index.tsx:59 | ActivityPage test | Pass |
| Design — Came-back label | ActivityPage/index.tsx:65 | ActivityPage test | Pass |
| Design — Came-back row | ActivityPage/index.tsx:66 | ActivityPage test | "2 of 3 relatives with access · goal 20%" and "67%" |
| Design — Load-time label | ActivityPage/index.tsx:71 | ActivityPage test | Pass |
| E01-REQ-38 (OKR-5) — Load time measure | api/internal/analytics/activity.go:77 | `TestPercentile75`; `TestPhoneLoadTime` | Durations 1000, 2000, 3000 and 4000 ms give 3000 |
| AD-20 — Phones only | api/internal/analytics/sql/events.sql (PhoneDurations) | `TestPhoneLoadTime` | An `other` load at 9000 ms is ignored |
| Decision — Relatives' loads only | events.sql PhoneDurations (`actor_id is distinct from admin`) | `TestPhoneLoadTime`; `TestNoActivityYet` | An admin phone load at 8000 ms is ignored |
| Contract — No load time | api/internal/analytics/activity.go:61 | `TestPhoneLoadTime`; `TestNoActivityYet` | `phoneAppearP75Ms` is absent |
| Decision — No phone opens yet | ActivityPage/index.tsx:72-75 | ActivityPage test | "–" and "No phone opens yet this month"; the other rows show |
| Design — Large number | StatRow.tsx (`fontSize.number`, tabular figures) | ActivityPage test; e2e "Verify" | Pass |
| Design — Progress bar | StatRow.tsx (`role="progressbar"`) | ActivityPage test; e2e (3 bars) | Pass |
| Decision — People bar | services/index.ts:33 | ActivityPage test; Vitest measures | 10 people: 25% |
| Decision — Came-back bar | services/index.ts:38 | ActivityPage test | Share 30%: 100% |
| Decision — Load-time bar | services/index.ts:43 | ActivityPage test | 5 s: 80% |
| Design — People goal | ActivityPage/index.tsx:60 | ActivityPage test; e2e | "Goal: 40 · good: 80" |
| Design — Came-back goal | ActivityPage/index.tsx:66 | ActivityPage test; e2e | "goal 20%" |
| Design — Load-time goal | ActivityPage/index.tsx:72 | ActivityPage test; e2e | "Must stay under 4 s · good: 2.5 s" |
| Design — Footnote | ActivityPage/index.tsx (inside the card, as in the mockup) | ActivityPage test; e2e | Pass |
| Contract — Any activity | api/internal/analytics/sql/events.sql (AnyRelativeEvent) | `TestNoActivityYet` | `false` with only the admin's loads; `true` after Peter's |
| Design — No activity yet | ActivityPage/index.tsx:45-51 | ActivityPage test | "No activity yet" and "Numbers appear once relatives start opening profiles." |
| Decision — Last opened | api/internal/access/invitation.go:142, web/modules/access/components/InvitePage/AccessCard.tsx:31 | `TestAccessCardLastOpened`; AccessCard test; e2e "Last opened" | "Last opened MyGeneology 3 days ago." / "today."; absent for Grace |
| INV-4 — load floor | measured here as OKR-5 | — | NOT VERIFIED: the live-site floor check belongs to 1.7 |
| OKR-1, OKR-4, OKR-5 | the three measures above | API and page tests above | Each OKR has a number to read; the three-month reading is the owner's |
| Verify (story) | — | e2e `activity.spec.ts` (local stack, Pixel 7) | Peter opens profiles on a phone; the admin sees the people count, "1 of 2 relatives with access", 50% and a phone load time; Peter's card reads "Last opened MyGeneology today."; Peter gets Not available |

Rulings:

- Ruling: the viewer carries its own row id (`access.Viewer.ID`: the relative's id, or the admin's `app_admin` id), and events name their actor by it. Why: AD-9 calls for the relative's id, and a removed relative's row outlives their sign-in. Cost if wrong: actor ids in old events would need remapping.
- Ruling: relatives with access is counted from `relative` alone, with no join to `person`. Why: hiding a person ends their access in the same transaction, and a hidden person cannot be invited, so AD-22's "shown person" condition always holds. Cost if wrong: a future path that hides without ending access would over-count.
- Ruling: Philippine time is a fixed UTC+8 zone, not the `Asia/Manila` database. Why: the Philippines keeps no daylight saving time, and the container needs no tzdata. Cost if wrong: a future DST rule would shift the month boundary by an hour.
- Ruling: with no relatives with access, the came-back value shows "–" and the bar is empty. Why: the share is undefined. Cost if wrong: a display change only.
- Ruling: a missing property in an inline request schema now names its field (`fieldPath`, api/internal/httpapi/middleware.go:137). Why: the story asks for `invalid_field` on a missing `personId`, and kin-openapi gave only `body`. Cost if wrong: none for the earlier calls; `TestSaveRules` still passes.

## Review

- Level: medium. Two fresh reviewers, the session's default subagents: one for the Go API and the contract, one for the web service and the Playwright journeys. Coverage was complete; each reviewer's `Checked:` list matched its assignment.
- Verdict: no code defects.
- Fixed: the Activity footnote now sits inside the card, and the stat-row hairline sits above the bar, as in the mockup.
- Rejected: on the access card, "Last opened" also shows for a relative who was invited again. The rule is "WHILE a relative has an open event", and the relative row is the same person, so the line is true. The S3 and S4 status line is unchanged.
- Rejected: opens are also recorded when other pages load a person through `GET /people/{id}`. That matches "WHEN the Go API returns a profile to a relative", and those pages are admin-only except Family.
- Noted, not acted on: on a page the browser loads itself, the load time is measured at the hydration effect, so it can read a little high. That is the safe direction against the 4 s floor.
