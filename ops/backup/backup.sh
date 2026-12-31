#!/usr/bin/env bash
# The nightly backup job (AD-11, AD-21; story 1.7). It dumps the record's
# database schema and copies every photo, encrypts each file with the owner's
# age public key, and uploads it to the backup bucket under one folder per run:
#
#   <run>/record.sql.age             the public schema, as plain SQL
#   <run>/photos/<object path>.age   one file per photo object
#   <run>/counts.json                shown people and photo files (counts only)
#
# Any failure, a paused Supabase project among them, exits non-zero, so the
# Cloud Run job's execution fails and the alert emails the owner.
# Logs carry ids and counts only (AD-9): never names, dates, addresses or emails.
#
# Settings (environment):
#   DATABASE_URL         the live database (Secret Manager)
#   SUPABASE_URL         the Supabase project address
#   SUPABASE_SECRET_KEY  storage access (Secret Manager)
#   AGE_RECIPIENT        the owner's age public key, "age1..."
#   BACKUP_BUCKET        the Cloud Storage bucket; or, for a local run instead,
#   BACKUP_DIR           a folder to write the run into
set -Eeuo pipefail

PHOTO_BUCKET=person-photos

log() { # severity code [extra JSON fields]
  local extra="${3:-}"
  printf '{"severity":"%s","code":"%s","run":"%s"%s}\n' "$1" "$2" "${RUN:-}" "${extra:+,$extra}"
}

step=start
trap 'log ERROR backup_failed "\"step\":\"$step\""' ERR

for name in DATABASE_URL SUPABASE_URL SUPABASE_SECRET_KEY AGE_RECIPIENT; do
  if [ -z "${!name:-}" ]; then
    step="config_$name"
    false
  fi
done
if [ -z "${BACKUP_BUCKET:-}" ] && [ -z "${BACKUP_DIR:-}" ]; then
  step=config_destination
  false
fi
SUPABASE_URL="${SUPABASE_URL%/}"

RUN="$(date -u +%Y-%m-%dT%H%MZ)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# put <local file> <name in the run folder>
put() {
  if [ -n "${BACKUP_DIR:-}" ]; then
    mkdir -p "$(dirname "$BACKUP_DIR/$RUN/$2")"
    cp "$1" "$BACKUP_DIR/$RUN/$2"
    return
  fi
  local token object
  token="$(curl -fsS -H 'Metadata-Flavor: Google' \
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token' | jq -r .access_token)"
  object="$(jq -rn --arg v "$RUN/$2" '$v|@uri')"
  curl -fsS -o /dev/null -X POST \
    -H "Authorization: Bearer $token" -H 'Content-Type: application/octet-stream' \
    --data-binary "@$1" \
    "https://storage.googleapis.com/upload/storage/v1/b/$BACKUP_BUCKET/o?uploadType=media&name=$object"
}

encrypt() { # in out
  age --encrypt --recipient "$AGE_RECIPIENT" --output "$2" "$1"
}

log INFO backup_started

# A paused project refuses the connection here, so the run fails (Arch — Pause alarm).
step=count_people
people="$(psql "$DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c 'select count(*) from public.person where hidden_at is null')"

step=dump
pg_dump "$DATABASE_URL" --schema=public --no-owner --no-privileges --format=plain --file="$WORK/record.sql"
step=encrypt_dump
encrypt "$WORK/record.sql" "$WORK/record.sql.age"
rm -f "$WORK/record.sql"
step=upload_dump
put "$WORK/record.sql.age" record.sql.age
rm -f "$WORK/record.sql.age"

step=list_photos
psql "$DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 \
  -c "select name from storage.objects where bucket_id = '$PHOTO_BUCKET' order by name" > "$WORK/photos.txt"

photos=0
while IFS= read -r object; do
  [ -n "$object" ] || continue
  step=download_photo
  curl -fsS -o "$WORK/photo" -H "apikey: $SUPABASE_SECRET_KEY" \
    "$SUPABASE_URL/storage/v1/object/$PHOTO_BUCKET/$object"
  step=encrypt_photo
  encrypt "$WORK/photo" "$WORK/photo.age"
  step=upload_photo
  put "$WORK/photo.age" "photos/$object.age"
  rm -f "$WORK/photo" "$WORK/photo.age"
  photos=$((photos + 1))
done < "$WORK/photos.txt"

step=upload_counts
printf '{"run":"%s","people":%d,"photos":%d}\n' "$RUN" "$people" "$photos" > "$WORK/counts.json"
put "$WORK/counts.json" counts.json

log INFO backup_finished "\"people\":$people,\"photos\":$photos"
