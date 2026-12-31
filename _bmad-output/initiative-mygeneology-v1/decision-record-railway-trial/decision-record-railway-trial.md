---
title: "Railway as a temporary host before Google Cloud"
template: decision-record
version: 1.4.0
status: draft
created: "2026-12-31"
updated: "2026-12-31"
sources:
  - _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md
  - _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md
  - https://github.com/danswater/mygeneology_1/issues/20
  - https://github.com/danswater/mygeneology_1/pull/24
  - https://docs.railway.com/reference/pricing/free-trial
  - https://docs.railway.com/reference/app-sleeping
  - https://render.com/docs/free
  - https://vercel.com/docs/functions/limitations
  - https://vercel.com/docs/functions/runtimes/container
  - https://www.back4app.com/pricing/container-as-a-service
  - https://northflank.com/pricing
---

# Railway as a temporary host before Google Cloud

## Status

Accepted by the owner on 2026-12-31. This record ends when the site moves to Google Cloud Run.

## Context

- The spine hosts the web service and the Go API on Google Cloud Run (AD-1). Google Cloud needs a billing account with a card, even within its free allowance (AD-14).
- The owner does not want to give a card until the family gives a full go signal.
- Stories 1.1 to 1.6 of the Family record epic are merged. Story 1.7 (#20) holds the Cloud Run deploy and the nightly backup in pull request #24. Nothing in it has run on Google Cloud yet.
- The database, sign-in and photos are on Supabase's free plan in Singapore, whichever host runs the services.
- Supabase's free plan has no automatic backups and pauses after a week of low activity (AD-11).
- These rules hold on any host: living-person privacy (INV-1), invite-only access (INV-2), address privacy (INV-7), and family data only through the Go API (AD-2).

## Decision drivers

1. **No card:** the owner can deploy without giving a credit card.
2. **Private API:** only the web service can reach the Go API (AD-12).
3. **Runs the app as built:** both containers run, and photos up to 20 MB upload (AD-18).
4. **Easy move:** going to Google Cloud later needs no data move and little rework.
5. **Speed:** the 4 s load floor on phones (INV-4).

## Options considered

Checked against each host's own pages on 2026-12-31, except where marked.

| Option | No card | Private API | Runs the app as built | Speed |
| --- | --- | --- | --- | --- |
| **A. Railway Free** | Yes; US$5 of usage a month | Yes, private networking | Yes; 0.5 GB of memory per service, 3 services | Sleeps when idle; no choice of region |
| **B. Render Free** | Not stated; other sources disagree | No, free services can't receive private traffic | Memory fits, at 0.1 CPU | Singapore, but about 1 minute to wake each service |
| **C. Vercel Hobby** | Yes, from other sources | Not checked | No, requests stop at 4.5 MB; containers are in beta | Singapore is listed |
| **D. Back4app** | Yes | Not checked | No, one app per plan with 256 MB of memory | US only |
| **E. Northflank** | No | Not checked | Not checked | Always on |
| **F. Koyeb** | No, from other sources; its own pages could not be opened | Not checked | Not checked | Not checked |
| **G. Google Cloud now** | No | Yes, as designed | Yes | Singapore, as designed |
| **H. Do nothing** | Yes | Not needed | Local only; no relative can use it | Not needed |

## Decision

We will run the web service and the Go API on Railway's Free plan, with a few real people, until the owner gives the go signal for Google Cloud. Of the options that need no card, only Railway was found to keep the API private and run both containers as built. Google Cloud Run in Singapore stays the production host.

```mermaid
flowchart LR
  P[Phone browser] -->|public address| W
  subgraph Railway
    W[web service] -->|private network| A[Go API, no public address]
  end
  W --> S[Supabase sign-in, Singapore]
  A --> D[(Supabase Postgres and photos, Singapore)]
  L[Owner's laptop] -->|manual encrypted backup| D
```

**What changes during the Railway period:**

| Spine rule | During the Railway period |
| --- | --- |
| AD-1, AD-14: Cloud Run in Singapore | Railway Free runs both services, in a region Railway picks |
| AD-11, AD-21: nightly backup to Google Cloud Storage | The owner runs `ops/backup/backup.sh` with `BACKUP_DIR` after every session that adds or changes people |
| AD-12: Cloud Run checks the web service's identity | The Go API has no public address; only services in the same Railway project can reach it. `API_AUDIENCE` stays empty |
| Secret storage: Google Secret Manager | Railway service variables; only the API service gets the database URL and the Supabase secret key |

Every other spine rule stands. The Go API still verifies the signed-in person's Supabase token on every call (AD-12).

**Before the first real person is entered**, the owner:

1. Clears all test people, photos and users from the Supabase project, and confirms that sign-ups and the Data API are off.
2. Makes the `age` key pair and keeps the private key only in the password manager (AD-21).
3. Confirms that the API service has no public address.
4. Signs in as an admin and as a relative with invented people, and confirms that the relative cannot see a living person's private details (INV-1, INV-7).
5. Backs up the invented people and restores that backup with `ops/backup/restore.sh`, with matching counts, then clears the invented people.

**During the Railway period:**

- The owner keeps a copy of each encrypted backup somewhere other than the laptop.
- No fill-in link goes out. AD-14's cold-start measure still comes first, on Google Cloud.
- Pull request #24 stays unmerged, because its deploy job needs Google Cloud. Railway deploys from its branch, which holds both Dockerfiles.

## Consequences

- **Easier:** relatives can use the site now, at no cost and with no card.
- **Easier:** the move changes only where the services run. The people and photos stay in the same Supabase project.
- **Harder:** no job makes backups. A forgotten backup loses every change since the last one, and nothing warns the owner.
- **Harder:** pages may be slow, because each database call may cross from Railway's region to Singapore. The first open after a sleep may fail with a 502, which the site shows as offline. INV-4 is not measured here.
- **Cost:** when the US$5 of usage runs out, the site stops until the next billing cycle.
- **Cost:** one more company runs the services and holds the database URL and the Supabase secret key.
- **Given up:** the 2026-12-24 decision that the site goes live straight on Cloud Run. The decision to enter real people from the start still stands, for a few people.
- **Risk to test first:** Railway limits outbound network access for unverified trial accounts, which may block the Postgres connection. If it does, the owner verifies the account or this decision is reopened.
- **Follow-up, Sofia:** update story 1.7 (#20) with the Railway period. The board fixes for stories 1.4 and 1.5 also wait in #24, so she decides whether to split them out.
- **Follow-up, at the move:**
  - Skip "Start clean" in step 10 of `docs/go-live.md`, which would delete the real people.
  - Change the Supabase site URL and redirect address to the Cloud Run address, and tell relatives the new address.
  - Replace the database password and the Supabase secret key, then delete the Railway project.

## Confirmation

- Before the first real person: the API service shows no public address in Railway, and one restore passes with matching counts.
- Each month: the owner checks Railway usage against the US$5 and that the newest backup is later than the last change to the record.
- Reopen this decision if the usage runs out in a month, if Supabase pauses the project, or if the family needs fill-in links.
- This record is superseded when the first Cloud Run deploy serves the family and the Railway project is deleted.

## Links

- [Architecture spine](../arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md): AD-1, AD-2, AD-11, AD-12, AD-14, Consistency conventions.
- [Family record tech design](../tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md): AD-15, AD-18, AD-21.
- [Story 1.7, The family record goes live](https://github.com/danswater/mygeneology_1/issues/20) and [pull request #24](https://github.com/danswater/mygeneology_1/pull/24), which adds `docs/go-live.md` and `ops/backup/`.
- [Railway Free plan](https://docs.railway.com/reference/pricing/free-trial) and [app sleeping](https://docs.railway.com/reference/app-sleeping).
- [Render free services](https://render.com/docs/free), [Vercel function limits](https://vercel.com/docs/functions/limitations), [Vercel containers](https://vercel.com/docs/functions/runtimes/container), [Back4app containers](https://www.back4app.com/pricing/container-as-a-service) and [Northflank pricing](https://northflank.com/pricing).
