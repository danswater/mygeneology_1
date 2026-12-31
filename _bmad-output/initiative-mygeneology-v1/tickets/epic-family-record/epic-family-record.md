---
type: epic
title: "Family record"
tracker_id: "1"
remote: "https://github.com/danswater/mygeneology_1/issues/1"
parent: initiative-mygeneology-v1
covers: [CAP-1, CAP-2, CAP-3, CAP-8]
okrs: [OKR-1, OKR-4, OKR-5]
invariants: [INV-1, INV-2, INV-4, INV-7]
sources:
  - _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md
companions:
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md
  - _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md
after: []
refined: true
risk: high
---

# Family record

## Description

The admin adds relatives and their relationships, and invites family members, who open the profiles. It comes first because every other epic needs people, relationships, access and privacy rules. Journeys, edge cases, instrumentation and seams live in the [epic PRD](prd-epic-family-record/prd-epic-family-record.md); screens and flows in the [epic UX design](ux-epic-family-record/EXPERIENCE.md) and [DESIGN.md](ux-epic-family-record/DESIGN.md); API, tables and AD-15 to AD-22 in the [epic tech design](arch-epic-family-record/arch-epic-family-record.md) and its [contract.yaml](arch-epic-family-record/contract.yaml).

## Outcome

Invited relatives open family members' profiles and see who each person is, with living people's private details hidden.

## OKRs

Read three months after the first fill-in link goes out.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Tree growth: people approved into the tree | 0 | 40 | 80 | 150 | Count of approved people, admin entries included | S1 (entry), S5 (count) |
| OKR-4 | Relatives coming back: relatives with access who open the tree or a profile in month three | None | 20% | 40% | 60% | Active relatives divided by relatives with access, both excluding the admin | S3 (access), S5 (measure) |
| OKR-5 | Load time: time for a profile or the tree to appear on a phone, for 75% of opens | None | 4 s | 2.5 s | 1.5 s | Load times recorded by the activity analytics | S3 (floor), S5 (measure) |

## Invariants

- **INV-1 — Living-person privacy:** IF a person is living, THEN MyGeneology shall show relatives other than that person only the birth year in place of the full birth date.
- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.
- **INV-4 — Load floor:** Every profile and tree view shall meet the Passable band of load time (OKR-5).
- **INV-7 — Address privacy:** MyGeneology shall show relatives only the city or country of another person's address, living or deceased.

## Requirements

**Admin and access**

- **E01-REQ-01 — Admin email only:** WHILE no admin exists, MyGeneology shall accept sign-in only from the admin email address set at deployment.
- **E01-REQ-02 — First sign-in makes the admin:** WHEN the admin email address signs in for the first time, MyGeneology shall make that person the admin.
- **E01-REQ-03 — Uninvited email:** IF an email address has no current invitation, THEN MyGeneology shall send no sign-in email and show the same reply as for an invited address.
- **E01-REQ-04 — Invite from a profile:** WHEN the admin enters an email address on a person's profile, MyGeneology shall send that person an invitation email with a sign-in link.
- **E01-REQ-05 — Email already held:** IF another relative already holds the email address, THEN MyGeneology shall refuse the invitation and name that relative.
- **E01-REQ-06 — Email not sent:** IF the invitation email fails to send, THEN MyGeneology shall show the admin the failure with a resend option.
- **E01-REQ-07 — Land on own profile:** WHEN a relative signs in, MyGeneology shall open that relative's own profile.
- **E01-REQ-08 — Remove access:** WHEN the admin removes a relative's access, MyGeneology shall refuse that relative's next request for any profile.

**People**

- **E01-REQ-09 — Profile fields:** MyGeneology shall let the admin record first name, middle name, last name, nickname, sex, birth date, death date, photo, address and living status.
- **E01-REQ-10 — Partial dates:** MyGeneology shall accept a birth or death date as a year, a year and month, or a full date, each optionally marked "about".
- **E01-REQ-11 — Death date sets deceased:** WHEN the admin enters a death date, MyGeneology shall set the person's living status to deceased.
- **E01-REQ-12 — Death before birth:** IF a death date is before the birth date, THEN MyGeneology shall refuse the save and name the conflict.
- **E01-REQ-13 — Possible duplicate:** IF a new person's name and birth year match an existing person, THEN MyGeneology shall warn the admin and name the match.
- **E01-REQ-14 — Photo limits:** IF a photo is not JPEG, PNG or HEIC, or is over 20 MB, THEN MyGeneology shall refuse the photo and state the reason.
- **E01-REQ-15 — Edit a person:** MyGeneology shall let the admin change every field of a person.
- **E01-REQ-43 — Sex values:** MyGeneology shall record sex as male, female or unknown, with unknown when the admin enters none.

**Relationships**

- **E01-REQ-16 — Parent link:** MyGeneology shall let the admin link two people as parent and child, marked biological, adoptive or step.
- **E01-REQ-17 — Spouse link:** MyGeneology shall let the admin link two people as spouses, marked current or former.
- **E01-REQ-18 — No own ancestor:** IF a parent link makes a person their own ancestor, THEN MyGeneology shall refuse the link.
- **E01-REQ-19 — Young parent:** IF a parent is younger than 12 at the child's birth, THEN MyGeneology shall warn the admin and allow the save.
- **E01-REQ-20 — Close family on the profile:** MyGeneology shall list on each profile the parents, spouses, siblings and children, each with its relationship type.
- **E01-REQ-21 — Open from a name:** WHEN a viewer selects a name on a profile, MyGeneology shall open that person's profile.
- **E01-REQ-44 — Relationship by sex:** MyGeneology shall name each close-family relationship on a profile by that relative's sex, such as mother or son.
- **E01-REQ-45 — Unknown sex:** IF a relative's sex is unknown, THEN MyGeneology shall name the relationship without a sex, such as parent or child.

**Hide and restore**

- **E01-REQ-22 — Delete hides:** WHEN the admin deletes a person, MyGeneology shall hide that person and their relationships from every view except the admin's hidden list.
- **E01-REQ-23 — Delete ends access:** WHEN the admin deletes a person who is a relative, MyGeneology shall end that relative's access.
- **E01-REQ-24 — Restore:** WHEN the admin restores a hidden person, MyGeneology shall show that person and their relationships again.
- **E01-REQ-25 — Restore needs a new invitation:** IF a restored person was a relative, THEN MyGeneology shall refuse that person's sign-in until the admin invites them again.

**Privacy**

- **E01-REQ-26 — Unknown and recent:** WHILE a living status is unknown and the birth year is missing or 110 years ago or less, MyGeneology shall treat that person as living.
- **E01-REQ-27 — Unknown and old:** WHILE a person's living status is unknown and the birth year is more than 110 years ago, MyGeneology shall treat that person as deceased.
- **E01-REQ-28 — Own record in full:** WHEN a relative opens their own profile, MyGeneology shall show that relative's full birth date and full address.
- **E01-REQ-29 — Deceased dates in full:** IF a person is deceased, THEN MyGeneology shall show relatives that person's full birth date and full death date.
- **E01-REQ-30 — Admin sees all:** MyGeneology shall show the admin every detail of every person.
- **E01-REQ-31 — No empty labels:** IF a profile field is empty, THEN MyGeneology shall leave out that field and its label.
- **E01-REQ-32 — Offline page:** IF the database is unavailable, THEN MyGeneology shall show every viewer an offline page without error details.

**Activity analytics**

- **E01-REQ-33 — Analytics for the admin only:** IF a viewer is not the admin, THEN MyGeneology shall show that viewer no analytics page.
- **E01-REQ-34 (OKR-1) — Approved people:** MyGeneology shall show on the analytics page the count of people in the record, including admin entries and excluding hidden people.
- **E01-REQ-35 (OKR-4) — Open events:** WHEN a relative opens a profile or the tree, MyGeneology shall record an open event with the relative's id and time.
- **E01-REQ-36 (OKR-4) — Relatives coming back:** MyGeneology shall show on the analytics page relatives with an open event this month, divided by relatives with access, both excluding the admin.
- **E01-REQ-37 (OKR-5) — Load time events:** WHEN a profile or the tree appears on a phone, MyGeneology shall record the load time.
- **E01-REQ-38 (OKR-5) — Load time measure:** MyGeneology shall show on the analytics page the phone load time that 75% of opens meet, for this month.
- **E01-REQ-39 — Events carry ids only:** MyGeneology shall record events with ids, never names, dates, addresses or answers.

**Search**

- **E01-REQ-40 — Search by name:** WHEN a viewer searches a name, MyGeneology shall list shown people whose first, middle or last name or nickname matches.
- **E01-REQ-41 — Search results:** MyGeneology shall show each search result with the person's name and birth year, linked to that person's profile.
- **E01-REQ-42 — No match:** IF a search matches no shown person, THEN MyGeneology shall say that nobody matches the name.

## Story Coverage Matrix

Verbatim from the epic PRD's chunky story slice map and its 100% REQ coverage matrix (v1.3.0).

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Tita Marie starts the record: the admin signs in first and adds, edits and checks people, with partial dates and photos | E01-REQ-01, E01-REQ-02, E01-REQ-09 to E01-REQ-15, E01-REQ-32, E01-REQ-43 | All, by inheritance | OKR-1 |
| **S2** | Family links on the profile: the admin links parents and spouses; every profile lists close family, each name opening a profile | E01-REQ-16 to E01-REQ-21, E01-REQ-44, E01-REQ-45 | All, by inheritance | OKR-1 |
| **S3** | Peter is invited and sees his family safely: an invited relative signs in, lands on his own profile and sees others shaped by privacy | E01-REQ-03 to E01-REQ-07, E01-REQ-26 to E01-REQ-31 | INV-1, INV-2, INV-4, INV-7 | OKR-4, OKR-5 |
| **S4** | Find anyone, fix anything: viewers search by name; the admin hides, restores and removes access | E01-REQ-08, E01-REQ-22 to E01-REQ-25, E01-REQ-40 to E01-REQ-42 | All, by inheritance | None |
| **S5** | Is the family using it?: the admin reads tree growth, relatives coming back and load time | E01-REQ-33 to E01-REQ-39 | INV-4 (measured) | OKR-1, OKR-4, OKR-5 |

## Done when

- An invited relative opens a living person's profile and sees only the limited details: birth year, and city or country (INV-1, INV-7).
- A relative opens their own profile and sees their full birth date and full address (E01-REQ-28).
- A visitor without invited access sees no person's record (INV-2).
- The admin adds a person with a remarriage and a step, adoptive or biological parent, and the profile shows each relationship as recorded, labelled by sex ("Stepmother", "Former wife"), or neutral ("Parent") when sex is unknown (E01-REQ-44, E01-REQ-45).
- The activity analytics page shows approved people, active relatives and load times (OKR-1, OKR-4, OKR-5).
- Profiles appear on a phone within 4 s for 75% of opens (INV-4, OKR-5).

## Boundaries

- Non-goal: the tree view and walking up the line; owner: epic-family-tree.
- Non-goal: the fill-in link, gap questions and review queue; owner: epic-contribute-by-link.
- Non-goal: multiple admins, and a source on every fact.
- Touch point: activity analytics — epic-family-tree and epic-contribute-by-link send it their events; owner: this epic.

## References

- parent — _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md, section Capabilities
- prd — _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md, section Epic map, E01
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, sections Requirements, Rules edge cases and failure modes, Instrumentation, Seams, Chunky story slice map
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-1 to AD-14, Contract index, Explicitly deferred decisions
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, sections Story seam contracts, Data schema and migrations, Component and state flows, AD-15 to AD-22, Stack
- contract — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, OpenAPI 3.1 seed that S1 copies to api/openapi.yaml
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, sections Information Architecture, Component Patterns, State Patterns, Key Flows
- design — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, tokens and components; mockup ux-epic-family-record/mockups/key-screens-v3.html

## Notes

- Decision: 2026-12-17 — Profile fields are first name, middle name, last name, nickname, date of birth, date of death if deceased, photo (optional) and address.
- Decision: 2026-12-17 — The activity analytics page belongs to this epic.
- Decision: 2026-12-17 — A person whose living status is unknown is treated as living.
- Decision: 2026-12-18 — (supersedes the line above) Unknown living status counts as living unless the birth year is more than 110 years ago; a relative sees their own record in full. Owner confirmed in the epic PRD.
- Decision: 2026-12-18 — The story split is the epic PRD's chunky story slice map verbatim (S1 to S5), built in one line: each story waits on the one before.
- Decision: 2026-12-18 — Going live (Cloud Run deployment, nightly backup and its key per AD-11, cold-start load measurement per AD-14) folds into S5; S1 also binds INV-2.
- Decision: 2026-12-18 — Owner chose Sally (epic UX design) and Winston (epic tech design: AD-3 update, tables, photo sizes, backup key) in fresh chats before stories are detailed; then S1, S2, S4, S5 are detailed, and S3 once AD-3 is updated.
- Decision: 2026-12-19 — (KIN-1) The owner added a sex field (male, female, unknown) so relationship labels read Mother or Son, neutral when unknown; E01-REQ-09 and E01-REQ-43 to E01-REQ-45 in the epic PRD v1.3.0 settle E01-OQ-3.
- Decision: 2026-12-20 — E01-OQ-1 settled: the architecture spine's AD-3 (v1.1.0) carries the 110-year rule and the own-record exception; S3 is no longer blocked on it.
- Decision: 2026-12-20 — S5 adds a backup restore test with the real age key (AD-11, AD-21), since S5 ships the live site and its backup.
- Decision: 2026-12-20 — E01-OQ-4 settled: invited relatives who have not yet signed in count as relatives with access for OKR-4 (owner; confirms the AD-22 assumption).
- Decision: 2026-12-20 — E01-OQ-5 settled: the admin can invite only from a living person's profile, as the UX design shows (owner). The epic PRD's E01-REQ-04 does not say so yet; John adds it on his next PRD update.
- Decision: 2026-12-20 — (owner) A missing or invalid field returns `invalid_field`, HTTP 422, with `details.field`; S1 adds it to the API description and every later story reuses it.
- Decision: 2026-12-24 — (owner, S4) Two exceptions to AD-19: hiding a parent keeps the children listed as each other's siblings, and the possible-duplicate warning names hidden matches, flagged hidden. A hidden profile answers `not_found` to the admin too, and the admin may hide her own record. Winston adds both exceptions to AD-19 on his next update; S5 and the Family tree epic follow them.
- Decision: 2026-12-24 — (owner) Supersedes the 2026-12-18 line folding going live into S5 and the 2026-12-20 restore-test line: S5 builds the Activity page and its events on the local stack; a new story 1.7, "The family record goes live", after S5, ships the Cloud Run deploy, nightly backup and alert, the restore test with the real age key, and the cold-start measure. AD-21's "Binds: S5" now means 1.7; Winston updates it next time.
- Decision: 2026-12-24 — (owner, S5) The 75% load time counts relatives' phone opens only, an exception to AD-20 for Winston's next update.
- Decision: 2026-12-31 — (owner) Going live splits in two, per the Railway decision record. A new story 1.8, "The first relatives use the record on Railway", comes after S5 and takes the live Supabase setup, the backup key and the real invitation from 1.7. Story 1.7 waits on 1.8 and on the owner's go signal, and covers the move to Google Cloud with every person kept. INV-4 is first measured on the live site in 1.7.
