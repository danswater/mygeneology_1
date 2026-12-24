-- Relatives and their invitations (AD-16). Only access reads or writes relative.

-- name: RelativeByAuthUser :one
select person_id from relative
where auth_user_id = $1 and status in ('invited', 'active');

-- A relative's first verified sign-in links their Supabase user and marks them
-- signed in. Only an invited row with no user yet can be claimed, only by a
-- user no other relative row holds, and only with a sign-in made since the
-- latest invitation, so a session from before a removal never comes back
-- (S4). Supabase gives the sign-in time in whole seconds.
-- name: ClaimRelative :one
update relative set auth_user_id = sqlc.arg(auth_user_id)::uuid, status = 'active'
where relative.email = sqlc.arg(email) and relative.auth_user_id is null and relative.status = 'invited'
  and date_trunc('second', relative.invited_at) <= sqlc.arg(signed_in_at)::timestamptz
  and not exists (select 1 from relative held where held.auth_user_id = sqlc.arg(auth_user_id)::uuid)
returning person_id;

-- The admin's own invitation, signed in by her sign-in whenever it began:
-- the fresh sign-in rule above keeps a removed relative's old session out,
-- and the admin is the admin whatever her relative row says.
-- name: ClaimAdminRelative :exec
update relative set auth_user_id = sqlc.arg(auth_user_id)::uuid, status = 'active'
where relative.email = sqlc.arg(email) and relative.auth_user_id is null and relative.status = 'invited'
  and not exists (select 1 from relative held where held.auth_user_id = sqlc.arg(auth_user_id)::uuid);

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
-- invited again (owner decision, 2026-12-24). Inviting a removed relative
-- does the same with either address (S4).
-- name: ReplaceRelativeEmail :exec
update relative
set email = sqlc.arg(email), auth_user_id = null, status = 'invited', invited_at = now(), removed_at = null
where person_id = sqlc.arg(person_id);

-- name: TouchInvitation :exec
update relative set invited_at = now() where person_id = $1;

-- Removing access, by the admin or by hiding the person (E01-REQ-08,
-- E01-REQ-23): the row stays, so the access card reads removed and a new
-- invitation can give access again. Repeating it changes nothing but still
-- names the user, so their sessions can be ended again.
-- name: RemoveRelative :one
update relative set status = 'removed', removed_at = coalesce(removed_at, now())
where person_id = $1
returning auth_user_id, email;
