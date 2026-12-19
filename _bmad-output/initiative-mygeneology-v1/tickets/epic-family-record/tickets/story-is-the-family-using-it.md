---
id: 5
type: story
title: "Is the family using it?"
parent: epic-family-record
covers: [E01-REQ-33, E01-REQ-34, E01-REQ-35, E01-REQ-36, E01-REQ-37, E01-REQ-38, E01-REQ-39]
okrs: [OKR-1, OKR-4, OKR-5]
invariants: [INV-4]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md]
after: ["5"]
refined: false
hitl: true
risk: medium
tracker_id: "6"
remote: "https://github.com/danswater/mygeneology_1/issues/6"
tracker_status: backlog
---

# Is the family using it?

## Description

The admin reads tree growth, relatives coming back and load time on the analytics page. The live site goes up with its nightly backup, and a person measures phone load time on cold starts. A person runs a restore test with the real age key before the first fill-in link goes out (AD-11, AD-21).

## Requirements

Verify: On the live site, after a relative opens two profiles on a phone, the admin's analytics page shows the people count, active relatives (invited relatives who have not signed in yet count as having access, E01-OQ-4 decision) and the 75% load time; a relative gets no analytics page; a nightly backup restores with the owner's age key.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md#instrumentation
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md (AD-9, AD-11, AD-14)
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md (AD-20, AD-21, AD-22; Data schema: activity_event)
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md#flow-4--tita-marie-sees-whether-the-family-uses-the-app-e01-uj-4
