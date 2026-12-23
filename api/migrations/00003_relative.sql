-- S3: relatives, the people the admin has invited (Family record tech design,
-- Data schema; AD-16). An email address is stored trimmed and lower-cased, so
-- addresses that differ only in letter case are one address. Row level
-- security is on with no policies: only the Go API reads or writes it (AD-2).

-- +goose Up
create table relative (
    id           uuid primary key default gen_random_uuid(),
    person_id    uuid not null unique references person (id),
    email        text not null unique check (email <> '' and email = lower(btrim(email))),
    auth_user_id uuid unique,
    status       text not null default 'invited' check (status in ('invited', 'active', 'removed')),
    invited_at   timestamptz not null default now(),
    removed_at   timestamptz
);

alter table relative enable row level security;

-- +goose Down
drop table relative;
