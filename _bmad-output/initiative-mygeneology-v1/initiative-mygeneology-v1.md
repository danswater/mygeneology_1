---
type: initiative
title: "MyGeneology v1"
okrs: [OKR-1, OKR-2, OKR-3, OKR-4, OKR-5]
sources:
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
  - _bmad-output/initiative-mygeneology-v1/brainstorm-mygeneology-web-app/ideas.md
companions:
  - _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md
  - _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md
  - _bmad-output/initiative-mygeneology-v1/decision-record-railway-trial/decision-record-railway-trial.md
risk: high
---

# MyGeneology v1

## Description

MyGeneology is a web app that holds one shared, invite-only family tree. Blank spots in the tree become questions, relatives answer through a link, and an admin approves each answer, so family history outlives the elders who know it.

## Outcome

Any invited relative opens the family tree, learns their own history, and looks up other relatives' history, with at least 40 people approved into the tree.

## OKRs

Read three months after the first fill-in link goes out.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Tree growth: people approved into the tree | 0 | 40 | 80 | 150 | Count of approved people, admin entries included | E01, E03 |
| OKR-2 | Form completion: opened fill-in links that end in a submitted answer | None | 30% | 50% | 70% | Submissions divided by link opens | E03 |
| OKR-3 | New knowledge: gap questions answered and approved | 0 | 5 | 15 | 30 | Count of approved gap answers | E03 |
| OKR-4 | Relatives coming back: relatives with access who open the tree or a profile in month three | None | 20% | 40% | 60% | Active relatives divided by relatives with access, both excluding the admin | E01, E02 |
| OKR-5 | Load time: time for a profile or the tree to appear on a phone, for 75% of opens | None | 4 s | 2.5 s | 1.5 s | Load times recorded by the activity analytics | E01, E02 |

Counter-metric: the share of submitted answers the admin rejects or corrects stays at or below 20%.

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Person profiles | E01 | OKR-1, OKR-4, OKR-5 |
| CAP-2 | Invite-only access and living-person privacy | E01 | OKR-4 |
| CAP-3 | Activity analytics | E01 | Measures all |
| CAP-4 | Person-centred tree | E02 | OKR-4, OKR-5 |
| CAP-5 | Fill-in link with gap questions | E03 | OKR-1, OKR-2, OKR-3 |
| CAP-6 | Review queue | E03 | OKR-1 |
| CAP-7 | GEDCOM export | E04 | None; protects the record |
| CAP-8 | Family relationships | E01, E02 | OKR-1 |

## Invariants

- **INV-1 — Living-person privacy:** IF a person is living, THEN MyGeneology shall show relatives other than that person only the birth year in place of the full birth date.
- **INV-2 — Invite-only access:** IF a visitor has no invited access, THEN MyGeneology shall show no person's record to that visitor.
- **INV-3 — Approval before the tree:** IF the admin has not approved a submission, THEN MyGeneology shall keep that submission out of the tree.
- **INV-4 — Load floor:** Every profile and tree view shall meet the Passable band of load time (OKR-5).
- **INV-5 — No information overload:** The tree view shall open with one person and that person's parents, spouse, siblings and children only.
- **INV-6 — Link gives no access:** IF a relative has only a fill-in link, THEN MyGeneology shall show no tree or profile to that relative.
- **INV-7 — Address privacy:** MyGeneology shall show relatives only the city or country of another person's address, living or deceased.
- **INV-8 — Gap question privacy:** IF a person is living, THEN MyGeneology shall not name that person in a gap question.

## Done when

- An invited relative opens a living person's profile and sees the birth year and city or country, never the full birth date or address (INV-1, INV-7).
- A visitor without invited access, including one holding only a fill-in link, sees no tree or profile (INV-2, INV-6).
- From any profile, a relative opens that person's tree and walks up to the earliest recorded generation.
- A relative without an account answers through the link, and the answer appears in the tree only after the admin approves it (INV-3).
- Another family tree app opens the GEDCOM file with the same people and relationships.
- Three months after the first link goes out, OKR-1 to OKR-5 each reach Passable and the admin rejects or corrects at most 20% of submitted answers.

## Boundaries

- Non-goal: medical history, per-story privacy, an archive heir, and separate trees owned by individual relatives.
- Non-goal in v1, next in line: a source on every fact, personal invite links tied to a tree spot, "How are we related?", and multiple admins.
- Non-goal in v1, later: every other item under "Later" in the PRD, including the AI ancestor.
- Touch point: activity analytics — E02 and E03 send it their opens, load times and submissions; owner: E01.
- Touch point: access and privacy rules — E02, E03 and E04 apply them; owner: E01.
- Touch point: other family tree apps — they read the GEDCOM file; owner: E04.

## References

- prd — _bmad-output/initiative-mygeneology-v1/prd-mygeneology/prd-mygeneology.md, sections Shared nouns and seams, Journeys, Epic map, Deferred decisions and risks
- brainstorm — _bmad-output/initiative-mygeneology-v1/brainstorm-mygeneology-web-app/ideas.md
- arch-spine — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, decisions AD-1 to AD-14, Consistency conventions, Stack, Contract index, Explicitly deferred decisions
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md, rules BP-1 to BP-8, Recipe: add an endpoint, Consequences (follow-ups before S3)
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-railway-trial/decision-record-railway-trial.md, the temporary host until 1.7 is done: Decision, Consequences, Confirmation

## Notes

- Decision: 2026-12-17 — (OQ-1, in part) Some of the owner's titas, aged about 50 to 80, are the relatives to ask about generations 1 and 2.
- Decision: 2026-12-17 — (OQ-1, settled) The owner's tita in Bohol helps fill the gaps in generations 1 and 2.
- Decision: 2026-12-17 — (OQ-3, in part) The owner builds v1 in this project with AI agents.
- Decision: 2026-12-17 — (OQ-3, settled) v1 has no deadline.
- Decision: 2026-12-17 — The GEDCOM file carries full birth dates and addresses of living people. Only the admin downloads it.
- Decision: 2026-12-17 — Activity analytics is part of v1, and its page belongs to E01.
- Decision: 2026-12-17 — A person whose living status is unknown is treated as living.
- Decision: 2026-12-17 — The PRD's shared nouns and their states are correct.
- Decision: 2026-12-17 — The PRD's contribution journey (UJ-2) is correct.
- Decision: 2026-12-17 — E03 owns the 20% counter-metric because it owns the review queue.
- Decision: 2026-12-18 — (supersedes the unknown-status line above) Unknown living status counts as living unless the birth year is more than 110 years ago; a relative sees their own record in full. From the E01 epic PRD, owner confirmed.
- Decision: 2026-12-17 — The split is the PRD epic map verbatim, built in the order E01, E02, E03, E04.
