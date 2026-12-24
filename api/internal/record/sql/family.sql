-- The Family card (E01-REQ-20): stored links, and siblings worked out from
-- shared parents (AD-4).

-- name: DirectKin :many
select 'parent'::text as relation, pl.id as link_id, pl.parent_id as person_id, pl.kind
from parent_link pl where pl.child_id = sqlc.arg(id)::uuid
union all
select 'child'::text, pl.id, pl.child_id, pl.kind
from parent_link pl where pl.parent_id = sqlc.arg(id)::uuid
union all
select 'spouse'::text, sl.id,
    case when sl.person_a_id = sqlc.arg(id)::uuid then sl.person_b_id else sl.person_a_id end, sl.status
from spouse_link sl where sl.person_a_id = sqlc.arg(id)::uuid or sl.person_b_id = sqlc.arg(id)::uuid;

-- The person's own parent links, and those of everyone who shares a parent.
-- name: SiblingLinks :many
select pl.child_id, pl.parent_id, pl.kind from parent_link pl
where pl.child_id in (
    select c.child_id from parent_link c
    where c.parent_id in (select p.parent_id from parent_link p where p.child_id = sqlc.arg(id)::uuid));

-- Hidden kin are left out here, so every link that touches a hidden person
-- drops off the Family card (AD-19). Sibling kinds are still worked out over a
-- hidden parent's links, so his children stay each other's siblings.
-- name: KinPeople :many
select id, first_name, last_name, nickname, sex, birth_year, birth_month, birth_day, photo_id
from person where id = any(sqlc.arg(ids)::uuid[]) and hidden_at is null;
