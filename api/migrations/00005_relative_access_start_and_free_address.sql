-- S4 review fixes (Family record tech design, Data schema; AD-16).
--
-- access_from is when the relative's current access began: their first
-- invitation, or the invitation that gave access again after a removal or a
-- new address. Only a sign-in made since then counts, on the first claim and
-- on every request after it, so a session from before a removal never comes
-- back. A resend does not move it. Rows already signed in keep every sign-in
-- they had; invited rows start from their invitation.
--
-- A removed relative no longer holds their address: another person may be
-- invited with it (owner decision, 2026-12-24). An address belongs to at most
-- one relative who is invited or signed in.

-- +goose Up
alter table relative add column access_from timestamptz not null default now();

update relative set access_from = case when status = 'active' then '-infinity'::timestamptz else invited_at end;

alter table relative drop constraint relative_email_key;

create unique index relative_email_in_use on relative (email) where status <> 'removed';

-- +goose Down
drop index relative_email_in_use;

-- Going back allows one row per address again: a removed relative whose
-- address another relative now holds loses their row. They were removed, so
-- they lose no access; the admin may invite them again.
delete from relative removed
where removed.status = 'removed'
    and exists (select 1 from relative other where other.email = removed.email and other.id <> removed.id and other.status <> 'removed');

alter table relative add constraint relative_email_key unique (email);

alter table relative drop column access_from;
