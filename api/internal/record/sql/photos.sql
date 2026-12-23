-- A person's photo (E01-REQ-14, AD-18). The files live in storage; the
-- person row holds only the photo id.

-- name: PersonPhotoID :one
select photo_id from person where id = $1;

-- name: SetPersonPhoto :exec
update person set photo_id = sqlc.arg(photo_id)::uuid, updated_at = now() where id = sqlc.arg(id);

-- name: ClearPersonPhoto :exec
update person set photo_id = null, updated_at = now() where id = $1;
