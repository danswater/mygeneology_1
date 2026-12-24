-- The duplicate warning (E01-REQ-13): people born in the same year, except
-- the person being edited. Hidden people count too, and are marked, so the
-- admin can restore instead of adding again (owner decision, 2026-12-24).

-- name: DuplicateCandidates :many
select id, first_name, middle_name, last_name, sex, (hidden_at is not null)::boolean as hidden from person
where birth_year = sqlc.arg(birth_year)::integer
    and (sqlc.narg(except_id)::uuid is null or id <> sqlc.narg(except_id)::uuid)
order by created_at;
