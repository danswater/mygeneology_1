-- Search by name (E01-REQ-40) and the family picker: pattern is an escaped
-- ilike pattern. Any part of each name matches, ignoring case and accents, so
-- "Pena" finds "Peña". Hidden people never appear (AD-19).

-- name: SearchPeople :many
select id, first_name, middle_name, last_name, nickname, birth_year, photo_id from person
where hidden_at is null
    and (unaccent(first_name) ilike unaccent(sqlc.arg(pattern)::text)
        or unaccent(middle_name) ilike unaccent(sqlc.arg(pattern)::text)
        or unaccent(last_name) ilike unaccent(sqlc.arg(pattern)::text)
        or unaccent(nickname) ilike unaccent(sqlc.arg(pattern)::text))
order by lower(first_name), lower(coalesce(last_name, '')), id
limit sqlc.arg(max_results);
