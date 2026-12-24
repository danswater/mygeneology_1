---
title: "The family record goes live"
ticket: "20"
status: built
interactive: true
review: "medium"
baseline_revision: "4e06299aa558b28f808b23a2db3be48948f341fc"
---

# Result: The family record goes live (1.7)

The code part is built and verified locally. Every Google Cloud and Supabase check is a person step for the owner, in order, in [docs/go-live.md](../../../../../docs/go-live.md). Rows marked `NOT VERIFIED` wait on those steps.

## Rulings

- Ruling: The API image builds libvips 8.19 from source on Alpine 3.24 - stable Alpine ships 8.18.2 and only edge ships 8.19 (owner's choice, 2026-12-24) - a slower first image build.
- Ruling: The backup dumps the `public` schema and copies every photo, not Supabase's `auth` schema - it holds the whole record, and after a disaster relatives sign in again by link and the API re-links them by email (AD-16) (owner's choice, 2026-12-24) - Supabase user rows and sessions are not restored.
- Ruling: Non-secret deploy settings (project id, workload identity provider, service accounts, Supabase URL and publishable key, `age` public key, bucket) are GitHub repository variables; the five secrets stay in Secret Manager (owner's choice, 2026-12-24) - the publishable key shows in deploy logs, which Supabase designs to be safe.
- Ruling: CI runs on `main` now queue instead of cancelling each other (`cancel-in-progress` only for pull requests) - a cancel during the deploy left services half-updated and could run two goose processes at once (review finding) - more runner minutes when merges come close together. The spec's note "a cancelled run deploys nothing" no longer applies.
- Ruling: Project owners and the deploy service account (`roles/run.admin`) can also call the API through Cloud Run; only the web service's identity gets `run.invoker` - Cloud Run's project roles include invoke - the owner's own Google account can reach the API directly.
- Ruling: The backup job's image carries age 1.4.0 from its official release (sha256-pinned) - `age-keygen` 1.4 makes post-quantum keys by default, which Alpine's age 1.3.2 cannot encrypt to - a manual version bump.
- Ruling: The story note's Playwright privacy run against the live site is not done - the suite is wired to the local stack, truncates people and admin, and reads email from Mailpit - the live privacy checks are the manual ones in step 11 of the runbook.

## Verification & AC Proof

Commands, all run after the last code edit:

- `cd web && npm run lint && npm run typecheck && npx vitest run`: 31 files, 182 tests pass.
- `cd api && PKG_CONFIG_PATH=... TEST_DATABASE_URL=... go test -race ./...`: all packages ok.
- `cd tests && npx playwright test`: 49 passed.
- `docker run rhysd/actionlint`: clean. `shellcheck ops/backup/*.sh`: one SC2329 info (trap function). `gitleaks dir` on every changed path: no leaks.
- `docker build` of `api`, `web` and `ops/backup` (arm64): pass; sizes 118 MB, 311 MB, 57 MB.

| ID | Implementation (file:line) | Executed Test / Command | Observed Result |
| --- | --- | --- | --- |
| Decision — Deploy on merge | .github/workflows/ci.yml, job `deploy` (`needs` all four jobs) | actionlint | NOT VERIFIED live (needs the first merge) |
| Decision — No deploy on failure | job `deploy` `needs: [secret-scan, api, web, tests]` | workflow read | NOT VERIFIED on a scratch workflow copy |
| Decision — Main only | job `deploy` `if:` push, `refs/heads/main`, repository; WIF condition in docs/go-live.md step 4 | workflow read | NOT VERIFIED live |
| Contract — Keyless access | `google-github-actions/auth` with `workload_identity_provider` | workflow read; gitleaks | No key in the repository; live NOT VERIFIED |
| Spine — Secrets in Secret Manager | `Deploy the API` step `--set-secrets` | workflow read | NOT VERIFIED (`gcloud run services describe`) |
| Spine — Names in Secret Manager | `Deploy the web service` step `--set-secrets` | workflow read | NOT VERIFIED |
| AD-2 — Web gets no database keys | web env: API_URL, API_AUDIENCE, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, two name secrets | workflow read | No database URL or secret key; live NOT VERIFIED |
| Spine — Nothing private in the repository | all changed files | gitleaks; review | No secret, email or family data |
| Arch — Migrations first | `Run the migrations` before `Deploy the API` | workflow read | Order holds |
| Arch — Goose migrations | api/Dockerfile (goose built from the go.mod tool) | goose from the image on a scratch database | exit 0, version 6 |
| Arch — Failed migration stops the deploy | `--execute-now --wait`; later steps run only on success | goose with a migration that fails on purpose | exit 1; that `gcloud --wait` exits non-zero is NOT VERIFIED live |
| AD-12 — Web identity only | `--no-allow-unauthenticated`; invoker for the web account only | review | NOT VERIFIED (step 11 curl checks) |
| AD-12 — Web passes its identity | web/lib/api/client.ts, web/lib/api/identity.ts | client.test.ts "sends the web service identity" (mutation-checked) | `X-Serverless-Authorization` holds the metadata token; live NOT VERIFIED |
| AD-12 — Viewer token kept | web/lib/api/client.ts | client.test.ts (same case, and "sends no identity off the cloud"); Playwright 49 passed | `Authorization` keeps the Supabase token |
| AD-14 — Scale to zero, Startup boost; Decision — Instance cap | both deploy steps `--min-instances 0 --max-instances 2 --cpu-boost` | workflow read | NOT VERIFIED (`describe`) |
| Spine — Built for libvips | api/Dockerfile (libvips 8.19.0, sha256-checked) | `strings libvips.so.42`; ldd; HEIC upload through the container on the local stack | 8.19.0; no missing libraries; HEIC stored as JPEG (`ff d8 ff`); live NOT VERIFIED |
| Decision — Reuse the Singapore project; Start clean | docs/go-live.md step 10 | — | NOT VERIFIED (person step) |
| AD-15 — Sign-ups off; AD-7 — Live site URL, sign-in addresses, Gmail sender, Email templates; AD-2 — Data API off, Row level security; AD-18 — Photo bucket | docs/go-live.md step 10 | — | NOT VERIFIED (person step) |
| E01-REQ-01 at deployment | `admin-email` secret (step 5) | — | NOT VERIFIED (step 11) |
| AD-11 — Nightly copy | ops/backup/backup.sh; Cloud Scheduler in step 9 | local run, BACKUP_DIR mode | Dump and 114 photos written; Cloud Storage upload NOT VERIFIED |
| AD-21 — Encrypted before upload | backup.sh `encrypt` before `put` | local run; file header | `age-encryption.org/v1`; restore with a wrong key fails |
| AD-21 — Private key off the cloud | restore.sh reads the key into memory; only `AGE_RECIPIENT` is deployed | review | Only the public key in the job settings |
| AD-21 — Bucket and region; Thirty copies | docs/go-live.md step 7 | — | NOT VERIFIED |
| AD-21 — Failure email | docs/go-live.md step 9 alert policy | — | NOT VERIFIED (step 12) |
| Arch — Pause alarm | backup.sh `set -Eeuo pipefail`, ERR trap | refused database connection; missing setting | exit 2 and exit 1, each with a `backup_failed` log |
| Arch — Counts logged | backup.sh `backup_finished` | local run | `"people":5,"photos":114` |
| Decision — Budget alert | docs/go-live.md step 1 | — | NOT VERIFIED |
| AD-9 — Ids-only logs | backup.sh `log` | local runs | Codes, run id, step and counts only |
| AD-11 — Restore before fill-in links; People restored; Photos restored; Photo opens; Scratch copy deleted | ops/backup/restore.sh | restore of the local run with the real (throwaway) key | 5 = 5 people, 114 = 114 photos, JPEG header ok, files and container deleted; with the owner's key NOT VERIFIED |
| AD-14 — Cold-start measure; Decision — Cold opens; INV-4; AD-14 — Always-on fallback | docs/go-live.md step 13 | — | NOT VERIFIED (person step) |
| Decision — Real invitation on a phone | docs/go-live.md step 11 | — | NOT VERIFIED (person step) |
| INV-2 — invite-only access | sign-ups off, AD-12, AD-16 | Playwright 49 passed (local) | Live NOT VERIFIED |
| OKR-5 | Activity page from 1.5 | — | First reading after go-live NOT VERIFIED |

## Review

- Level: medium; one fresh reviewer (default host subagent), two passes.
- Fixed: (1) a cancel of a `main` run could stop the deploy halfway: `main` runs now queue. (2) the runbook's AD-12 check used the owner's own token, which Cloud Run lets through: it now borrows the backup account's token.
- Not verifiable without Google Cloud, listed by the reviewer: the exit code of `jobs deploy --execute-now --wait` on a failed run; the alert metric filter; Scheduler's `run.invoker` on the job; combining `--update-env-vars` and `--remove-secrets` in step 12; `status.url` as the token audience; the session pooler and pg_dump 18 from Cloud Run; reading `storage.objects` with the live `DATABASE_URL` role.
- Rejected findings: none.
