-- S5: activity events (AD-9; Family record tech design, Data schema).
--
-- One table for every event any epic records through analytics. Events carry
-- ids, never names, dates, addresses or answers (E01-REQ-39). actor_id is the
-- relative's id, or the admin's app_admin id, behind the event; person_id is
-- the person the event is about. Neither is a foreign key: an event outlives
-- the row it names, so a removed relative still counts as came back.

-- +goose Up
create table activity_event (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    actor_id uuid,
    person_id uuid,
    duration_ms integer check (duration_ms >= 0),
    device text check (device in ('phone', 'other')),
    occurred_at timestamptz not null default now()
);

create index activity_event_name_occurred_at on activity_event (name, occurred_at);

-- For the access card's "Last opened MyGeneology".
create index activity_event_actor_occurred_at on activity_event (actor_id, occurred_at);

alter table activity_event enable row level security;

-- +goose Down
drop table activity_event;
