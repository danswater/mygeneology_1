-- Supabase Auth's own tables, only the columns access uses. Supabase creates
-- and migrates them; this file is never a migration. sqlc checks the queries
-- in authsql/ against it, and the tests create it in a fresh database.
create schema if not exists auth;

create table if not exists auth.users (
    id    uuid primary key,
    email varchar(255)
);

create table if not exists auth.sessions (
    id      uuid primary key,
    user_id uuid not null references auth.users (id) on delete cascade
);
