---
id: 7
type: story
title: "The family record goes live"
parent: epic-family-record
covers: []
okrs: [OKR-5]
invariants: [INV-2, INV-4]
context: [_bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-peter-is-invited-and-sees-his-family-safely.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-is-the-family-using-it.md]
after: [5]
refined: true
hitl: true
risk: high
tracker_id: "20"
remote: "https://github.com/danswater/mygeneology_1/issues/20"
tracker_status: backlog
---

# The family record goes live

## Description

MyGeneology goes live on Google Cloud Run in Singapore, with the real family entered from day one. Every merge to `main` that passes CI deploys both services. A nightly job copies the record, encrypted with a key only the owner holds, and emails the owner if it fails. Before the first fill-in link goes out, the owner proves a backup restores and that phones meet the 4 s floor on cold starts.

**Deploy.** A GitHub Actions workflow builds the web and API containers and deploys them after CI passes on `main`. GitHub reaches Google Cloud without a stored key. Migrations run before the new API takes traffic. Secrets live in Google Secret Manager, never in GitHub or the repository (AD-2). The API accepts calls only from the web service's Cloud Run identity (AD-12).

**Backup.** A Cloud Run job, started nightly by Cloud Scheduler, dumps the database and copies the photos. It encrypts both with the owner's `age` public key and uploads them to a Standard bucket in `us-central1`, keeping the last 30 copies (AD-11, AD-21).

**Person steps (hitl).** The owner sets up Google Cloud, GitHub's access to it, and the secrets. They turn the Singapore Supabase project from story 1.3's phone check into the live one: test data cleared, sign-in addresses pointed at the live site, sign-ups off, and the Gmail sender and email templates. Story 1.3's person step was never finished, so it is folded in here. They make the `age` key pair and keep the private key only in their password manager. Then they run the restore test and the cold-start phone measurement.

## Requirements

**Deploy**

- **Decision — Deploy on merge:** WHEN a push to `main` finishes every CI job with success, the deploy job, which waits on those jobs inside the CI workflow, shall deploy the web service and the Go API to Cloud Run in `asia-southeast1`.
- **Decision — No deploy on failure:** IF any CI job fails on a `main` commit, THEN the deploy workflow shall deploy nothing.
- **Decision — Main only:** The deploy workflow shall run only for commits on `main` in danswater/mygeneology_1, never for a pull request or a fork.
- **Contract — Keyless access:** The deploy workflow shall reach Google Cloud through workload identity federation, with no Google Cloud key stored in GitHub.
- **Spine — Secrets in Secret Manager:** The Go API shall read the database URL, the Supabase secret key and the admin email address from Google Secret Manager.
- **Spine — Names in Secret Manager:** The web service shall read the family name and the admin name from Google Secret Manager.
- **AD-2 — Web gets no database keys:** The web service shall receive no database URL and no Supabase secret key.
- **Spine — Nothing private in the repository:** The repository and the deploy workflow's logs shall hold no secret, no admin email address and no family data.
- **Arch — Migrations first:** WHEN the deploy workflow deploys a new Go API, the workflow shall run a migration Cloud Run job, which reads the database URL from Secret Manager, before the new API takes traffic.
- **Arch — Goose migrations:** The migration job shall apply the goose migrations in `api/migrations/`.
- **Arch — Failed migration stops the deploy:** IF a migration fails, THEN the deploy workflow shall stop and leave the running services unchanged.
- **AD-12 — Web identity only:** IF a caller other than the web service's Cloud Run identity calls the Go API, THEN Cloud Run shall refuse the call.
- **AD-12 — Web passes its identity:** WHEN the web service calls the Go API, the web service shall send a Google identity token for its Cloud Run identity in the `X-Serverless-Authorization` header.
- **AD-12 — Viewer token kept:** WHEN the web service calls the Go API, the web service shall keep sending the signed-in person's Supabase token in the `Authorization` header.
- **AD-14 — Scale to zero:** The deploy workflow shall set both services' minimum instances to 0.
- **AD-14 — Startup boost:** The deploy workflow shall turn on startup CPU boost for both services.
- **Decision — Instance cap:** The deploy workflow shall set both services' maximum instances to 2.
- **Spine — Built for libvips:** The Go API's container shall decode JPEG, PNG and HEIC photos with libvips 8.19.

**The live Supabase project (person step)**

- **Decision — Reuse the Singapore project:** The owner shall make story 1.3's Singapore Supabase project the live project.
- **Decision — Start clean:** The owner shall delete every test person, photo, relative and Supabase user from the live project before entering the first real person.
- **AD-15 — Sign-ups off:** The live Supabase project shall refuse public sign-ups.
- **AD-7 — Live site URL:** The live Supabase project shall set its site URL to the live web address.
- **AD-7 — Live sign-in addresses:** The live Supabase project shall allow sign-in redirects only to the live web address.
- **AD-2 — Data API off:** The live Supabase project shall keep its Data API turned off.
- **AD-2 — Row level security:** The live Supabase project shall keep row level security on every table, with no public policies.
- **AD-18 — Photo bucket:** The live Supabase project shall hold a private `person-photos` bucket that accepts only JPEG files up to 5 MiB.
- **AD-7 — Gmail sender:** The live Supabase project shall send sign-in and invitation emails through the family's Gmail account with an app password.
- **AD-7 — Email templates:** The live Supabase project shall use the invitation and sign-in email templates in `supabase/templates/`, each linking to the sign-in link page.
- **E01-REQ-01 at deployment:** The owner shall set the admin email address as a secret on the live Go API before the first sign-in.

**Backup**

- **AD-11 — Nightly copy:** WHEN Cloud Scheduler starts the nightly backup job, the job shall copy the live database and every photo.
- **AD-21 — Encrypted before upload:** The backup job shall encrypt the database dump and the photos with the owner's `age` public key before uploading them.
- **AD-21 — Private key off the cloud:** The owner's `age` private key shall be kept only in the owner's password manager, never in Google Cloud or the repository.
- **AD-21 — Bucket and region:** The backup job shall write to a Standard bucket in `us-central1`.
- **AD-21 — Thirty copies:** The backup bucket shall delete every copy older than 30 days.
- **AD-21 — Failure email:** IF a nightly backup run fails, THEN a Google Cloud alert shall email the owner.
- **Arch — Pause alarm:** IF the live Supabase project is paused, THEN the nightly backup run shall fail, so the failure email reaches the owner.
- **Arch — Counts logged:** WHEN a nightly backup run finishes, the backup job shall log the number of shown people and photo files it copied.
- **Decision — Budget alert:** IF Google Cloud spending passes US$5 in a month, THEN a Google Cloud budget alert shall email the owner.
- **AD-9 — Ids-only logs:** The backup job shall log ids and counts only, never names, dates, addresses or emails.

**Restore test (person step)**

- **AD-11 — Restore before fill-in links:** The owner shall restore last night's backup with the real `age` private key into a local, scratch database before the first fill-in link goes out.
- **Arch — People restored:** WHEN the restore test finishes, the restored database shall hold the number of shown people the backup job logged for that run.
- **Arch — Photos restored:** WHEN the restore test finishes, the restored photo files shall number what the backup job logged for that run.
- **Arch — Photo opens:** WHEN the restore test finishes, one restored photo shall open as an image.
- **Decision — Scratch copy deleted:** WHEN the restore test finishes, the owner shall delete the decrypted dump, photos and scratch database from the laptop.

**Load floor (person step)**

- **AD-14 — Cold-start measure:** The owner shall measure phone load time on cold starts before the first fill-in link goes out.
- **Decision — Cold opens:** The owner shall open a profile 10 times on a relative's phone over mobile data, each time after Cloud Run shows both services at 0 instances.
- **INV-4 — Cold-start reading:** WHEN the 10 cold opens finish, the 8th-fastest of their 10 `profile_appeared` durations shall be under 4 s.
- **AD-14 — Always-on fallback:** IF cold-start phone load time misses 4 s for 75% of opens, THEN the owner shall keep one web instance always running.
- **Decision — Real invitation on a phone:** The owner shall invite one real relative and confirm the invitation email arrives and signs them in on a phone (story 1.3's unfinished person step).

## Invariants & Boundaries

- Binding invariants: `INV-2 — invite-only access`, held on the live site by sign-ups off, AD-12 and AD-16; `INV-4 — load floor`, measured on the live site here.
- OKRs: OKR-5 gets its first real reading here, from 1.5's Activity page.
- Must not change: any screen, API call or behaviour from stories 1.1 to 1.5; CI's existing jobs, which the deploy waits on.
- Out of this story: a domain of the family's own (spine, Explicitly deferred decisions); paid Supabase (moves at 80% of a free limit or after the first unplanned pause); fill-in links (Contribute by link epic).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| Deploy on merge | A pull request merges to `main` and CI passes | The deploy workflow runs; both Cloud Run services show the merged commit | Workflow run and Cloud Run revision labels |
| No deploy on failure | A `main` commit with one CI job forced to fail, on a scratch copy of the workflow | The deploy job is skipped; the running revisions are unchanged | Workflow run |
| Main only | A pull request from a branch | The deploy job does not run | Workflow run |
| Keyless access, Nothing private in the repository | Read the repository and a deploy run's logs | No Google Cloud key, secret, admin email or family data; gitleaks clean | Code review; gitleaks; log read |
| Secrets in Secret Manager, Names in Secret Manager, Web gets no database keys | Describe both Cloud Run services | The API's database URL, secret key and admin email, and the web's family and admin names, come from Secret Manager; the web service has no database URL or secret key | `gcloud run services describe` |
| Migrations first, Goose migrations, Failed migration stops the deploy | A migration that fails on purpose, run by the migration job's container against the local stack; and the deploy job's steps read in order | The job exits non-zero; the deploy step that shifts traffic runs only after the migration job succeeds | Local run; workflow review |
| AD-12 | `curl` the Go API's address with no identity token, and with a token for another identity | 403 from Cloud Run each time | Live check |
| AD-12, Web passes its identity | The admin opens her profile on the live site | The profile loads | Live check |
| Scale to zero, Startup boost, Instance cap | Describe both services | Minimum instances 0; maximum 2; startup CPU boost on | `gcloud run services describe` |
| Viewer token kept | Any signed-in page on the live site | The API answers as that viewer (`GET /me` gives the right role) | Live check |
| Data API off, Row level security, Photo bucket | Supabase dashboard of the live project | Data API off; RLS on every table, no policies; `person-photos` private, JPEG only, 5 MiB | Person step |
| Live site URL | Supabase Auth settings | Site URL and the only redirect are the live web address | Person step |
| Pause alarm, Counts logged | A nightly run's logs; a run while the project is paused (or its database address broken) | Logs show people and photo counts; the paused run fails and the owner gets the email | Log read; person step |
| Budget alert | Google Cloud billing budgets | A US$5 monthly budget that emails the owner | Person step |
| Built for libvips | The admin uploads a HEIC photo on the live site | The photo shows on the profile | Live check |
| Start clean, Sign-ups off, Live sign-in addresses | Before real entries: live database and Supabase users; a sign-up attempt through Supabase's public API | No people, relatives, photos or users except the admin; the sign-up is refused | Supabase dashboard; live check |
| Gmail sender, Email templates, Real invitation on a phone | The admin invites one real relative | The email comes from the family Gmail address with the invitation template; on the relative's phone the link opens the sign-in link page and lands on their profile | Person step |
| E01-REQ-01 at deployment | A sign-in request from an address that is not the admin's, before any invitation | The same "check your email" reply; no email | Live check |
| Nightly copy, Encrypted before upload, Bucket and region | Morning after the first nightly run | One new copy in the `us-central1` Standard bucket; its files cannot be read without the `age` private key | `gcloud storage ls`; trying to open a file |
| Thirty copies | The bucket's lifecycle settings | Copies older than 30 days are deleted | `gcloud storage buckets describe` |
| Failure email | Run the backup job once with a broken setting | The owner gets the alert email | Person step |
| Ids-only logs | Read a backup run's logs | Ids and counts only | Log read |
| Private key off the cloud | Search Secret Manager, the job's settings and the repository | Only the `age` public key appears | Person step and code review |
| Restore before fill-in links, People restored, Photos restored, Photo opens, Scratch copy deleted | The owner restores last night's copy on a laptop | People and photo counts match that run's log; one photo opens; then the decrypted files and scratch database are gone | Person step, results in the result file (counts only) |
| Cold-start measure, Cold opens, INV-4, Always-on fallback | 10 cold opens on a relative's phone, each after Cloud Run shows 0 instances | The 8th-fastest of the 10 `profile_appeared` durations is under 4 s; if not, one web instance is set always on and the 10 opens repeated | Person step, durations read from the events table (ids and durations only) |

Verify: On the live site, after a merge to `main`, the new commit is serving. A real relative invited by Tita Marie gets the email from the family Gmail address, signs in on a phone and lands on their own profile. Of 10 cold opens on that phone, 8 appear within 4 s. Next morning the bucket holds an encrypted copy, which restores on the owner's laptop with matching counts and is then deleted.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections Invariants (INV-2, INV-4), OKRs (OKR-5), Done when, Notes (2026-12-24 split)
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-2, AD-7, AD-11, AD-12, AD-14; Consistency conventions (Secrets, Secret storage, Logs); Structural seed and operations; Explicitly deferred decisions
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, AD-15, AD-16, AD-21
- story — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-peter-is-invited-and-sees-his-family-safely.md, Notes (Person step)
- story — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-is-the-family-using-it.md (the Activity page's load time)

## Notes

- Risk is high: a broken backup can lose the family record, and a misconfigured deploy can expose it. The user decides.
- High-risk check beyond the criteria: before the first real person is entered, run the Playwright privacy tests from story 1.3 against the live site using invented people, then clear them (Decision — Start clean).
- Person steps, in order: Google Cloud project with billing in `asia-southeast1` and the budget alert; workload identity federation for this repository's `main`; the five Secret Manager secrets (database URL, Supabase secret key, admin email, family name, admin name; within the 6 free versions); the `age` key pair; the alert's email channel; the first deploy, which gives the live web address; the live Supabase project (clear, Data API off, RLS, photo bucket, sign-ups off, site URL and redirect address, Gmail sender, templates); the real invitation on a phone; the restore test; the cold-start measure.
- The restore test handles real family data on the owner's laptop; nothing from it goes into the repository, an issue or the result file beyond counts.
- The repository is public, so the deploy workflow file is public too; only its runs on `main` can reach Google Cloud. The family and admin names are real, so they live only in Secret Manager, never in the workflow file.
- CI cancels an older run on `main` when a newer one starts; the deploy job sits inside that same run, so a cancelled run deploys nothing.
- Verification mechanics (Sofia, 2026-12-24): the failed-migration check runs on the local stack plus a read of the deploy job's step order, instead of a second Google Cloud or Supabase project.
- Decision: 2026-12-24 — (owner) The live site reuses story 1.3's Singapore Supabase project, cleared of test data.
- Decision: 2026-12-24 — (owner) Story 1.3's person step (Gmail sender, templates, sign-ups off, a real invitation on a phone) was not done and is folded into this story.
- Decision: 2026-12-24 — (owner) GitHub Actions deploys both services on every merge to `main` that passes CI.
- Decision: 2026-12-24 — (owner) The real family is entered from day one; no invented data stays on the live site.
- Decision: 2026-12-24 — (owner, confirmed) The nightly backup runs at 02:00 Philippine time.
- Decision: 2026-12-24 — (owner, confirmed) The cold-start measure is 10 profile opens on a relative's phone over mobile data, each after Cloud Run shows both services at 0 instances, read from those 10 durations rather than the month's figure. A relative's phone is used because the owner's own opens don't count (story 1.5's decision).
- Decision: 2026-12-24 — (owner, confirmed) Both services cap at 2 instances, so a burst of traffic stays within the free allowance (AD-14).
- Decision: 2026-12-24 — (owner, confirmed) A Google Cloud budget alert emails the owner at US$5 a month, to catch costs above the free allowance early.
