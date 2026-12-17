---
type: epic
title: "Family archive export"
parent: initiative-mygeneology-v1
covers: [CAP-7]
okrs: []
invariants: [INV-2]
sources:
  - _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
companions: []
after: []
refined: false
risk: medium
---

# Family archive export

## Description

The admin downloads the record as GEDCOM, the file format family tree apps share. It protects the record if the app ever closes, and can follow the first 30 links if the launch must come sooner.

## Outcome

The admin holds a copy of the family record that outlives the app.

## OKRs

None. This epic protects the record and moves no OKR.

## Invariants

- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.

## Done when

- Another family tree app opens the file with the same people and relationships.
- Relatives and visitors cannot download the file (INV-2).

## Boundaries

- Non-goal: an archive heir.
- Touch point: people, relationships and access rules — read; owner: epic-family-record.
- Touch point: other family tree apps — they read the file; owner: this epic.

## References

- parent — _bmad-output/initiative-mygeneology-v1/initiative-mygeneology-v1.md, section Capabilities
- prd — _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md, section Epic map, E04

## Notes

- Decision: 2026-12-17 — The file carries full birth dates and addresses of living people. Only the admin downloads it.
