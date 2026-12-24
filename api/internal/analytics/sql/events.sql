-- Activity events (AD-9). Only analytics reads or writes activity_event.
-- Events carry ids, never names, dates, addresses or answers (E01-REQ-39).

-- name: InsertEvent :exec
insert into activity_event (name, actor_id, person_id, duration_ms, device, occurred_at)
values ($1, $2, $3, $4, $5, $6);

-- Relatives who came back (E01-REQ-36): every actor of an open event in the
-- month, including relatives removed or hidden since. Only relatives cause
-- open events, so the admin is never among them.
-- name: CountOpeners :one
select count(distinct actor_id)::integer from activity_event
where name = any(sqlc.arg(names)::text[])
  and occurred_at >= sqlc.arg(month_start)::timestamptz and occurred_at < sqlc.arg(month_end)::timestamptz;

-- Relatives' phone load times in the month (E01-REQ-38; AD-20), the admin's
-- left out.
-- name: PhoneDurations :many
select duration_ms::integer from activity_event
where name = any(sqlc.arg(names)::text[]) and device = 'phone' and duration_ms is not null
  and actor_id is distinct from sqlc.arg(admin_id)::uuid
  and occurred_at >= sqlc.arg(month_start)::timestamptz and occurred_at < sqlc.arg(month_end)::timestamptz;

-- Whether any relative has ever caused an event: anyone but the admin.
-- name: AnyRelativeEvent :one
select exists (
  select 1 from activity_event
  where actor_id is not null and actor_id is distinct from sqlc.arg(admin_id)::uuid
);

-- name: LastOpened :one
select max(occurred_at)::timestamptz from activity_event
where actor_id = sqlc.arg(actor_id)::uuid and name = any(sqlc.arg(names)::text[]);
