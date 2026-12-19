---
title: "Family record — epic UX design"
template: ux-epic
label: "Epic UX Design"
version: 1.0.0
status: final
created: "2026-12-18"
updated: "2026-12-19"
sources:
  - ../epic-family-record.md
  - ../prd-epic-family-record/prd-epic-family-record.md
  - ../../../initiative-mygeneology-v1.md
  - ../../../prd-mygeneology/prd-mygeneology.md
  - ../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - ../../../brainstorm-mygeneology-web-app/ideas.md
companions: [EXPERIENCE.md, DESIGN.md]
---

# Family record — epic UX design

## Table of Contents

- [Context and inherited system](#context-and-inherited-system): why this epic sets the look
- [Screens and IA](#screens-and-ia): 13 surfaces, tabs, Menu
- [Flows and journeys](#flows-and-journeys): Tita Marie and Peter, four flows
- [States and edge cases](#states-and-edge-cases): loading, empty, error, permission, offline
- [Component and visual deltas](#component-and-visual-deltas): profile header, kin tile, partial dates
- [Microcopy and accessibility](#microcopy-and-accessibility): voice, 17 px, 44 px, contrast
- [Mockups and visual references](#mockups-and-visual-references): key-screens-v3
- [System impact and deferred](#system-impact-and-deferred): look to promote, tree tab
- [Open questions](#open-questions): sex field handoff to the epic PRD

## Context and inherited system

Designs the screens of the [Family record epic](../epic-family-record.md), from its [epic PRD](../prd-epic-family-record/prd-epic-family-record.md) journeys E01-UJ-1 to E01-UJ-4. No initiative design system exists, so this run sets the look in a local [DESIGN.md](DESIGN.md) that later epics inherit (owner's choice, 2026-12-19). The [architecture spine](../../../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md) binds: a phone-first Next.js web service (AD-1), private values never reach the browser (AD-2, AD-3), emailed-link sign-in with a "Sign in" button page (AD-7), and the 4 s load floor (INV-4).

Direction, chosen by the owner: Facebook's layout habits, Linear's restraint, indigo accent, dark mode following the phone, full name leading with the nickname below, and a sex field for family labels (KIN-1).

## Screens and IA

Thirteen surfaces; the full table with requirement coverage is in [EXPERIENCE.md#information-architecture](EXPERIENCE.md#information-architecture). Bottom tabs: Me, Search, Tree (greyed out until the Family tree epic), Menu. Admin tools live in Menu only. Open events, load time events and ids-only events (E01-REQ-35, E01-REQ-37, E01-REQ-39) have no screen; story S5 owns them.

## Flows and journeys

Four flows in [EXPERIENCE.md#key-flows](EXPERIENCE.md#key-flows): Tita Marie starts the record, Peter sees who his family is, Tita Marie fixes a mistake, and is the family using it. Each step cites its requirement.

## States and edge cases

Loading, empty, error and permission states for every surface are in [EXPERIENCE.md#state-patterns](EXPERIENCE.md#state-patterns). One "Not available" page covers missing people, forbidden people, a removed relative and Activity for a relative. The offline page shows no error details (E01-REQ-32). Hide and Remove access are the only actions with a confirm sheet.

## Component and visual deltas

Tokens and components are in [DESIGN.md](DESIGN.md); behaviour is in [EXPERIENCE.md#component-patterns](EXPERIENCE.md#component-patterns). New here: profile header, About list with lock line, kin tile, partial date input, living status input, warning and refusal banners, stat row.

## Microcopy and accessibility

Voice Do/Don't table in [EXPERIENCE.md#voice-and-tone](EXPERIENCE.md#voice-and-tone); floors in [EXPERIENCE.md#accessibility-floor](EXPERIENCE.md#accessibility-floor). No formal WCAG target; 17 px body text, 44 px touch targets and measured contrast hold in light and dark mode.

## Mockups and visual references

| File | Shows | Linked from |
| --- | --- | --- |
| [key-screens-v3.html](mockups/key-screens-v3.html) | All 13 surfaces; viewer, state and light/dark switches | EXPERIENCE.md top, DESIGN.md Brand & Style |

Exploration kept in `.working/`: v1 (warm Facebook look) and v2 (three accents compared).

## System impact and deferred

- The local [DESIGN.md](DESIGN.md) is the de facto system. Promote it to an initiative design system when the Family tree or Contribute by link epic needs a change to it.
- The Tree tab and the profile's "See [name]'s tree" button are placeholders until the Family tree epic.
- Deferred past v1: Filipino kin terms (Lola, Tito) as labels; a desktop layout beyond a centred 600 px column.

## Open questions

- **KIN-1 — Relationship labels (decided 2026-12-19):** The owner chose to add a sex field (Male, Female, Unknown) so labels read Mother, Son or Sister, with neutral labels for Unknown. E01-REQ-09 does not list the field yet. Handoff: John updates the epic PRD's E01-REQ-09, then Sofia re-syncs the epic, before S1 (the form) and S2 (the labels) are detailed. Winston's epic tech design includes the field in the table design.
