---
type: epic
title: "Family record"
parent: initiative-mygeneology-v1
covers: [CAP-1, CAP-2, CAP-3, CAP-8]
okrs: [OKR-1, OKR-4, OKR-5]
invariants: [INV-1, INV-2, INV-4, INV-7]
sources:
  - _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
companions: []
after: []
refined: false
risk: high
---

# Family record

## Description

The admin adds relatives and their relationships, and invites family members, who open the profiles. It comes first because every other epic needs people, relationships, access and privacy rules.

## Outcome

Invited relatives open family members' profiles and see who each person is, with living people's private details hidden.

## OKRs

Read three months after the first fill-in link goes out.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Tree growth: people approved into the tree | 0 | 40 | 80 | 150 | Count of approved people | Not sliced yet |
| OKR-4 | Relatives coming back: relatives with access who open the tree or a profile in month three | None | 20% | 40% | 60% | Active relatives divided by relatives with access | Not sliced yet |
| OKR-5 | Load time: time for a profile or the tree to appear on a phone, for 75% of opens | None | 4 s | 2.5 s | 1.5 s | Load times recorded by the activity analytics | Not sliced yet |

## Invariants

- **INV-1 — Living-person privacy:** IF a person is living, THEN MyGeneology shall show relatives only the birth year in place of the full birth date.
- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.
- **INV-4 — Load floor:** Every profile and tree view shall meet the Passable band of load time (OKR-5).
- **INV-7 — Address privacy:** MyGeneology shall show relatives only the city or country of any person's address, living or deceased.

## Done when

- An invited relative opens a living person's profile and sees only the limited details: birth year, and city or country (INV-1, INV-7).
- A visitor without invited access sees no person's record (INV-2).
- The admin adds a person with a remarriage and a step, adoptive or biological parent, and the profile shows each relationship as recorded.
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

## Notes

- Decision: 2026-12-17 — Profile fields are first name, middle name, last name, nickname, date of birth, date of death if deceased, photo (optional) and address.
- Decision: 2026-12-17 — The activity analytics page belongs to this epic.
- Decision: 2026-12-17 — A person whose living status is unknown is treated as living.
