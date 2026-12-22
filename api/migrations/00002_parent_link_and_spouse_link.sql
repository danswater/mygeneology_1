-- S2: parent links and spouse links (Family record tech design, Data schema).
-- Relationships are stored only as these two kinds; siblings and every other
-- relation are worked out at read time (AD-4). Row level security is on with
-- no policies: only the Go API reads or writes these tables (AD-2).

-- +goose Up
create table parent_link (
    id         uuid primary key default gen_random_uuid(),
    parent_id  uuid not null references person (id),
    child_id   uuid not null references person (id),
    kind       text not null check (kind in ('biological', 'adoptive', 'step')),
    created_at timestamptz not null default now(),
    constraint parent_link_pair unique (parent_id, child_id),
    -- E01-REQ-18: nobody is their own parent; longer loops are refused by record.
    constraint parent_link_not_self check (parent_id <> child_id)
);

-- The Family card reads a person's parents by child and children by parent.
create index parent_link_child_idx on parent_link (child_id);

alter table parent_link enable row level security;

create table spouse_link (
    id          uuid primary key default gen_random_uuid(),
    person_a_id uuid not null references person (id),
    person_b_id uuid not null references person (id),
    status      text not null check (status in ('current', 'former')),
    created_at  timestamptz not null default now(),
    -- One row per pair, stored in one order, and nobody is their own spouse.
    constraint spouse_link_order check (person_a_id < person_b_id),
    constraint spouse_link_pair unique (person_a_id, person_b_id)
);

create index spouse_link_b_idx on spouse_link (person_b_id);

alter table spouse_link enable row level security;

-- +goose Down
drop table spouse_link;
drop table parent_link;
