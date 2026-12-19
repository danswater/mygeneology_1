---
title: "Family record"
template: prd-epic
label: "Epic PRD"
version: 1.3.0
status: final
created: "2026-12-18"
updated: "2026-12-20"
sources:
  - ../epic-family-record.md
  - ../../../initiative-mygeneology-v1.md
  - ../../../prd-mygeneology/prd-mygeneology.md
  - ../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - ../../../brainstorm-mygeneology-web-app/ideas.md
---

# Family record

## Table of Contents

- [Context](#context): objective, targets, what is in and out
- [Journeys and flows](#journeys-and-flows): E01-UJ-1 to E01-UJ-4
- [Requirements](#requirements): E01-REQ-01 to E01-REQ-45
- [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes): privacy, dates, hide and restore
- [Instrumentation](#instrumentation): how tree growth, relatives coming back and load time are read
- [Seams](#seams): what the other epics and services exchange with this one
- [Changes to the parent](#changes-to-the-parent): seven changes applied
- [Chunky story slice map](#chunky-story-slice-map): S1 to S5 and coverage
- [Open questions](#open-questions): E01-OQ-1, E01-OQ-2

## Context

Parent: [MyGeneology v1 PRD](../../../prd-mygeneology/prd-mygeneology.md#e01-family-record), epic E01.

**Objective:** The admin records people and their relationships and invites relatives, who open privacy-shaped profiles.

**Owns:** person profiles (CAP-1), invite-only access and living-person privacy (CAP-2), activity analytics (CAP-3), family relationships (CAP-8, shared with E02).

**Moves** ([OKRs](../../../prd-mygeneology/prd-mygeneology.md#okrs)):

| OKR | Target for this epic | Role of this epic |
| --- | --- | --- |
| Tree growth (OKR-1) | Passable | Admin manual entry and the count of approved people; the fill-in link (E03) carries the number |
| Relatives coming back (OKR-4) | Passable | Invitations, sign-in and profiles to come back to |
| Load time (OKR-5) | Passable | Profile load time, recorded by activity analytics |

**Binding [invariants](../../../prd-mygeneology/prd-mygeneology.md#invariants):** living-person privacy (INV-1), invite-only access (INV-2), load floor (INV-4), address privacy (INV-7).

**Out for this epic:** the tree view and walking up the line (E02); the fill-in link, gap questions and review queue (E03); multiple admins; a source on every fact.

**In, beyond the parent's entry:** the admin edits and deletes people; the admin removes a relative's access; a living relative sees their own full details.

## Journeys and flows

- **E01-UJ-1 — Tita Marie starts the family record:** Tita Marie signs in with the admin email set at deployment and becomes the admin. She adds herself as a person. She adds Lola with birth year "about 1941" and Richard with a full birth date. She links Richard to Lola's first cousin as a biological child, and Richard to his former and current wife. Each profile lists its parents, spouses, siblings and children, labelled by sex ("Former wife", or "Parent" when sex is unknown), and each name opens that person's profile. (E01-REQ-01, E01-REQ-02, E01-REQ-09 to E01-REQ-21, E01-REQ-43 to E01-REQ-45)
- **E01-UJ-2 — Peter sees who his family is:** Tita Marie opens Peter's profile and types his email. Peter gets an email, taps "Sign in" and lands on his own profile, with his full birth date and address. He searches "Lola" and opens her profile; she is living, so he sees "born 1941" and "Tagbilaran, Philippines", never the full date or street. He searches "Lolo Ando" and opens his great-grandfather, who has died: full birth and death dates, but the address still shows only the city. (E01-REQ-03 to E01-REQ-07, E01-REQ-26 to E01-REQ-31, E01-REQ-40 to E01-REQ-42)
- **E01-UJ-3 — Tita Marie fixes a mistake:** Tita Marie finds Richard entered twice. She edits the correct Richard's nickname and deletes the duplicate. The duplicate disappears from every profile. A week later she restores it from a list of hidden people, and it shows again with its relationships. She removes the access of a relative who left the family chat, and his next visit shows nothing. (E01-REQ-08, E01-REQ-13, E01-REQ-15, E01-REQ-22 to E01-REQ-25)
- **E01-UJ-4 — Tita Marie sees whether the family uses the app:** Tita Marie opens the activity analytics page. She sees people approved into the tree, relatives with access and how many opened a profile this month, and profile load times on phones for 75% of opens. (E01-REQ-33 to E01-REQ-39)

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

## Rules, edge cases and failure modes

| Case | What MyGeneology does |
| --- | --- |
| No admin exists yet | Only the admin email address set at deployment can sign in; its first sign-in makes that person the admin |
| Admin invites a relative | The invitation names a person already in the record; that person becomes the relative |
| A living relative opens their own profile | Shows their full birth date and full address |
| Admin removes a relative's access | The relative can no longer open any profile |
| Admin deletes a person | The person is hidden, not erased: gone from every view and from relatives, and the person's access as a relative ends |
| Admin restores a hidden person | The person and their relationships show again; a former relative needs a new invitation |
| Admin adds a person whose name and birth year match a person already in the record | Warns the admin and names the match; the admin may still add the person |
| Living status | Living, deceased or unknown; a death date sets deceased |
| Status unknown, born more than 110 years ago | Treated as deceased |
| Status unknown, born 110 years ago or less, or no birth year | Treated as living |
| Death date before birth date | Refused |
| Parent link that makes a person their own ancestor | Refused |
| Parent younger than 12 at the child's birth | Warns the admin; the admin may still save |
| Photo not JPEG, PNG or HEIC, or over 20 MB | Refused, with the reason |
| Invitation to an email address another relative already holds | Refused, naming that relative |
| Invitation email fails to send | The admin sees the failure and can resend |
| Removed relative still signed in | The next request shows nothing |
| Database paused or offline | Every viewer sees an offline page, with no error details |
| Empty profile field | Left out, with its label |
| Sex unknown | Relationship named without a sex: parent, child, sibling, spouse |

```mermaid
stateDiagram-v2
    [*] --> Shown: admin adds
    Shown --> Hidden: admin deletes
    Hidden --> Shown: admin restores
    state Shown {
        [*] --> Person
        Person --> Relative: admin invites
        Relative --> Person: admin removes access
    }
```

Deleting a relative ends that relative's access; restoring the person does not give it back.

## Instrumentation

All events go to one table through activity analytics (AD-9). The admin reads every measure on the activity analytics page, monthly, and at the three-month reading after the first fill-in link goes out.

| OKR | Event or count | Measure on the page | Requirement |
| --- | --- | --- | --- |
| Tree growth (OKR-1) | People in the record, admin entries included, not hidden | Count | E01-REQ-34 |
| Relatives coming back (OKR-4) | Profile or tree open, by relative | Relatives with an open this month, divided by relatives with access, both excluding the admin | E01-REQ-35, E01-REQ-36 |
| Load time (OKR-5) | Phone load time of a profile or the tree | Time that 75% of opens meet, this month | E01-REQ-37, E01-REQ-38 |

## Seams

| Other side | This epic needs | This epic offers | Owner | When it is unavailable |
| --- | --- | --- | --- | --- |
| Family tree (E02) | Tree open and load time events | People and relationships shaped for the viewer; the profile's link to that person's tree | E01 for the shaping, E02 for the tree | Profiles work without the tree |
| Contribute by link (E03) | Submission and link events | People, living status, and the approval write into the record (AD-6) | E01 for the record, E03 for the queue | Admin manual entry still adds people |
| Family archive export (E04) | Nothing | Every person and relationship, in full, for the admin | E01 | No effect here |
| Supabase sign-in and the Gmail sender | Emailed sign-in links | Nothing | Owner | No new sign-ins; signed-in relatives continue; a failed invitation shows to the admin (E01-REQ-06) |
| Supabase database and photo storage | Storage of the record | Nothing | Owner | Offline page (E01-REQ-32) |

## Changes to the parent

Applied to the [parent PRD](../../../prd-mygeneology/prd-mygeneology.md) on 2026-12-18, confirmed by the owner:

| # | Where in the parent PRD | Change |
| --- | --- | --- |
| 1 | Living-person privacy (INV-1) | "...shall show relatives **other than that person** only the birth year..." |
| 2 | Address privacy (INV-7) | "...only the city or country of **another** person's address, living or deceased." |
| 3 | E01 entry, saved for this epic; Assumptions | Unknown living status counts as living, **unless the birth year is more than 110 years ago** |
| 4 | Tree growth (OKR-1), How measured | Count of people in the record, **admin entries included** |
| 5 | Relatives coming back (OKR-4), How measured | Relatives with access, **excluding the admin** |
| 6 | Scope, In now | Add: search people by name |
| 7 | Scope, In now, Person profile (applied 2026-12-20) | Add: sex |

- Flagged architecture decision: the viewer decides the shape of a person (AD-3) says unknown status counts as living; it needs the 110-year rule and the own-record exception.
- Impacted sibling epic: contribute by link (E03), whose gap question privacy (INV-8) reads living status and so inherits the 110-year rule.
- Impacted sibling epic: family archive export (E04), which maps sex into the GEDCOM file (owner decision 2026-12-19, KIN-1).
- The initiative ticket and the epic ticket repeat INV-1, INV-7 and OKR-4; Sofia syncs them after the parent changes.

## Chunky story slice map

| Story | Outcome | Journey beats |
| --- | --- | --- |
| **S1 — Tita Marie starts the record** | The admin signs in first and adds, edits and checks people, with partial dates and photos | E01-UJ-1 |
| **S2 — Family links on the profile** | The admin links parents and spouses; every profile lists close family, each name opening a profile | E01-UJ-1 |
| **S3 — Peter is invited and sees his family safely** | An invited relative signs in, lands on his own profile and sees others shaped by privacy | E01-UJ-2 |
| **S4 — Find anyone, fix anything** | Viewers search by name; the admin hides, restores and removes access | E01-UJ-2, E01-UJ-3 |
| **S5 — Is the family using it?** | The admin reads tree growth, relatives coming back and load time | E01-UJ-4 |

**100% REQ Coverage Matrix**

| Item | Story |
| --- | --- |
| E01-REQ-01, E01-REQ-02 | S1 |
| E01-REQ-03 to E01-REQ-07 | S3 |
| E01-REQ-08 | S4 |
| E01-REQ-09 to E01-REQ-15, E01-REQ-43 | S1 |
| E01-REQ-16 to E01-REQ-21, E01-REQ-44, E01-REQ-45 | S2 |
| E01-REQ-22 to E01-REQ-25 | S4 |
| E01-REQ-26 to E01-REQ-31 | S3 |
| E01-REQ-32 | S1 |
| E01-REQ-33, E01-REQ-34 (OKR-1) | S5 |
| E01-REQ-35, E01-REQ-36 (OKR-4) | S5 |
| E01-REQ-37, E01-REQ-38 (OKR-5) | S5 |
| E01-REQ-39 | S5 |
| E01-REQ-40 to E01-REQ-42 | S4 |
| Living-person privacy (INV-1), invite-only access (INV-2), address privacy (INV-7) | S3 |
| Load floor (INV-4) | S3, measured in S5 |

Uncovered: none.

## Open questions

| ID | Question | Owner | Needed | Blocks |
| --- | --- | --- | --- | --- |
| **E01-OQ-1 — Update AD-3** | Add the 110-year rule and the own-record exception to the architecture decision "the viewer decides the shape of a person" | Winston (architect) | Before S3 is refined | E01-REQ-26, E01-REQ-27, E01-REQ-28 |
| **E01-OQ-2 — Sync the tickets** | Bring INV-1, INV-7, OKR-1 and OKR-4 in the initiative and epic tickets in line with the parent PRD | Sofia (product owner) | Before this epic is refined | None |
