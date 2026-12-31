---
id: 8
type: story
title: "The first relatives use the record on Railway"
parent: epic-family-record
covers: []
okrs: []
invariants: [INV-1, INV-2, INV-7]
context: [_bmad-output/initiative-mygeneology-v1/decision-record-railway-trial/decision-record-railway-trial.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md]
after: [5]
refined: true
hitl: true
risk: high
tracker_id: "28"
remote: "https://github.com/danswater/mygeneology_1/issues/28"
tracker_status: backlog
---

# The first relatives use the record on Railway

## Description

A few real relatives use MyGeneology on Railway's Free plan, at no cost and with no card, until the owner gives the go signal for Google Cloud (story 1.7). The record they fill in is the real one and stays in the same Supabase project when the site moves.

**What gets built.** A short runbook, `docs/railway.md`, that lists the owner's steps in order. The containers and the backup and restore scripts already exist on the branch of pull request #24, which stays unmerged. Railway deploys from that branch.

**Person steps (hitl).** The owner sets up Railway and the live Supabase project, and makes the backup key. They test sign-in, privacy, backup and restore with invented people. Then they clear those people, enter the first real ones and invite one relative.

**What is different from Google Cloud.** Nothing makes backups on its own: the owner runs one after every session that changes people. Pages may be slow, and no fill-in link goes out.

## Requirements

**Hosting**

- **Railway record — Database reachable first:** The owner shall confirm that the Go API on Railway reads the Supabase database before setting up email, sign-in addresses or the backup key.
- **Railway record — Blocked connection:** IF Railway blocks the connection to the Supabase database, THEN the owner shall verify the Railway account or reopen the Railway decision.
- **Railway record — No card:** The owner shall run both services on Railway's Free plan with no card given.
- **Railway record — Deploy branch:** Railway shall build the web service and the Go API from the Dockerfiles on the branch of pull request #24.
- **Arch — Migrations first:** WHEN a new Go API version is deployed to Railway, the owner's deploy steps shall apply the goose migrations in `api/migrations/` before that version takes traffic.
- **Railway record — Private API:** The Go API service on Railway shall have no public address.
- **AD-12 — Viewer token checked:** IF a call to the Go API carries no valid Supabase token on a route that needs a viewer, THEN the Go API shall refuse the call.
- **Railway record — Secrets on the API only:** Railway shall hold the database URL and the Supabase secret key as variables of the Go API service only.
- **Spine — Nothing private in the repository:** The runbook shall hold no secret, no email address and no family data.

**The live Supabase project (person step)**

- **Decision — Reuse the Singapore project:** The owner shall make story 1.3's Singapore Supabase project the live project.
- **AD-15 — Sign-ups off:** The live Supabase project shall refuse public sign-ups.
- **AD-7 — Live site URL:** The live Supabase project shall set its site URL to the Railway web address.
- **AD-7 — Live sign-in addresses:** The live Supabase project shall allow sign-in redirects only to the Railway web address.
- **AD-2 — Data API off:** The live Supabase project shall keep its Data API turned off.
- **AD-2 — Row level security:** The live Supabase project shall keep row level security on every table, with no public policies.
- **AD-18 — Photo bucket:** The live Supabase project shall hold a private `person-photos` bucket that accepts only JPEG files up to 5 MiB.
- **AD-7 — Gmail sender:** The live Supabase project shall send sign-in and invitation emails through the family's Gmail account with an app password.
- **AD-7 — Email templates:** The live Supabase project shall use the invitation and sign-in email templates in `supabase/templates/`.
- **E01-REQ-01 at deployment:** The owner shall set the admin email address on the Go API service before the first sign-in.

**Before the first real person (person step)**

- **Railway record — Privacy check:** WHEN an invited relative opens another living person's profile, the live site shall show only the birth year and the city or country.
- **AD-21 — Private key off the cloud:** The owner's `age` private key shall be kept only in the owner's password manager.
- **Railway record — Restore proven:** The owner shall restore a backup of the invented people with `ops/backup/restore.sh` before entering the first real person.
- **Railway record — Counts match:** WHEN that restore finishes, the restored people and photo counts shall equal the backup's counts.
- **Decision — Start clean:** The owner shall delete every invented person, photo, relative and test user from the live project before entering the first real person.

**With real people (person step)**

- **Decision — Real invitation on a phone:** The owner shall invite one real relative and confirm the invitation email arrives and signs them in on a phone (story 1.3's unfinished person step).
- **Railway record — Backup after changes:** WHEN a session that adds or changes people ends, the owner shall run `ops/backup/backup.sh` with `BACKUP_DIR` set.
- **Railway record — Second copy:** The owner shall keep a copy of each encrypted backup somewhere other than the laptop.
- **Railway record — Monthly check:** The runbook shall tell the owner to check each month Railway usage against the US$5 and that the newest backup is later than the last change to the record.
- **Railway record — No fill-in links:** WHILE the site runs on Railway, the owner shall send no fill-in link.

## Invariants & Boundaries

- Binding invariants: `INV-1 — living-person privacy`, `INV-2 — invite-only access` and `INV-7 — address privacy`, each checked on the live site before a real person is entered.
- INV-4 (load floor) is not measured here; story 1.7 measures it on Google Cloud.
- Must not change: any screen, API call or behaviour from stories 1.1 to 1.5; pull request #24 stays unmerged.
- Out of this story: Google Cloud, automatic backups, failure emails and the cold-start measure (story 1.7).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| Database reachable first, Blocked connection | A sign-in request from an uninvited address on the Railway web address | The "check your email" reply, not the offline page; if the database can't be reached, the account is verified or the decision reopened | Person step |
| No card, Deploy branch | Railway project settings | Free plan, no card; both services build from pull request #24's branch | Person step |
| Migrations first | Goose version of the live database, after a deploy | It equals the newest file in `api/migrations/` on the deployed branch | `goose status` |
| Private API, Secrets on the API only | Railway settings of both services | The API has no public address; the web service has no database URL and no Supabase secret key | Person step |
| Viewer token checked | The existing API tests, on pull request #24's branch | Calls with no valid token are refused | Go tests |
| Nothing private in the repository | The runbook | No secret, email or family data; gitleaks clean | Code review; gitleaks |
| Reuse the Singapore project, Data API off, Row level security, Photo bucket | Supabase dashboard | Data API off; RLS on every table, no policies; `person-photos` private, JPEG only, 5 MiB | Person step |
| Live site URL, Live sign-in addresses | Supabase Auth settings | Site URL and the only redirect are the Railway web address | Person step |
| Sign-ups off | A sign-up attempt through Supabase's public API | Refused | Live check |
| E01-REQ-01 at deployment, INV-2 | A sign-in request from an uninvited address | The same "check your email" reply; no email | Live check |
| Privacy check, INV-1, INV-7 | An invented relative opens an invented living person's profile | Birth year and city or country only; no full birth date or address | Live check on a phone |
| Private key off the cloud | Railway variables and the repository | No `age` private key | Person step; code review |
| Restore proven, Counts match | Back up the invented people, at least one with a photo, then restore | People and photo counts match; one photo opens | `restore.sh`; counts only in the result file |
| Start clean | Live database and Supabase users, before real entries | No people, relatives, photos or users | Supabase dashboard |
| Gmail sender, Email templates, Real invitation on a phone | The admin invites one real relative | The email comes from the family Gmail address with the invitation template; the relative lands on their own profile on a phone | Person step |
| Backup after changes, Second copy | After the first session with real people | A new encrypted backup exists, with a copy off the laptop | Person step; counts only in the result file |
| Monthly check, No fill-in links | The runbook | Both are listed, with the reasons to reopen the Railway decision | Document read |

Verify: A real relative invited by the admin gets the email from the family Gmail address, signs in on a phone at the Railway address and lands on their own profile. A backup made after the first real session exists in two places, and a backup of invented people had already restored with matching counts.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections Invariants, Notes (2026-12-31 split)
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-railway-trial/decision-record-railway-trial.md, sections Decision, Consequences, Confirmation
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-2, AD-7, AD-11, AD-12
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, AD-15, AD-18, AD-21
- story — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-peter-is-invited-and-sees-his-family-safely.md, Notes (Person step)

## Notes

- Risk is high: real family data goes live, and a forgotten backup loses it. The user decides.
- High-risk check beyond the criteria: from outside Railway, try to open the Go API's address and confirm nothing answers.
- Never run the Playwright suite against the live project: it deletes people and the admin. The live checks here are done by hand.
- Later work reaches Railway only when `main` is merged into pull request #24's branch.
- The story closes after the first real relative and the first real backup. The backup habit and the monthly check go on until story 1.7 is done.
