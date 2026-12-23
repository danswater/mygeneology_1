-- Relatives and their invitations (AD-16). Only access reads or writes relative.

-- name: RelativeByAuthUser :one
select person_id from relative
where auth_user_id = $1 and status in ('invited', 'active');

-- A relative's first verified sign-in links their Supabase user and marks them
-- signed in. Only an invited row with no user yet can be claimed, and only by
-- a user no other relative row holds.
-- name: ClaimRelative :one
update relative set auth_user_id = sqlc.arg(auth_user_id)::uuid, status = 'active'
where relative.email = sqlc.arg(email) and relative.auth_user_id is null and relative.status = 'invited'
  and not exists (select 1 from relative held where held.auth_user_id = sqlc.arg(auth_user_id)::uuid)
returning person_id;

-- name: CanSignIn :one
select exists (select 1 from relative where email = $1 and status in ('invited', 'active'));

-- Invitations for one person take turns, so two at once cannot both find no
-- relative row and both insert one. Held until the transaction ends.
-- name: LockInvitation :exec
select pg_advisory_xact_lock(hashtextextended('relative:' || sqlc.arg(person_id)::uuid::text, 0));

-- name: RelativeByPerson :one
select email, status, invited_at from relative where person_id = $1;

-- name: EmailHolder :one
select person_id from relative where email = $1;

-- name: InsertRelative :exec
insert into relative (person_id, email) values ($1, $2);

-- A new address ends the old one: its user is unlinked and the relative is
-- invited again (owner decision, 2026-12-24).
-- name: ReplaceRelativeEmail :exec
update relative
set email = sqlc.arg(email), auth_user_id = null, status = 'invited', invited_at = now(), removed_at = null
where person_id = sqlc.arg(person_id);

-- name: TouchInvitation :exec
update relative set invited_at = now() where person_id = $1;
