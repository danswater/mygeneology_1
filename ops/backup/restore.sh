#!/usr/bin/env bash
# The restore test (AD-11; story 1.7), run by the owner on a laptop before the
# first fill-in link goes out. It decrypts one backup run with the owner's age
# private key, loads the database dump into a scratch Postgres in Docker,
# counts shown people and photo files against the run's counts, opens one
# photo, and then deletes every decrypted file and the scratch database.
#
# Usage:
#   ops/backup/restore.sh gs://<bucket>/<run>    a run in the backup bucket (needs gcloud)
#   ops/backup/restore.sh <folder>/<run>         a run written with BACKUP_DIR
#
# The script asks for the private key ("AGE-SECRET-KEY-1..."): paste it from
# the password manager. It stays in this shell's memory, never on disk.
# Needs: bash, age, docker; gcloud for a bucket run. Prints counts only.
set -Eeuo pipefail

SOURCE="${1:?usage: restore.sh gs://<bucket>/<run> | <folder>/<run>}"
SOURCE="${SOURCE%/}"
CONTAINER=mygeneology-restore
PORT=55432

for tool in age docker; do
  command -v "$tool" >/dev/null || { echo "restore: $tool is not installed" >&2; exit 1; }
done

WORK="$(mktemp -d)"
cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  rm -rf "$WORK"
  echo "restore: deleted the decrypted files and the scratch database"
}
trap cleanup EXIT

printf 'Paste the age private key, then press Enter: ' >&2
IFS= read -rs KEY
echo >&2
case "$KEY" in AGE-SECRET-KEY-*) ;; *) echo "restore: that is not an age private key" >&2; exit 1 ;; esac

decrypt() { # in out
  age --decrypt --identity <(printf '%s\n' "$KEY") --output "$2" "$1"
}

echo "restore: copying the run"
mkdir -p "$WORK/run"
if [[ "$SOURCE" == gs://* ]]; then
  command -v gcloud >/dev/null || { echo "restore: gcloud is not installed" >&2; exit 1; }
  gcloud storage cp --recursive "$SOURCE/*" "$WORK/run/" --quiet
else
  cp -R "$SOURCE/." "$WORK/run/"
fi

echo "restore: decrypting"
decrypt "$WORK/run/record.sql.age" "$WORK/record.sql"
mkdir -p "$WORK/photos"
restored_photos=0
first_photo=""
while IFS= read -r -d '' file; do
  relative="${file#"$WORK/run/photos/"}"
  out="$WORK/photos/${relative%.age}"
  mkdir -p "$(dirname "$out")"
  decrypt "$file" "$out"
  restored_photos=$((restored_photos + 1))
  [ -n "$first_photo" ] || first_photo="$out"
done < <(find "$WORK/run/photos" -type f -name '*.age' -print0 2>/dev/null)

echo "restore: loading the dump into a scratch database"
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD=restore -p "127.0.0.1:$PORT:5432" postgres:18-alpine >/dev/null
for _ in $(seq 1 30); do
  docker exec "$CONTAINER" pg_isready -U postgres -q && break
  sleep 1
done
psql_scratch() { docker exec -i "$CONTAINER" psql -U postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
# The dump creates the public schema itself, and its search uses unaccent.
psql_scratch -c 'drop schema public cascade' -c 'create extension if not exists unaccent schema pg_catalog' >/dev/null
psql_scratch < "$WORK/record.sql" >/dev/null
restored_people="$(psql_scratch -A -t -c 'select count(*) from public.person where hidden_at is null')"

expected_people="$(jq -r .people "$WORK/run/counts.json" 2>/dev/null || sed -E 's/.*"people":([0-9]+).*/\1/' "$WORK/run/counts.json")"
expected_photos="$(jq -r .photos "$WORK/run/counts.json" 2>/dev/null || sed -E 's/.*"photos":([0-9]+).*/\1/' "$WORK/run/counts.json")"

status=0
echo "restore: shown people  backup ${expected_people}  restored ${restored_people}"
echo "restore: photo files   backup ${expected_photos}  restored ${restored_photos}"
[ "$restored_people" = "$expected_people" ] || { echo "restore: people do not match" >&2; status=1; }
[ "$restored_photos" = "$expected_photos" ] || { echo "restore: photos do not match" >&2; status=1; }

if [ -n "$first_photo" ]; then
  if [ "$(head -c 3 "$first_photo" | od -An -tx1 | tr -d ' \n')" = "ffd8ff" ]; then
    echo "restore: one photo decodes as a JPEG"
  else
    echo "restore: a restored photo is not a JPEG" >&2
    status=1
  fi
  if [ -t 0 ] && command -v open >/dev/null; then
    open "$first_photo"
    read -rp "restore: did the photo open as an image? Press Enter to delete everything. " _
  fi
fi

if [ "$status" -eq 0 ]; then echo "restore: passed"; else echo "restore: FAILED" >&2; fi
exit "$status"
