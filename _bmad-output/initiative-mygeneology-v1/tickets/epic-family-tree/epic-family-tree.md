---
type: epic
title: "Family tree"
parent: initiative-mygeneology-v1
covers: [CAP-4, CAP-8]
okrs: [OKR-4, OKR-5]
invariants: [INV-1, INV-2, INV-4, INV-5, INV-7]
sources:
  - _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
companions: []
after: []
refined: false
risk: medium
---

# Family tree

## Description

A relative opens the shared tree centred on any person and walks up the line. It comes before the fill-in link so that relatives have something to look at when the link reaches them.

## Outcome

Invited relatives trace any person's line up to the earliest recorded generation.

## OKRs

Read three months after the first fill-in link goes out.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-4 | Relatives coming back: relatives with access who open the tree or a profile in month three | None | 20% | 40% | 60% | Active relatives divided by relatives with access | Not sliced yet |
| OKR-5 | Load time: time for a profile or the tree to appear on a phone, for 75% of opens | None | 4 s | 2.5 s | 1.5 s | Load times recorded by the activity analytics | Not sliced yet |

## Invariants

- **INV-1 — Living-person privacy:** IF a person is living, THEN MyGeneology shall show relatives only the birth year in place of the full birth date.
- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.
- **INV-4 — Load floor:** Every profile and tree view shall meet the Passable band of load time (OKR-5).
- **INV-5 — No information overload:** The tree view shall open with one person and that person's parents, spouse, siblings and children only.
- **INV-7 — Address privacy:** MyGeneology shall show relatives only the city or country of any person's address, living or deceased.

## Done when

- A relative opens a profile, chooses that person's family tree, and reaches the earliest recorded generation.
- The tree opens with one person and that person's parents, spouse, siblings and children only (INV-5).
- The tree shows spouse, remarriage and parent type as the family record holds them.
- The tree appears on a phone within 4 s for 75% of opens (INV-4, OKR-5).
- Tree opens reach the activity analytics (OKR-4).

## Boundaries

- Non-goal: "How are we related?", the family map and statistics, and reunion mode.
- Non-goal: separate trees owned by individual relatives.
- Touch point: people, relationships, access and privacy rules, activity analytics — read and applied; owner: epic-family-record.

## References

- parent — _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md, section Capabilities
- prd — _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md, section Epic map, E02

## Notes

- Decision: 2026-12-17 — The profile has an option to see that person's family tree.
