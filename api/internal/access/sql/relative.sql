-- Relatives and their invitations (AD-16). Only access reads or writes relative.

-- A relative's sign-in counts only when it began since their access did
-- (access_from), on every request: a session from before a removal never
-- comes back, even once the relative signs in again (S4). Supabase gives the
-- sign-in time in whole seconds.
-- name: RelativeByAuthUser :one
select id, person_id from relative
where auth_user_id = sqlc.arg(auth_user_id)::uuid and status in ('invited', 'active')
  and date_trunc('second', access_from) <= sqlc.arg(signed_in_at)::timestamptz;

-- A relative's first verified sign-in links their Supabase user and marks them
-- signed in. Only an invited row with no user yet can be claimed, only by a
-- user no other relative row holds, and only with a sign-in made since their
-- access began (see RelativeByAuthUser).
-- name: ClaimRelative :one
update relative set auth_user_id = sqlc.arg(auth_user_id)::uuid, status = 'active'
where relative.email = sqlc.arg(email) and relative.auth_user_id is null and relative.status = 'invited'
  and date_trunc('second', relative.access_from) <= sqlc.arg(signed_in_at)::timestamptz
  and not exists (select 1 from relative held where held.auth_user_id = sqlc.arg(auth_user_id)::uuid)
returning id, person_id;

-- The admin's own invitation, signed in by her sign-in whenever it began:
-- the sign-in rule above keeps a removed relative's old session out, and the
-- admin is the admin whatever her relative row says.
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
select id, email, status, invited_at from relative where person_id = $1;

-- Relatives with access for the Activity page (AD-22): invited or signed in,
-- leaving out the admin's own invitation, by her person record or her user.
-- Hiding a person removes their access in the same transaction (E01-REQ-23)
-- and a hidden person cannot be invited, so every row counted here has a
-- shown person.
-- name: CountRelativesWithAccess :one
select count(*)::integer from relative
where status in ('invited', 'active')
  and not exists (
    select 1 from app_admin
    where app_admin.person_id = relative.person_id or app_admin.auth_user_id = relative.auth_user_id
  );

-- A removed relative holds no address (00005).
-- name: EmailHolder :one
select person_id from relative where email = $1 and status <> 'removed';

-- name: InsertRelative :exec
insert into relative (person_id, email) values ($1, $2);

-- When another person is invited with a removed relative's address, the
-- removed row lets go of its Supabase user too: Supabase has one user per
-- address, and that user may then claim the new invitation.
-- name: ReleaseRemovedAddress :exec
update relative set auth_user_id = null
where email = sqlc.arg(email) and person_id <> sqlc.arg(person_id)::uuid and status = 'removed';

-- A new address ends the old one: its user is unlinked and the relative is
-- invited again (owner decision, 2026-12-24). Inviting a removed relative
-- does the same with either address (S4).
-- name: ReplaceRelativeEmail :exec
update relative
set email = sqlc.arg(email), auth_user_id = null, status = 'invited', invited_at = now(), access_from = now(), removed_at = null
where person_id = sqlc.arg(person_id);

-- A resend: the invitation's date moves, the start of access does not.
-- name: TouchInvitation :exec
update relative set invited_at = now() where person_id = $1;

-- Removing access, by the admin or by hiding the person (E01-REQ-08,
-- E01-REQ-23): the row stays, so the access card reads removed and a new
-- invitation can give access again. Repeating it changes nothing but still
-- names the user, so their sessions can be ended again; once another relative
-- holds the address, address_moved says those sessions are theirs now.
-- name: RemoveRelative :one
update relative set status = 'removed', removed_at = coalesce(relative.removed_at, now())
where relative.person_id = sqlc.arg(person_id)::uuid
returning auth_user_id, email,
  exists (select 1 from relative other where other.email = relative.email and other.person_id <> relative.person_id and other.status <> 'removed')::boolean as address_moved;
