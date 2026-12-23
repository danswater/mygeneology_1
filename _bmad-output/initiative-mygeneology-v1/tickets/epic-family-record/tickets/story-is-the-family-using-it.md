---
id: 5
type: story
title: "Is the family using it?"
parent: epic-family-record
covers: [E01-REQ-33, E01-REQ-34, E01-REQ-35, E01-REQ-36, E01-REQ-37, E01-REQ-38, E01-REQ-39]
okrs: [OKR-1, OKR-4, OKR-5]
invariants: [INV-4]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html, _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md]
after: [4]
refined: true
hitl: false
risk: medium
tracker_id: "6"
remote: "https://github.com/danswater/mygeneology_1/issues/6"
tracker_status: backlog
---

# Is the family using it?

## Description

Tita Marie opens Menu › Activity and reads three numbers against their goals: people in the family record, relatives who came back this month, and the phone load time that 3 in 4 opens meet. After this story every OKR in the epic has a number to read. Going live with these numbers is story 1.7.

**Events.** When a relative opens a profile, the Go API records an open event. When a profile header appears, the web service reports how long it took and whether the device is a phone. Both go into one events table, with ids only (AD-9).

**The Activity page.** The page is for the admin only. It counts from the record at read time (AD-22): shown people, relatives with access, relatives with an open this month, and the 75th-percentile phone load time this month. A month runs on Philippine time.

**Access card.** The admin's Invite and access card now says when a relative last opened MyGeneology (the S3 decision held it for this story).

## Requirements

**Open events**

- **E01-REQ-35 (OKR-4) — Open events:** WHEN a relative opens a profile or the tree, MyGeneology shall record an open event with the relative's id and time.
- **Arch — Profile opened:** WHEN the Go API returns a profile to a relative, the Go API shall record a `profile_opened` event with the relative's id and the person's id.
- **Arch — No event on refusal:** IF the Go API answers a profile request with `not_found`, THEN the Go API shall record no open event.
- **Arch — Admin opens not counted:** WHEN the admin opens a profile, the Go API shall record no open event.

**Load-time events**

- **E01-REQ-37 (OKR-5) — Load time events:** WHEN a profile or the tree appears on a phone, MyGeneology shall record the load time.
- **AD-20 — What is measured:** The web service shall measure from navigation start, or from the tap for a move inside the app, until the profile header shows with data.
- **AD-20 — Phone or other:** The web service shall send `device: phone` WHEN the browser reports a mobile device, and `device: other` otherwise.
- **Arch — Appeared event:** WHEN the web service reports a load time to `POST /events/appeared`, the Go API shall record a `profile_appeared` event with the viewer's id, the person's id, the duration in milliseconds and the device.
- **Contract — Bad report:** IF a load-time report misses a required field, or has a negative duration or an unknown device, THEN the Go API shall answer `invalid_field` and record nothing.
- **Contract — Signed in only:** IF a caller with no access sends a load-time report, THEN the Go API shall answer `not_found` and record nothing.
- **Design — Silent report:** IF a load-time report fails, THEN MyGeneology shall show the profile unchanged, with no message.

**Ids only**

- **E01-REQ-39 — Events carry ids only:** MyGeneology shall record events with ids, never names, dates, addresses or answers.

**The Activity page**

- **E01-REQ-33 — Analytics for the admin only:** IF a viewer is not the admin, THEN MyGeneology shall show that viewer no analytics page.
- **AD-16 — Admin only:** IF a relative calls `GET /activity`, THEN the Go API shall answer `not_found`.
- **Design — Not available:** WHEN a relative opens the Activity address, MyGeneology shall show the Not available page.
- **Design — Menu item:** MyGeneology shall offer the admin Activity in the Menu.
- **Decision — Philippine month:** The Go API shall count "this month" from the first day of the calendar month in Philippine time (Asia/Manila).
- **Design — Heading:** MyGeneology shall title the page "Activity · [month] [year]" for the current month in Philippine time.
- **E01-REQ-34 (OKR-1) — Approved people:** MyGeneology shall show on the analytics page the count of people in the record, including admin entries and excluding hidden people.
- **E01-REQ-36 (OKR-4) — Relatives coming back:** MyGeneology shall show on the analytics page relatives with an open event this month, divided by relatives with access, both excluding the admin.
- **AD-22 — Relatives with access:** The Go API shall count as relatives with access every relative with status invited or active whose person is shown, leaving out the admin.
- **Decision — Came back counts every opener:** The Go API shall count as came back every relative with an open event this month, including relatives whose access was removed or whose person was hidden since.
- **Design — People label:** MyGeneology shall label the people measure "People in the family record".
- **Design — Came-back label:** MyGeneology shall label the came-back measure "Relatives who came back this month".
- **Design — Came-back row:** MyGeneology shall show the came-back measure as "[came back] of [with access] relatives with access" with the share as a whole percent.
- **Design — Load-time label:** MyGeneology shall label the load-time measure "Phone load time, 3 in 4 opens".
- **E01-REQ-38 (OKR-5) — Load time measure:** MyGeneology shall show on the analytics page the phone load time that 75% of opens meet, for this month.
- **AD-20 — Phones only:** The Go API shall work out the 75% load time from `phone` load-time events alone.
- **Decision — Relatives' loads only:** The Go API shall leave the admin's load-time events out of the 75% load time.
- **Contract — No load time:** IF no phone load-time event exists this month, THEN the Go API shall leave `phoneAppearP75Ms` out of the Activity response.
- **Decision — No phone opens yet:** IF no phone load-time event exists this month, THEN MyGeneology shall show a dash and "No phone opens yet this month" in place of the load time.
- **Design — Large number:** MyGeneology shall show each measure's value as a large number.
- **Design — Progress bar:** MyGeneology shall show a progress bar under each measure's value.
- **Decision — People bar:** MyGeneology shall fill the people bar to the count divided by 40, at most full.
- **Decision — Came-back bar:** MyGeneology shall fill the came-back bar to the share divided by 20%, at most full.
- **Decision — Load-time bar:** MyGeneology shall fill the load-time bar to 4 s divided by the load time, full at or under 4 s.
- **Design — People goal:** MyGeneology shall show "Goal: 40 · good: 80" as the people measure's goal line.
- **Design — Came-back goal:** MyGeneology shall show "goal 20%" as the came-back measure's goal line.
- **Design — Load-time goal:** MyGeneology shall show "Must stay under 4 s · good: 2.5 s" as the load-time measure's goal line.
- **Design — Footnote:** MyGeneology shall show "Only you see this page. Counts leave out you and hidden people." under the measures.
- **Contract — Any activity:** The Go API shall report in the Activity response whether any relative has ever caused an event.
- **Design — No activity yet:** IF no relative has ever caused an event, THEN MyGeneology shall show "No activity yet. Numbers appear once relatives start opening profiles."

**Access card**

- **Decision — Last opened:** WHILE a relative has an open event, MyGeneology shall show on the admin's access card "Last opened MyGeneology [time ago]."

## Invariants & Boundaries

- Binding invariants: `INV-4 — load floor`, measured here as OKR-5; the floor itself is checked on the live site in 1.7.
- OKRs: this story gives OKR-1, OKR-4 and OKR-5 their numbers; the three-month reading is the owner's.
- Must not change: every profile's content and privacy shaping; the error shape; the access card's states from S3 and S4; search, hide and restore from S4.
- The Family tree epic adds `tree_opened` and `tree_appeared` through the same `analytics` call; this story records profile events only.
- Out of this story: deploying, the nightly backup, the restore test and the cold-start measurement (1.7); tree events (Family tree epic); fill-in link and submission events (Contribute by link epic).

## Verification

Test family, as in S3 and S4: the admin (Tita Marie, own person record), Peter (signed in), Grace (invited, not signed in), Mia (signed in), Lito (removed this month after opening a profile), and 12 shown people, Tita Marie's own record among them, plus one hidden person. Tests fix the clock and time zone.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-35, Profile opened | Peter opens Lola's profile, then his own | Two `profile_opened` rows with Peter's relative id, each person id and the time | API test reading the events table |
| No event on refusal | Peter opens a hidden person's profile | 404 `not_found`; no new event | Negative API test |
| Admin opens not counted | Tita Marie opens Lola | No new event | API test |
| E01-REQ-37, AD-20, Appeared event | Peter opens Lola on a phone-sized browser with a mobile user agent | One `profile_appeared` with Peter's id, Lola's id, a duration above 0 and `device` `phone` | End-to-end test reading the events table |
| Phone or other | Peter opens Lola on a desktop browser | `device` `other` | End-to-end test |
| Bad report | `POST /events/appeared` with `durationMs` −5; with `device` `tablet`; with no `personId` | 422 `invalid_field`; no row | Negative API test |
| Signed in only | `POST /events/appeared` with no token | 404 `not_found`; no row | Negative API test |
| Silent report | The report call fails | Lola's profile shows unchanged, with no message | Page test |
| E01-REQ-39 | All events from this table | Only ids, event names, durations, devices and times; no name, date of birth, address, email or answer in any column | API test on the table's columns and rows |
| E01-REQ-33, Admin only, Not available | Peter calls `GET /activity` and opens the Activity address | 404 `not_found`; Not available page; no Activity in Peter's Menu | Negative API test; page test |
| E01-REQ-34 | 12 shown people, 1 hidden | People reads 12 | API test |
| AD-22, E01-REQ-36 | Peter, Grace, Mia have access; Peter and Lito opened this month; the admin opened her own record | Relatives with access 3; came back 2 (Peter, Lito); the admin counted in neither | API test |
| Came-back row | Same data | "2 of 3 relatives with access" and "67%" | Page test |
| Came back counts every opener | Mia opens a profile, then the admin hides Mia | Came back still counts Mia; relatives with access drops by one | API test |
| People bar, Came-back bar, Load-time bar | 10 people; share 30%; load time 5 s | People bar a quarter full; came-back bar full; load-time bar 80% full | Page test |
| Philippine month | Peter opens a profile at 23:30 on 30 November, Philippine time (15:30 UTC), and Mia at 00:30 on 1 December, Philippine time (16:30 UTC on 30 November); clock set to December | Came back counts Mia, not Peter | API test with a fixed clock |
| E01-REQ-38, Phones only, Relatives' loads only | December relative phone durations 1000, 2000, 3000, 4000 ms; one `other` at 9000 ms; one admin phone load at 8000 ms | 75% load time 3.0 s (nearest-rank 75th percentile); the `other` and admin events ignored | Unit test on the measure |
| Contract — No load time, No phone opens yet | No phone event this month, people and relatives present | `phoneAppearP75Ms` absent from the response; load-time row shows a dash and "No phone opens yet this month"; the other rows show | Page test |
| Heading, labels, Large number, Progress bar, goals, Footnote | Admin opens Menu › Activity in December 2026 | "Activity · December 2026"; three labelled rows with number, goal line and progress bar; the footnote | Page test against the mockup |
| Any activity, No activity yet | A new record whose only events are the admin's own load times | "No activity yet. Numbers appear once relatives start opening profiles." | Page test |
| Last opened | Peter opened a profile 3 days ago | Peter's access card reads "Last opened MyGeneology 3 days ago." | Page test |

Verify: On the local stack, Peter signs in on a phone-sized browser and opens two profiles. Tita Marie opens Menu › Activity and sees the people count, "1 of [n] relatives with access" with its share, and a phone load time with its goal line. Peter's access card reads "Last opened MyGeneology" with today. Peter opens the Activity address and gets the Not available page.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections OKRs, Requirements (Activity analytics), Notes (E01-OQ-4)
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, sections Journeys and flows (E01-UJ-4), Instrumentation
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-9, AD-14
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, Story seam contracts (Events), Data schema and migrations (activity_event), AD-16, AD-20, AD-22
- contract — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, `/events/appeared`, `/activity`, `Activity`, `Access` (`lastOpenedAt`); canonical in `api/openapi.yaml`
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, sections Information Architecture (Activity, Not available), Component Patterns (Stat row), State Patterns (Activity), Key Flows (Flow 4)
- design — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md (typography.number); _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html (Activity, Invite screens)
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md, BP-1 to BP-8 and Recipe: add an endpoint

## Notes

- Risk is medium: wrong numbers mislead the owner's three-month reading, and a name in an event would break AD-9. The user decides.
- `GET /activity` and `POST /events/appeared` answer `not_found` today from the placeholder handlers; this story builds them, with the `analytics` package and the `activity_event` migration.
- The builder updates `api/openapi.yaml` and regenerates (AD-13): `phoneAppearP75Ms` becomes optional; `Activity` gains the any-activity flag; `/events/appeared` adds its 404 and 422 responses.
- Because removed and hidden relatives still count as came back, the share can pass 100% in a month with removals; the row shows the real share.
- The mockup's goal line reads "Goal for March"; with no fill-in link sent yet the reading month is unknown, so the line reads "Goal: 40 · good: 80".
- Decision: 2026-12-24 — (owner) Going live (deploy, nightly backup, restore test, cold-start measure) moves out of this story into 1.7, "The family record goes live", which waits on it. This story runs on the local stack and needs no person step.
- Decision: 2026-12-24 — (owner) "This month" runs on Philippine time (Asia/Manila).
- Decision: 2026-12-24 — (owner) With no phone load time this month, the load-time row shows a dash and "No phone opens yet this month".
- Decision: 2026-12-24 — (owner) Came back counts every relative with an open event this month, even one whose access was removed since; relatives with access stays as AD-22 defines it.
- Decision: 2026-12-24 — (owner) The 75% load time counts relatives' phone opens only, leaving out the admin's. AD-20 counts every phone open; Winston adds this on his next update.
- Decision: 2026-12-24 — (owner) A relative hidden after opening this month still counts as came back, as a removed relative does.
- Decision: 2026-12-24 — (owner) Each progress bar fills toward the Passable band and stops at full: people ÷ 40, share ÷ 20%, and 4 s ÷ load time. The mockup's people bar fills toward good; this story follows the owner.
- Decision: 2026-12-24 — (owner, from S3) The access card's "last opened" comes with the open events in this story.
- Decision: 2026-12-24 — (owner, confirmed) The 75% load time is the nearest-rank 75th percentile of this month's phone durations.
- Decision: 2026-12-24 — (owner, confirmed) The empty state shows only when no relative has ever caused an event; otherwise the rows show, with zeros where needed.
- Decision: 2026-12-24 — (owner, confirmed) Goal lines read "Goal: 40 · good: 80", "goal 20%" and "Must stay under 4 s · good: 2.5 s", from the epic's OKR bands.
