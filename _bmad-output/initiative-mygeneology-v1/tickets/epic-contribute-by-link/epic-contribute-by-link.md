---
type: epic
title: "Contribute by link"
parent: initiative-mygeneology-v1
covers: [CAP-5, CAP-6]
okrs: [OKR-1, OKR-2, OKR-3]
invariants: [INV-2, INV-3, INV-6, INV-8]
sources:
  - _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
companions: []
after: []
refined: false
risk: high
---

# Contribute by link

## Description

A relative answers a short form with gap questions, and the admin approves the answer into the tree. It spreads the work of filling a record that one admin could never enter alone.

## Outcome

Relatives add what they know through a link without an account, and at least 30% of opened links end in a submitted answer.

## OKRs

Read three months after the first fill-in link goes out.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Tree growth: people approved into the tree | 0 | 40 | 80 | 150 | Count of approved people | Not sliced yet |
| OKR-2 | Form completion: opened fill-in links that end in a submitted answer | None | 30% | 50% | 70% | Submissions divided by link opens | Not sliced yet |
| OKR-3 | New knowledge: gap questions answered and approved | 0 | 5 | 15 | 30 | Count of approved gap answers | Not sliced yet |

## Invariants

- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.
- **INV-3 — Approval before the tree:** IF the admin has not approved a submission, THEN MyGeneology shall keep that submission out of the tree.
- **INV-6 — Link gives no access:** IF a relative has only a fill-in link, THEN MyGeneology shall show no tree or profile to that relative.
- **INV-8 — Gap question privacy:** IF a person is living, THEN MyGeneology shall not name that person in a gap question.

## Done when

- A relative without an account submits an answer, and the approved answer shows in the tree.
- An answer the admin has not approved stays out of the tree (INV-3).
- A relative holding only a fill-in link sees no tree or profile (INV-6).
- No gap question names a living person (INV-8).
- The activity analytics show link opens, submissions, approved gap answers, and the share rejected or corrected, read against 20% (OKR-2, OKR-3).

## Boundaries

- Non-goal: personal invite links tied to a tree spot, and multiple admins.
- Non-goal: voice story capture, sentence entry, offline capture, and the Sunday Question.
- Touch point: people, invitations and activity analytics — used; owner: epic-family-record.
- Touch point: the tree — shows approved answers; owner: epic-family-tree.

## References

- parent — _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md, section Capabilities
- prd — _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md, section Epic map, E03

## Notes

- Decision: 2026-12-17 — The form has three required fields: name, parents and birth year.
- Decision: 2026-12-17 — This epic owns the counter-metric: the share of submitted answers the admin rejects or corrects stays at or below 20%.
- Decision: 2026-12-31 — (owner, Railway decision record) No fill-in link goes out while the site runs on Railway. The story that sends the first link waits on 1.7, "The family record goes live".
