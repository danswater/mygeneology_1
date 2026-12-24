-- Signing a relative out everywhere (AD-16): Supabase Auth has no admin call
-- that ends a user's sessions, so access deletes them; their refresh tokens go
-- with them, and the access token they hold expires within the hour. The user
-- is found by id when the relative has signed in, else by email address
-- (owner decision, 2026-12-24).

-- name: DeleteAuthSessions :execrows
delete from auth.sessions s
using auth.users u
where s.user_id = u.id
    and (u.id = sqlc.narg(auth_user_id)::uuid or lower(u.email) = sqlc.arg(email)::text);
