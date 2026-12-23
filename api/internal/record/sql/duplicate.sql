-- The duplicate warning (E01-REQ-13): people born in the same year, except
-- the person being edited.

-- name: DuplicateCandidates :many
select id, first_name, middle_name, last_name, sex from person
where birth_year = sqlc.arg(birth_year)::integer
    and (sqlc.narg(except_id)::uuid is null or id <> sqlc.narg(except_id)::uuid)
order by created_at;
