-- The admin row (E01-REQ-02). Only access reads or writes app_admin.

-- name: AdminByUser :one
select id, person_id from app_admin where auth_user_id = $1;

-- The single-row constraint means two first sign-ins cannot both win.
-- name: InsertAdmin :exec
insert into app_admin (auth_user_id, email) values ($1, $2) on conflict do nothing;

-- name: IsAdminUser :one
select exists (select 1 from app_admin where auth_user_id = $1);

-- name: LinkAdminPerson :execrows
update app_admin set person_id = $1 where auth_user_id = $2;
