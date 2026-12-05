-- Weekly client digest (D-88).
-- A project can send its client one email a week with every piece of work delivered since the
-- last one, all rated on one page, instead of one email per piece of work.
--   'each'   : the rating email goes out the moment the work is delivered (as before)
--   'weekly' : delivered work waits for the next weekly email

alter table projects add column if not exists client_emails text not null default 'each'
  check (client_emails in ('each', 'weekly'));

-- One weekly email to one client. Its link opens a page with every rating link it holds.
-- Each rating on that page still uses its own one-time rating link and the same locks.
create table if not exists rating_digests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  client_name text check (length(client_name) <= 120),
  client_email text not null check (client_email = lower(client_email)),
  expires_at timestamptz not null,
  sent_at timestamptz,          -- set when the email went out; empty means it failed and can be retried
  created_at timestamptz not null default now()
);
create index if not exists rating_digests_org_idx on rating_digests (org_id);

alter table rating_links add column if not exists digest_id uuid references rating_digests(id);
create index if not exists rating_links_digest_idx on rating_links (digest_id);
-- The weekly job looks for links that are waiting: not sent, not in a digest, not used.
create index if not exists rating_links_waiting_idx on rating_links (org_id) where sent_at is null and digest_id is null and used_at is null;

alter table rating_digests enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on rating_digests from anon, authenticated;
  end if;
end $$;
