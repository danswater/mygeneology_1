-- A person's photo (E01-REQ-14, AD-18). The files live in storage; the
-- person row holds only the photo id.

-- A hidden person's photo can't be changed (AD-19).
-- name: PersonPhotoID :one
select photo_id from person where id = $1 and hidden_at is null;

-- name: SetPersonPhoto :execrows
update person set photo_id = sqlc.arg(photo_id)::uuid, updated_at = now() where id = sqlc.arg(id) and hidden_at is null;

-- name: ClearPersonPhoto :execrows
update person set photo_id = null, updated_at = now() where id = $1 and hidden_at is null;
