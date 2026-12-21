-- S1: people and the admin (Family record tech design, Data schema).
-- Row level security is on with no policies: only the Go API, which connects
-- as the database owner, reads or writes these tables (AD-2).

-- +goose Up
create table person (
    id             uuid primary key default gen_random_uuid(),
    first_name     text not null check (btrim(first_name) <> ''),
    middle_name    text,
    last_name      text,
    nickname       text,
    sex            text not null default 'unknown' check (sex in ('male', 'female', 'unknown')),
    birth_year     integer,
    birth_month    smallint check (birth_month between 1 and 12),
    birth_day      smallint check (birth_day between 1 and 31),
    birth_about    boolean not null default false,
    death_year     integer,
    death_month    smallint check (death_month between 1 and 12),
    death_day      smallint check (death_day between 1 and 31),
    death_about    boolean not null default false,
    living_status  text not null default 'unknown' check (living_status in ('living', 'deceased', 'unknown')),
    address_line   text,
    city           text,
    country        text,
    photo_id       uuid,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now(),
    -- AD-5: a month needs a year, a day needs a month, "about" needs a year.
    constraint person_birth_month_needs_year check (birth_month is null or birth_year is not null),
    constraint person_birth_day_needs_month check (birth_day is null or birth_month is not null),
    constraint person_birth_about_needs_year check (not birth_about or birth_year is not null),
    constraint person_death_month_needs_year check (death_month is null or death_year is not null),
    constraint person_death_day_needs_month check (death_day is null or death_month is not null),
    constraint person_death_about_needs_year check (not death_about or death_year is not null),
    -- E01-REQ-11: a death date means deceased.
    constraint person_death_means_deceased check (death_year is null or living_status = 'deceased')
);

-- E01-REQ-13: the duplicate check looks people up by birth year.
create index person_birth_year_idx on person (birth_year);

alter table person enable row level security;

create table app_admin (
    id           uuid primary key default gen_random_uuid(),
    auth_user_id uuid not null unique,
    email        text not null,
    person_id    uuid references person (id),
    created_at   timestamptz not null default now(),
    -- At most one row: two first sign-ins cannot both become the admin.
    only_one     boolean not null default true unique check (only_one)
);

alter table app_admin enable row level security;

-- +goose Down
drop table app_admin;
drop table person;
