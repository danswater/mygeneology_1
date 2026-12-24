-- S4: hiding a person, and search that ignores accents (Family record tech
-- design, Data schema; AD-19). Hiding sets hidden_at and keeps the person,
-- their photo and their links; record leaves hidden people out of every read
-- except the admin's hidden list. unaccent lets "Pena" find "Peña".

-- +goose Up
create extension if not exists unaccent;

alter table person add column hidden_at timestamptz;

-- +goose Down
alter table person drop column hidden_at;

drop extension if exists unaccent;
