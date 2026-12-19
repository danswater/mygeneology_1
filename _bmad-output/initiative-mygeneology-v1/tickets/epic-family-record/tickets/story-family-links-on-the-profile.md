---
id: 2
type: story
title: "Family links on the profile"
parent: epic-family-record
covers: [E01-REQ-16, E01-REQ-17, E01-REQ-18, E01-REQ-19, E01-REQ-20, E01-REQ-21, E01-REQ-44, E01-REQ-45]
okrs: [OKR-1]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md]
after: ["2"]
refined: false
hitl: false
risk: medium
tracker_id: "3"
remote: "https://github.com/danswater/mygeneology_1/issues/3"
tracker_status: backlog
---

# Family links on the profile

## Description

The admin links parents and spouses; every profile lists close family, each name opening a profile.

## Requirements

Verify: The admin links Richard to a former and a current wife and to a parent as biological child; Richard's profile lists each with its type, labelled by sex ("Former wife", or "Parent" when sex is unknown), and each name opens that profile; a link making someone their own ancestor is refused.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md#journeys-and-flows (E01-UJ-1)
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md (AD-4)
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md (AD-17; Data schema: parent_link, spouse_link; the person shape's family list)
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md#component-patterns (Family card)
