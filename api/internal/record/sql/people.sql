-- People (E01-REQ-09 to E01-REQ-15).

-- name: InsertPerson :one
insert into person (first_name, middle_name, last_name, nickname, sex,
    birth_year, birth_month, birth_day, birth_about,
    death_year, death_month, death_day, death_about,
    living_status, address_line, city, country)
values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
returning id;

-- name: UpdatePerson :execrows
update person set first_name = $2, middle_name = $3, last_name = $4, nickname = $5, sex = $6,
    birth_year = $7, birth_month = $8, birth_day = $9, birth_about = $10,
    death_year = $11, death_month = $12, death_day = $13, death_about = $14,
    living_status = $15, address_line = $16, city = $17, country = $18, updated_at = now()
where id = $1 and hidden_at is null;

-- name: GetPerson :one
select id, first_name, middle_name, last_name, nickname, sex,
    birth_year, birth_month, birth_day, birth_about,
    death_year, death_month, death_day, death_about,
    living_status, address_line, city, country, photo_id
from person where id = $1 and hidden_at is null;

-- Hiding and restoring (AD-19). Each changes only hidden_at, so a person comes
-- back with every field, their photo and their links. Repeating either one
-- changes nothing; no row means no such person.

-- name: HidePerson :execrows
update person set hidden_at = coalesce(hidden_at, now()) where id = $1;

-- name: RestorePerson :execrows
update person set hidden_at = null where id = $1;

-- name: HiddenPeople :many
select id, first_name, middle_name, last_name, birth_year, hidden_at::timestamptz as hidden_at
from person where hidden_at is not null
order by hidden_at desc, id;

-- Any person, hidden or shown, for the admin's access card.
-- name: PersonKnown :one
select exists (select 1 from person where id = $1);

-- Tree growth for the Activity page (E01-REQ-34; AD-22): every shown person,
-- the admin's own entries included.
-- name: CountShownPeople :one
select count(*)::integer from person where hidden_at is null;
