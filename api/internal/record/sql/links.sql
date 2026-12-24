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

-- name: SetParentLinkKind :execrows
update parent_link set kind = $2 where id = $1;

-- name: DeleteParentLink :execrows
delete from parent_link where id = $1;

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
update spouse_link set status = $2 where id = $1;

-- name: DeleteSpouseLink :execrows
delete from spouse_link where id = $1;
