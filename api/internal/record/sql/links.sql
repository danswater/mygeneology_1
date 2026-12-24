-- Parent links and spouse links (E01-REQ-16 to E01-REQ-19). Every write runs
-- in one transaction under the link advisory lock (BP-7).

-- name: LockLinks :exec
select pg_advisory_xact_lock(sqlc.arg(key)::bigint);

-- A hidden person can't be linked (AD-19).
-- name: PersonExists :one
select exists (select 1 from person where id = $1 and hidden_at is null);

-- name: BirthDates :many
select id, birth_year, birth_month, birth_day from person where id = any(sqlc.arg(ids)::uuid[]);

-- name: ParentLinkID :one
select id from parent_link where parent_id = $1 and child_id = $2;

-- IsAncestor reports whether child_id is already an ancestor of parent_id.
-- name: IsAncestor :one
with recursive ancestor(id) as (
    select parent_link.parent_id from parent_link where parent_link.child_id = sqlc.arg(parent_id)::uuid
    union
    select pl.parent_id from parent_link pl join ancestor a on pl.child_id = a.id
)
select exists (select 1 from ancestor where ancestor.id = sqlc.arg(child_id)::uuid);

-- name: InsertParentLink :one
insert into parent_link (parent_id, child_id, kind) values ($1, $2, $3) returning id;

-- A link to a hidden person is kept for the restore, so it can't be changed
-- or removed: it is not_found (AD-19).
-- name: SetParentLinkKind :execrows
update parent_link set kind = sqlc.arg(kind)
where parent_link.id = sqlc.arg(id)::uuid
    and not exists (select 1 from person p where p.id in (parent_link.parent_id, parent_link.child_id) and p.hidden_at is not null);

-- name: DeleteParentLink :execrows
delete from parent_link
where parent_link.id = sqlc.arg(id)::uuid
    and not exists (select 1 from person p where p.id in (parent_link.parent_id, parent_link.child_id) and p.hidden_at is not null);

-- Spouse links are stored in one order, so a pair is found in either order.
-- name: SpouseLinkID :one
select id from spouse_link
where person_a_id = least(sqlc.arg(person_id)::uuid, sqlc.arg(spouse_id)::uuid)
    and person_b_id = greatest(sqlc.arg(person_id)::uuid, sqlc.arg(spouse_id)::uuid);

-- name: InsertSpouseLink :one
insert into spouse_link (person_a_id, person_b_id, status)
values (least(sqlc.arg(person_id)::uuid, sqlc.arg(spouse_id)::uuid),
    greatest(sqlc.arg(person_id)::uuid, sqlc.arg(spouse_id)::uuid), sqlc.arg(status))
returning id;

-- name: SetSpouseLinkStatus :execrows
update spouse_link set status = sqlc.arg(status)
where spouse_link.id = sqlc.arg(id)::uuid
    and not exists (select 1 from person p where p.id in (spouse_link.person_a_id, spouse_link.person_b_id) and p.hidden_at is not null);

-- name: DeleteSpouseLink :execrows
delete from spouse_link
where spouse_link.id = sqlc.arg(id)::uuid
    and not exists (select 1 from person p where p.id in (spouse_link.person_a_id, spouse_link.person_b_id) and p.hidden_at is not null);
