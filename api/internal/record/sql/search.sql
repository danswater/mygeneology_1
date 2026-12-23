-- The family picker's name lookup: pattern is an escaped ilike pattern.

-- name: SearchPeople :many
select id, first_name, middle_name, last_name, nickname, birth_year, photo_id from person
where first_name ilike sqlc.arg(pattern) or middle_name ilike sqlc.arg(pattern)
    or last_name ilike sqlc.arg(pattern) or nickname ilike sqlc.arg(pattern)
order by lower(first_name), lower(coalesce(last_name, '')), id
limit sqlc.arg(max_results);
