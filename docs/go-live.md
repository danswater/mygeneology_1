# Going live (story 1.7)

The owner's steps to put MyGeneology on Google Cloud Run in Singapore and keep a
nightly encrypted copy of the record. Do them in order. Every value in angle
brackets is yours to fill in; none of them goes into the repository, an issue or
a commit. This repository is public.

What the repository already does once these steps are done:

- `.github/workflows/ci.yml`, job `deploy`: after every CI job passes on a push
  to `main`, it builds the API, web and backup images, runs the migrations as
  the `migrate` Cloud Run job, then deploys `api`, `web` and the `backup` job.
- `api/Dockerfile`: the Go API with libvips 8.19 built from source; the same
  image runs goose for the migration job.
- `web/Dockerfile`: the Next.js web service. On Cloud Run it sends its own
  identity token in `X-Serverless-Authorization` (AD-12).
- `ops/backup/backup.sh`: the nightly job. `ops/backup/restore.sh`: the restore test.

You need `gcloud`, `gh`, `age` (`brew install age`) and Docker on the laptop.

## 1. Google Cloud project, billing and the budget alert

```sh
export PROJECT=<project-id>          # e.g. mygeneology-live; ids are not secret
export REGION=asia-southeast1
gcloud projects create "$PROJECT"
gcloud billing projects link "$PROJECT" --billing-account <billing-account-id>
gcloud config set project "$PROJECT"
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudscheduler.googleapis.com monitoring.googleapis.com storage.googleapis.com \
  billingbudgets.googleapis.com

# US$5 a month, emailing the billing account's admins (Decision — Budget alert).
gcloud billing budgets create --billing-account <billing-account-id> \
  --display-name "MyGeneology US\$5" --budget-amount 5USD \
  --filter-projects "projects/$PROJECT" \
  --threshold-rule percent=0.5 --threshold-rule percent=0.9 --threshold-rule percent=1.0
```

## 2. Image registry

Artifact Registry's free allowance is 0.5 GB, so keep only the newest images.

```sh
gcloud artifacts repositories create mygeneology --location "$REGION" --repository-format docker
cat > /tmp/cleanup.json <<'JSON'
[
  {"name": "keep-newest", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 2}},
  {"name": "delete-rest", "action": {"type": "Delete"}, "condition": {"tagState": "any"}}
]
JSON
gcloud artifacts repositories set-cleanup-policies mygeneology --location "$REGION" \
  --policy /tmp/cleanup.json --no-dry-run
rm /tmp/cleanup.json
```

## 3. Service accounts

One identity each for the deploy, the API, the web service, the backup job and
the scheduler.

```sh
for sa in deploy api web backup scheduler; do
  gcloud iam service-accounts create "mygeneology-$sa"
done
SA() { echo "mygeneology-$1@$PROJECT.iam.gserviceaccount.com"; }

# The deploy may manage Cloud Run, push images and run services as the other three.
gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$(SA deploy)" --role roles/run.admin
gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$(SA deploy)" --role roles/artifactregistry.writer
for sa in api web backup; do
  gcloud iam service-accounts add-iam-policy-binding "$(SA $sa)" \
    --member "serviceAccount:$(SA deploy)" --role roles/iam.serviceAccountUser
done
```

## 4. GitHub's keyless access (workload identity federation)

Only runs on `main` of this repository can sign in to Google Cloud.

```sh
gcloud iam workload-identity-pools create github --location global
gcloud iam workload-identity-pools providers create-oidc github-main --location global \
  --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping 'google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref' \
  --attribute-condition "assertion.repository == 'danswater/mygeneology_1' && assertion.ref == 'refs/heads/main'"
NUMBER="$(gcloud projects describe "$PROJECT" --format 'value(projectNumber)')"
gcloud iam service-accounts add-iam-policy-binding "$(SA deploy)" --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/danswater/mygeneology_1"
```

## 5. The five secrets

Type each value at the prompt so it stays out of your shell history. These use
5 of Secret Manager's 6 free versions; a changed value is a new version, so
destroy the old one after a change.

```sh
put_secret() { # name
  printf '%s: ' "$1"; IFS= read -rs value; echo
  printf '%s' "$value" | gcloud secrets create "$1" --replication-policy automatic --data-file=-
  unset value
}
put_secret database-url         # Supabase > Connect > Session pooler URI (port 5432), with the password
put_secret supabase-secret-key  # Supabase > Project settings > API keys > secret key
put_secret admin-email          # the admin's email address (E01-REQ-01)
put_secret family-name          # e.g. the surname shown as "The <name> family record"
put_secret admin-name           # the admin's name on the sign-in pages

for s in database-url supabase-secret-key admin-email; do
  gcloud secrets add-iam-policy-binding "$s" --member "serviceAccount:$(SA api)" --role roles/secretmanager.secretAccessor
done
for s in family-name admin-name; do
  gcloud secrets add-iam-policy-binding "$s" --member "serviceAccount:$(SA web)" --role roles/secretmanager.secretAccessor
done
for s in database-url supabase-secret-key; do
  gcloud secrets add-iam-policy-binding "$s" --member "serviceAccount:$(SA backup)" --role roles/secretmanager.secretAccessor
done
```

## 6. The backup key pair

```sh
age-keygen
```

It prints the private key (`AGE-SECRET-KEY-1...`) and the public key
(`age1...`). Copy the private key into the password manager now, then clear the
terminal (`clear && printf '\e[3J'`). Never save it to a file, Google Cloud or
the repository (AD-21). Keep the public key for step 8. A lost private key
means every backup is unreadable, which is why the restore test in step 12 uses it.

## 7. The backup bucket

A Standard bucket in `us-central1`, private, keeping 30 days of copies (AD-21).
Soft delete is off so deleted copies don't count against the 5 GB free storage.

```sh
export BUCKET=<bucket-name>   # globally unique, e.g. <project-id>-backup
gcloud storage buckets create "gs://$BUCKET" --location us-central1 --default-storage-class STANDARD \
  --uniform-bucket-level-access --public-access-prevention --soft-delete-duration 0
cat > /tmp/lifecycle.json <<'JSON'
{"rule": [{"action": {"type": "Delete"}, "condition": {"age": 30}}]}
JSON
gcloud storage buckets update "gs://$BUCKET" --lifecycle-file /tmp/lifecycle.json
rm /tmp/lifecycle.json
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member "serviceAccount:$(SA backup)" --role roles/storage.objectCreator
```

## 8. Repository variables

Names, ids and public values only. The secrets stay in Secret Manager.

```sh
gh variable set GCP_PROJECT_ID --body "$PROJECT"
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --body "projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/github-main"
gh variable set GCP_DEPLOY_SERVICE_ACCOUNT --body "$(SA deploy)"
gh variable set GCP_API_SERVICE_ACCOUNT --body "$(SA api)"
gh variable set GCP_WEB_SERVICE_ACCOUNT --body "$(SA web)"
gh variable set GCP_BACKUP_SERVICE_ACCOUNT --body "$(SA backup)"
gh variable set SUPABASE_URL --body "https://<project-ref>.supabase.co"
gh variable set SUPABASE_PUBLISHABLE_KEY --body "<sb_publishable_...>"
gh variable set AGE_RECIPIENT --body "<age1...>"
gh variable set BACKUP_BUCKET --body "$BUCKET"
```

In GitHub, Settings > Environments, create `live` and limit it to the `main` branch.

## 9. The first deploy

Merge the story's pull request. When the `Deploy to Cloud Run` job finishes:

```sh
gcloud run services describe web --region "$REGION" --format 'value(status.url)'
```

That is the live web address. Then let Cloud Scheduler start the backup at
02:00 Philippine time, and alert the owner when a run fails:

```sh
gcloud run jobs add-iam-policy-binding backup --region "$REGION" \
  --member "serviceAccount:$(SA scheduler)" --role roles/run.invoker
gcloud scheduler jobs create http backup-nightly --location "$REGION" \
  --schedule "0 2 * * *" --time-zone Asia/Manila --http-method POST \
  --uri "https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/backup:run" \
  --oauth-service-account-email "$(SA scheduler)"

CHANNEL="$(gcloud beta monitoring channels create --type email \
  --display-name "Owner" --channel-labels email_address=<owner-email> --format 'value(name)')"
cat > /tmp/alert.json <<JSON
{
  "displayName": "MyGeneology backup failed",
  "combiner": "OR",
  "conditions": [{
    "displayName": "A backup run failed",
    "conditionThreshold": {
      "filter": "resource.type = \"cloud_run_job\" AND resource.labels.job_name = \"backup\" AND metric.type = \"run.googleapis.com/job/completed_execution_count\" AND metric.labels.result = \"failed\"",
      "comparison": "COMPARISON_GT", "thresholdValue": 0, "duration": "0s",
      "aggregations": [{"alignmentPeriod": "300s", "perSeriesAligner": "ALIGN_DELTA"}]
    }
  }],
  "notificationChannels": ["$CHANNEL"]
}
JSON
gcloud monitoring policies create --policy-from-file /tmp/alert.json
rm /tmp/alert.json
```

## 10. The live Supabase project

Story 1.3's Singapore project becomes the live one. In the Supabase dashboard:

1. **Start clean.** Storage > `person-photos`: delete every file. Authentication >
   Users: delete every user. SQL editor, then check every count is 0:

   ```sql
   truncate activity_event, relative, spouse_link, parent_link, person, app_admin cascade;
   select (select count(*) from person) people, (select count(*) from relative) relatives,
          (select count(*) from storage.objects) photos, (select count(*) from auth.users) users;
   ```

2. **Data API off.** Project settings > Data API: off (AD-2).
3. **Row level security.** This must return no rows (AD-2):

   ```sql
   select tablename from pg_tables where schemaname = 'public' and not rowsecurity
   union all select tablename from pg_policies where schemaname = 'public';
   ```

4. **Photo bucket.** Storage > `person-photos`: private, allowed type `image/jpeg`,
   size limit 5 MB (AD-18).
5. **Sign-ups off.** Authentication > Sign In / Providers: "Allow new users to sign up" off (AD-15).
6. **Addresses.** Authentication > URL Configuration: Site URL = the live web
   address; Redirect URLs = only `<live web address>/**` (AD-7).
7. **Gmail sender.** Authentication > Emails > SMTP: host `smtp.gmail.com`, port
   465, the family Gmail address as user and sender, its app password (AD-7).
8. **Templates.** Authentication > Emails > Templates: paste
   `supabase/templates/invite.html` into "Invite user" and
   `supabase/templates/magic_link.html` into "Magic link" (AD-7).

## 11. Checks on the live site

Before entering the first real person:

```sh
API="$(gcloud run services describe api --region "$REGION" --format 'value(status.url)')"
WEB="$(gcloud run services describe web --region "$REGION" --format 'value(status.url)')"
# AD-12: no token, and another identity's token, both get 403 from Cloud Run.
# Your own token would pass: project owners, and the deploy account (run.admin),
# may also call the API. Borrow the backup account, which has no Cloud Run role.
curl -s -o /dev/null -w '%{http_code}\n' "$API/me"
ME="user:$(gcloud config get-value account)"
gcloud iam service-accounts add-iam-policy-binding "$(SA backup)" --member "$ME" --role roles/iam.serviceAccountTokenCreator
OTHER="$(gcloud auth print-identity-token --impersonate-service-account "$(SA backup)" --audiences "$API")"
curl -s -o /dev/null -w '%{http_code}\n' -H "X-Serverless-Authorization: Bearer $OTHER" "$API/me"
unset OTHER
gcloud iam service-accounts remove-iam-policy-binding "$(SA backup)" --member "$ME" --role roles/iam.serviceAccountTokenCreator
# Sign-ups off: Supabase refuses a sign-up through its public API.
curl -s -X POST "https://<project-ref>.supabase.co/auth/v1/signup" -H "apikey: <sb_publishable_...>" \
  -H 'Content-Type: application/json' -d '{"email":"stranger@example.test","password":"Str4nger-pass!"}'
# Scale to zero, instance cap, startup boost, secrets from Secret Manager.
gcloud run services describe api --region "$REGION" --format yaml | grep -E 'minScale|maxScale|startup-cpu-boost|secretKeyRef|commit-sha' 
gcloud run services describe web --region "$REGION" --format yaml | grep -E 'minScale|maxScale|startup-cpu-boost|secretKeyRef|commit-sha|DATABASE|SECRET'
```

Then on the live site: sign in as the admin, open your profile, upload a HEIC
photo and see it on the profile. Ask for a sign-in link for an address that is
not yours: the same "check your email" reply, and no email arrives
(E01-REQ-01). Invite one real relative: the email comes from the family Gmail
address and, on their phone, signs them in to their own profile.

## 12. Backup and restore test

The morning after the first nightly run (or start one now with
`gcloud run jobs execute backup --region "$REGION" --wait`):

```sh
gcloud storage ls "gs://$BUCKET/"                 # one folder per run
gcloud logging read 'resource.type="cloud_run_job" AND resource.labels.job_name="backup" AND jsonPayload.code="backup_finished"' --limit 1 --format 'value(jsonPayload)'
ops/backup/restore.sh "gs://$BUCKET/<run>"        # paste the private key when asked
```

The restore prints the backup's and the restored counts of shown people and
photo files, opens one photo, and deletes the decrypted files and the scratch
database when you press Enter. Record only the counts in the story's result file.

To prove the failure email, run the job once with a broken database address
and check the owner's inbox, then put the setting back with the next deploy:

```sh
gcloud run jobs update backup --region "$REGION" --update-env-vars DATABASE_URL=postgresql://broken.invalid/postgres --remove-secrets DATABASE_URL
gcloud run jobs execute backup --region "$REGION" --wait   # fails; the alert email follows
gcloud run jobs update backup --region "$REGION" --remove-env-vars DATABASE_URL --set-secrets DATABASE_URL=database-url:latest
```

## 13. Cold-start measure

On a relative's phone over mobile data, open a profile 10 times, each time
after both services show 0 instances (Cloud Run > service > Metrics > Instance
count; about 15 minutes idle). Then read the 10 durations in the Supabase SQL editor:

```sql
select duration_ms from activity_event
where name = 'profile_appeared' order by occurred_at desc limit 10;
```

The 8th-fastest must be under 4000 ms (INV-4). If it is not, keep one web
instance running (`gcloud run services update web --region "$REGION" --min-instances 1`,
a paid option) and repeat the 10 opens.
