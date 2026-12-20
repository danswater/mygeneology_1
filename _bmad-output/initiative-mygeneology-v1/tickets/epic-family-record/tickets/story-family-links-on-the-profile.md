---
id: 2
type: story
title: "Family links on the profile"
parent: epic-family-record
covers: [E01-REQ-16, E01-REQ-17, E01-REQ-18, E01-REQ-19, E01-REQ-20, E01-REQ-21, E01-REQ-44, E01-REQ-45]
okrs: [OKR-1]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html]
after: ["2"]
refined: true
hitl: false
risk: medium
tracker_id: "3"
remote: "https://github.com/danswater/mygeneology_1/issues/3"
tracker_status: backlog
---

# Family links on the profile

## Description

Tita Marie places people in the family: she links Richard to his parent, his former wife and his current wife, and every profile then shows its parents, spouses, siblings and children, each named the way the family says it and each opening that person. Relationships are stored as parent links and spouse links only; siblings are worked out from shared parents (AD-4).

## Requirements

**Linking**

- **E01-REQ-16 — Parent link:** MyGeneology shall let the admin link two people as parent and child, marked biological, adoptive or step.
- **E01-REQ-17 — Spouse link:** MyGeneology shall let the admin link two people as spouses, marked current or former.
- **Design — Pick by name:** WHEN the admin types two or more letters in the family picker, MyGeneology shall list people whose name matches.
- **Contract — Change a link:** MyGeneology shall let the admin change a parent link's type and a spouse link's current or former mark.
- **Contract — Remove a link:** MyGeneology shall let the admin remove a parent link or a spouse link.
- **E01-REQ-18 — No own ancestor:** IF a parent link makes a person their own ancestor, THEN MyGeneology shall refuse the link.
- **E01-REQ-19 — Young parent:** IF a parent is younger than 12 at the child's birth, THEN MyGeneology shall warn the admin and allow the save.
- **AD-17 — Link anyway:** WHEN the admin chooses to keep the link after a young-parent warning, MyGeneology shall save the link.

**The Family card**

- **E01-REQ-20 — Close family on the profile:** MyGeneology shall list on each profile the parents, spouses, siblings and children, each with its relationship type.
- **AD-4 — Siblings from parents:** MyGeneology shall list as siblings the people who share at least one parent with the person.
- **Decision — Sibling type:** MyGeneology shall mark each sibling as full, half or step, by the rule in Notes.
- **E01-REQ-44 — Relationship by sex:** MyGeneology shall name each close-family relationship on a profile by that relative's sex, such as mother or son.
- **E01-REQ-45 — Unknown sex:** IF a relative's sex is unknown, THEN MyGeneology shall name the relationship without a sex, such as parent or child.
- **Design — Type word first:** MyGeneology shall put the type word before the relationship, as in "Stepmother", "Adoptive father", "Former wife" or "Half-sister".
- **Design — Group order:** MyGeneology shall show the groups in the order Parents, Spouses, Siblings, Children, leaving out a group with nobody in it.
- **Decision — Oldest first:** MyGeneology shall order people within a group by birth date, oldest first, with people without a birth year last.
- **Design — Kin tile:** Each Family card tile shall show the person's small photo or initials, nickname or else first name, and relationship.
- **E01-REQ-21 — Open from a name:** WHEN a viewer selects a name on a profile, MyGeneology shall open that person's profile.
- **Design — No family yet:** WHILE a person has no links, MyGeneology shall show the admin "No family linked yet." with a "Link family" button.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-4` and `INV-7` bind by inheritance. In this story only the admin views profiles; S3 shapes what relatives see of each family member.
- Must not change: S1's person, sign-in and photo behaviour; relationships are stored only as parent links and spouse links (AD-4), never as sibling or other records.
- Out of this story: what relatives see and the empty-field rule (S3); the Search tab, its results page and the no-match message, and accent-insensitive matching (S4, E01-REQ-40 to E01-REQ-42); hidden people leaving the Family card (S4); the tree view (Family tree epic).

## Verification

Test family: Lolo Ando (male) and Lola Pacing (female) are biological parents of Lola Medy; Ana, Grace, Mia and Zoe are female; Peter is male; Ramon (male) adopted Liza (female); Richard (male) has a biological father Tomas and a step-mother Carmen (female); Richard has a former wife Ana and a current wife Grace; Peter and Mia are Richard's biological children, Peter with Ana and Mia with Grace; Leo (sex unknown) is Ana's biological child with no other parent.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-16 | Link Tomas as Richard's biological parent, Carmen as step; Ramon as Liza's adoptive parent | `POST /parent-links` returns 201 each; Richard's Parents: "Father", "Stepmother"; Liza's Parents: "Adoptive father" | API and end-to-end test |
| E01-REQ-17 | Link Ana former, Grace current to Richard | Richard's Spouses: "Former wife", "Wife" | End-to-end test |
| Pick by name | Type "Gr" in the picker | Grace is listed; one letter lists nobody | End-to-end test |
| Change and remove | Change Ana's spouse link to current, then remove it | Label becomes "Wife", then Ana leaves Richard's Spouses | API and page test |
| Change and remove | Change Carmen's parent link from step to adoptive, then remove it | Label becomes "Adoptive mother", then Carmen leaves Richard's Parents | API and page test |
| Self spouse | Link Richard as his own spouse | 422 `invalid_field`; nothing saved | Negative API test |
| Repeat link | Send the same parent link, then the same spouse link, a second time | 200 with the existing link's id; no second row | API test |
| E01-REQ-18 | Link Peter as Tomas's parent; link a person as their own parent | 422 `own_ancestor` both times; refusal banner; nothing saved | Negative API and page test |
| E01-REQ-19, AD-17 | Parent born 1990, child born 2000 | 409 `young_parent` naming the ages; warning banner; keep the link saves it | API and end-to-end test |
| E01-REQ-19 | Parent or child has no birth year | No warning; link saved | API test |
| AD-4, Sibling type | Open Peter's profile | Mia: "Half-sister"; Leo: "Half-sibling"; no sibling records in the database | End-to-end test; inspect tables |
| Sibling type | Open Lola Medy after linking Ando and Pacing as biological parents of a son, Ben | Ben: "Brother" | End-to-end test |
| Sibling type | Grace's child Zoe from an earlier marriage linked to Richard only as step | Peter's Siblings: Zoe as "Stepsister" | End-to-end test |
| E01-REQ-44, E01-REQ-45 | Peter's Parents with Richard male, Ana female; a parent of sex unknown | "Father", "Mother"; "Parent" | Page test of every label in Notes |
| Oldest first | Richard's Children: Peter 1998, Mia 2003, one child without a birth year | Peter, Mia, then the child without a year | Page test |
| Group order | Richard's profile | Parents, Spouses, Children in that order; no Siblings heading when he has none | Page test |
| Kin tile | Lola Medy (nickname, no photo) and Tomas (no nickname) on their kin's profiles | Lola's tile shows initials and "Lola Medy"; Tomas's tile shows "Tomas" | Page test |
| E01-REQ-21 | Tap Mia's tile on Richard's profile | Mia's profile opens | End-to-end test |
| No family yet | Admin opens a person with no links | "No family linked yet." and "Link family" | Page test |

Verify: On a phone, Tita Marie links Richard to his father, his former and current wife and his two children, Peter with Ana as his mother and Mia with Grace as hers. Richard's profile shows "Father", "Former wife", "Wife", "Son" and "Daughter" in that group order, and tapping Peter opens Peter's profile with Mia as "Half-sister". Linking Peter as Tomas's parent is refused.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections Requirements (Relationships), Notes
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, sections Journeys and flows (E01-UJ-1), Rules edge cases and failure modes
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, sections Information Architecture (Link family, Profile), Component Patterns (Family card, Warning banner, Refusal banner), State Patterns (Profile), Key Flows (Flow 1, steps 5 and 6)
- design — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, Components (Kin tile, Initials avatar); _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html (Profile screens)
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-4
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, Story seam contracts (the person shape, Kin), Data schema and migrations (parent_link, spouse_link), AD-17
- contract — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, `/parent-links`, `/parent-links/{id}`, `/spouse-links`, `/spouse-links/{id}`, `GET /people`, `Kin`

## Notes

- Decision: 2026-12-20 — (owner) Siblings are everyone who shares a parent, labelled full, half or step. A step-sibling shares a parent only through a step link. A half-sibling shares some but not all non-step parents: one of the two has a non-step parent the other lacks. Siblings with the same non-step parents are full siblings.
- Decision: 2026-12-20 — (owner) Labels by sex, with the neutral form for unknown: Father, Mother, Parent; Son, Daughter, Child; Brother, Sister, Sibling; Husband, Wife, Spouse. Type words go first: Adoptive, Step, Former, Half.
- Decision: 2026-12-20 — (owner) Within each Family group, people are ordered by birth date, oldest first, comparing the parts both dates have; people without a birth year go last, then by shown name.
- Decision: 2026-12-20 — (owner) S2 builds the name lookup (`GET /people?name=`) for the admin's family picker. S4 owns the Search tab, its results page, the no-match message and accent-insensitive matching (E01-REQ-40 to E01-REQ-42).
- Decision: 2026-12-20 — (owner) The API description's `Kin.kind` gains `full` and `half` for siblings, with `step` reused; S2 adds them to `api/openapi.yaml`.
- Decision: 2026-12-20 — (owner) E01-REQ-19 compares the parts both birth dates have, as S1 does for E01-REQ-12; with either birth year missing, no warning shows.
- Decision: 2026-12-20 — (owner) Linking a person as their own spouse returns `invalid_field`. Linking a pair that is already linked changes nothing and returns the existing link with HTTP 200. S2 adds both responses to `api/openapi.yaml`.
- The mockup has no Link family screen; the builder follows EXPERIENCE.md's Family card, picker and banner patterns.
