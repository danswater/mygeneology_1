---
title: "MyGeneology v1"
template: prd
label: "Initiative PRD"
version: 1.5.0
status: final
created: "2026-12-17"
updated: "2026-12-20"
sources:
  - ../brainstorm-mygeneology-web-app/ideas.md
---

# MyGeneology v1

## Table of Contents

- [Problem and users](#problem-and-users): why it exists and for whom
- [OKRs](#okrs): how success is graded
- [Scope and non-goals](#scope-and-non-goals): in, later, not this time
- [Invariants](#invariants): rules every epic follows
- [Shared nouns and seams](#shared-nouns-and-seams): common terms
- [Journeys](#journeys): end-to-end flows
- [Capabilities Matrix](#capabilities-matrix): capability to epic to OKR
- [Epic map](#epic-map): the four epics and their order
- [Deferred decisions and risks](#deferred-decisions-and-risks): open questions and risks
- [Assumptions](#assumptions): drafted points not individually confirmed

## Problem and users

Built from the [MyGeneology brainstorm](../brainstorm-mygeneology-web-app/ideas.md). New product; no existing code.

The elders who know the family history share it only verbally and in fragments, so it dies with them. Relatives live far apart. Family calls stay chit-chat because nobody knows what to ask.

MyGeneology is a web app that holds one shared family tree. Blank spots in the tree become questions, relatives answer through a link, and an admin approves each answer.

The family may number in the thousands, across six generations and many countries.

| Who | Job |
| --- | --- |
| Curious relative (Peter) | See who he comes from, and look up any other relative |
| Elder (Lola) | Pass on what only she knows |
| Admin (Tita Marie) | Gather and check the record without entering everyone herself |
| Reluctant relative (Tito Ben) | Contribute without a long form |
| Future descendant (Maya) | Trace an unbroken line to the earliest recorded generation |

## OKRs

Success means any relative can open the family tree, know their own history and check other relatives' history.

**Objective:** The family uses MyGeneology to record and look up its history. Read three months after the first fill-in link goes out. The owner expects to send the link to about 30 relatives in the first month.

| ID | Measure | Today | Passable | Good | Excellent | How measured | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-1 — Tree growth** | People approved into the tree | 0 | 40 | 80 | 150 | Count of approved people, admin entries included | E01, E03 |
| **OKR-2 — Form completion** | Opened fill-in links that end in a submitted answer | None | 30% | 50% | 70% | Submissions divided by link opens | E03 |
| **OKR-3 — New knowledge** | Gap questions answered and approved | 0 | 5 | 15 | 30 | Count of approved gap answers | E03 |
| **OKR-4 — Relatives coming back** | Relatives with access who open the tree or a profile in month three | None | 20% | 40% | 60% | Active relatives divided by relatives with access, both excluding the admin | E01, E02 |
| **OKR-5 — Load time** | Time for a profile or the tree to appear on a phone, for 75% of opens | None | 4 s | 2.5 s | 1.5 s | Load times recorded by the activity analytics | E01, E02 |

**Counter-metric:** The share of submitted answers the admin rejects or corrects stays at or below 20%. It keeps tree growth (OKR-1) honest.

## Scope and non-goals

**In now**

- Person profile: first name, middle name, last name, nickname, sex, date of birth, date of death if deceased, photo (optional), address
- Shareable fill-in link: no account, three required fields (name, parents, birth year)
- Relationships: spouse, including remarriage; parent marked biological, adoptive or step
- Review queue, plus manual entry by the admin
- Person-centred tree view, with a walk up the line; any relative's tree opens from their profile
- Privacy basics: invite-only; limited details for living people
- Search people by name
- GEDCOM export, built last; it can follow the first 30 links if the launch must come sooner
- Gap questions on the fill-in link
- Activity analytics, so the owner can see whether the family is using the app

**Later**

- Next in line: a source on every fact; personal invite links tied to a tree spot; "How are we related?"; multiple admins
- After that: voice story capture; photo storytelling and face tagging; album scan; family calendar and remembrance days; Sunday Question; family map and statistics; reunion mode; relatives near you; disputed versions; sentence entry; offline capture
- AI ancestor: once enough stories are collected

**Not this time**

- Medical history
- Per-story privacy
- Archive heir
- Separate trees owned by individual relatives

## Invariants

- **INV-1 — Living-person privacy:** IF a person is living, THEN MyGeneology shall show relatives other than that person only the birth year in place of the full birth date.
- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.
- **INV-3 — Approval before the tree:** IF the admin has not approved a submission, THEN MyGeneology shall keep that submission out of the tree.
- **INV-4 — Load floor:** Every profile and tree view shall meet the Passable band of load time (OKR-5).
- **INV-5 — No information overload:** The tree view shall open with one person and that person's parents, spouse, siblings and children only.
- **INV-6 — Link gives no access:** IF a relative has only a fill-in link, THEN MyGeneology shall show no tree or profile to that relative.
- **INV-7 — Address privacy:** MyGeneology shall show relatives only the city or country of another person's address, living or deceased.
- **INV-8 — Gap question privacy:** IF a person is living, THEN MyGeneology shall not name that person in a gap question.

The admin sees full details for everyone. After a person has died, relatives see that person's full details except the full address.

## Shared nouns and seams

MyGeneology holds the record for every noun. The only seam is the GEDCOM file that the admin takes to other family tree apps.

| Noun | What it is | States |
| --- | --- | --- |
| Person | Someone in the family, with or without access to the app | Living, deceased |
| Relationship | Spouse, or parent and child | Spouse: current, former. Parent: biological, adoptive, step |
| Relative | A person invited to browse the tree | Invited, active |
| Admin | The relative who approves submissions and sees full details | |
| Fill-in link | The link a relative opens to contribute | |
| Submission | What a relative sends through the link | Waiting, approved, rejected |
| Gap question | A question made from a blank spot in the tree | Open, answered |

```mermaid
erDiagram
    PERSON ||--o{ RELATIONSHIP : "is part of"
    PERSON ||--o| RELATIVE : "may be invited as"
    RELATIVE ||--o| ADMIN : "may act as"
    PERSON ||--o{ GAP_QUESTION : "has blank spots"
    FILL_IN_LINK ||--o{ SUBMISSION : "collects"
    SUBMISSION }o--o{ GAP_QUESTION : "may answer"
    ADMIN ||--o{ SUBMISSION : "reviews"
```

## Journeys

- **UJ-1 — Look up a relative:** Peter opens Tita Marie's profile. He sees her basic information. He chooses to see her family tree, and the shared tree opens centred on her. The profile of an ancestor who has died opens the same way, with the full birth date and date of death. Epics: E01, E02.
- **UJ-2 — Contribute by link:** Tito Ben opens the link Tita Marie sent. He gives his name, parents and birth year without an account, and may answer a gap question. Tita Marie approves the answer, and he appears in the tree. Tita Marie then invites him separately, and he can browse. Epics: E03, E01, E02.

```mermaid
flowchart LR
    A[Admin sends link] --> B[Relative submits answer]
    B --> C{Admin approves?}
    C -- Yes --> D[Person appears in tree]
    C -- No --> E[Stays out of tree]
    D --> F[Admin invites relative]
    F --> G[Relative browses tree]
```

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Person profiles | E01 | OKR-1, OKR-4, OKR-5 |
| CAP-2 | Invite-only access and living-person privacy | E01 | OKR-4 |
| CAP-3 | Activity analytics | E01 | Measures all |
| CAP-4 | Person-centred tree | E02 | OKR-4, OKR-5 |
| CAP-5 | Fill-in link with gap questions | E03 | OKR-1, OKR-2, OKR-3 |
| CAP-6 | Review queue | E03 | OKR-1 |
| CAP-7 | GEDCOM export | E04 | None; protects the record |
| CAP-8 | Family relationships | E01, E02 | OKR-1 |

## Epic map

Build order: E01, E02, E03, E04. The family record comes first because every other epic needs it. The tree comes before the link so that relatives have something to look at when the link reaches them.

### E01: Family record

- **Owns:** CAP-1, CAP-2, CAP-3, CAP-8
- **Delivers:** The admin adds relatives and their relationships, and invites family members, who open the profiles.
- **Done when:** An invited relative opens a living person's profile and sees only the limited details.
- **Moves:** OKR-1, OKR-4, OKR-5
- **Needs:** Nothing from another epic

Saved for this epic:

- Profile fields: first name, last name, middle name, nickname, date of birth, died date if dead, photo (optional), address
- The activity analytics page sits here
- A person whose living status is unknown is treated as living, unless born more than 110 years ago

### E02: Family tree

- **Owns:** CAP-4, and shares CAP-8
- **Delivers:** A relative opens the shared tree centred on any person and walks up the line.
- **Done when:** A relative opens a profile, chooses that person's family tree, and reaches the earliest recorded generation.
- **Moves:** OKR-4, OKR-5
- **Needs:** People and relationships from E01

Saved for this epic:

- The profile has an option to see that person's family tree

### E03: Contribute by link

- **Owns:** CAP-5, CAP-6
- **Delivers:** A relative answers a short form with gap questions, and the admin approves the answer into the tree.
- **Done when:** A relative without an account submits an answer, and the approved answer shows in the tree.
- **Moves:** OKR-1, OKR-2, OKR-3
- **Needs:** People and invitations from E01, and the tree from E02

Saved for this epic:

- Three required fields: name, parents, birth year

### E04: Family archive export

- **Owns:** CAP-7
- **Delivers:** The admin downloads the record as GEDCOM.
- **Done when:** Another family tree app opens the file with the same people and relationships.
- **Moves:** No OKR; it protects the record if the app ever closes
- **Needs:** People and relationships from E01

## Deferred decisions and risks

| ID | Question | Owner | Needed |
| --- | --- | --- | --- |
| OQ-1 | Which relatives still know generations 1 and 2, and how old are they? | Not named | Before the first link goes out |
| OQ-3 | Who builds v1, and by when? | MyGeneology owner | Before E01 starts |

| Risk | What is being done |
| --- | --- |
| A leaked login or forwarded link exposes living relatives | Living-person privacy (INV-1); address privacy (INV-7); gap question privacy (INV-8); the link gives no access (INV-6) |
| Birth year and family names still help identity thieves, even with limited details | Invite-only access (INV-2); the remaining risk is not removed |
| Wrong information spreads through the tree | The admin approves every submission (INV-3); the rejected share is watched |
| Relatives ignore the link | Three required fields and no account; form completion (OKR-2) shows it early |
| The app is abandoned within ten years | GEDCOM export (E04) |
| One admin becomes a bottleneck | Accepted for v1; multiple admins are next in line |

## Assumptions

Drafted by John and not individually confirmed by the owner.

- **Scope, E01:** Activity analytics is part of v1, and its page belongs to E01.
- **E01:** A person whose living status is unknown is treated as living, unless born more than 110 years ago.
- **Shared nouns:** The table and its states.
- **UJ-2:** The contribution journey, drafted from the brainstorm.
