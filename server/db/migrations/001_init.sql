-- FairView database schema (PostgreSQL 15+; runs on Supabase).
-- Applied by `npm run migrate` (server/src/db/migrate.js), which records each file it has run.
--
-- What the database itself guarantees, whatever the application code does:
--   * ratings and the audit log are write-once (lock_record triggers)
--   * fields that must never change after creation can't (keep_fixed triggers)
--   * one manager rating and one client rating per piece of work (unique constraints)
--   * at most one OPEN Gap Card per manager-employee pair (partial unique index)
--   * no table is reachable through Supabase's public Data API (row level security on, no policies)

-- ---------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------

-- Keeps updated_at current on every change.
create or replace function set_updated_at() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Write-once records: any UPDATE, DELETE or TRUNCATE is refused with SQLSTATE FV001.
create or replace function lock_record() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  raise exception '% records are locked and cannot be changed or deleted.', tg_argv[0]
    using errcode = 'FV001';
end $$;

-- Columns named in the trigger's arguments can never change once the row exists (SQLSTATE FV002).
create or replace function keep_fixed() returns trigger
language plpgsql set search_path = pg_catalog as $$
declare
  col text;
  before jsonb := to_jsonb(old);
  after jsonb := to_jsonb(new);
begin
  foreach col in array tg_argv loop
    if before -> col is distinct from after -> col then
      raise exception 'The field "%" of % cannot be changed.', col, tg_table_name
        using errcode = 'FV002';
    end if;
  end loop;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------

-- One company using FairView. Every other row belongs to exactly one organization.
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  -- Result of the last gap analysis run, shown to HR.
  analysis_last_run_at timestamptz,
  analysis_last_status text check (analysis_last_status in ('ok', 'failed', 'disabled')),
  analysis_last_error text check (length(analysis_last_error) <= 500),
  analysis_pairs_analysed integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- People who log in. Clients are NOT users: they rate through a one-time link.
create table users (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  name text not null check (length(name) between 1 and 120),
  email text not null unique
    check (email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 254),
  password_hash text,                 -- bcrypt; empty until the invite is accepted
  role text not null check (role in ('hr', 'manager', 'employee')),
  active boolean not null default true, -- people are deactivated, never deleted
  invite_nonce text,                  -- changes on every new invite, which kills older links
  invite_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index users_org_idx on users (org_id);

-- A client project run by one manager. The client is a contact, not a user.
create table projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  name text not null check (length(name) between 1 and 200),
  description text check (length(description) <= 5000),
  manager_id uuid not null references users(id),
  client_name text not null check (length(client_name) between 1 and 120),
  client_email text not null
    check (client_email = lower(client_email) and client_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(client_email) <= 254),
  client_company text check (length(client_company) <= 120),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_org_manager_idx on projects (org_id, manager_id);

-- One piece of work with exactly one owner.
-- assigned -> in_progress -> submitted -> delivered (the manager can send submitted work back).
create table tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  project_id uuid not null references projects(id),
  manager_id uuid not null references users(id),
  employee_id uuid not null references users(id),
  title text not null check (length(title) between 1 and 200),
  description text check (length(description) <= 5000),
  status text not null default 'assigned' check (status in ('assigned', 'in_progress', 'submitted', 'delivered')),
  submission text check (length(submission) <= 5000),
  submitted_at timestamptz,
  delivered_at timestamptz,
  -- When the last rating link stops working; after this (or once the client rates) the
  -- employee sees both ratings.
  rating_window_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_org_employee_idx on tasks (org_id, employee_id);
create index tasks_org_manager_status_idx on tasks (org_id, manager_id, status);
create index tasks_project_idx on tasks (project_id);

-- The manager's rating, given BEFORE delivery, so before the client's can exist. Write-once.
create table manager_ratings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  task_id uuid not null unique references tasks(id),
  project_id uuid not null references projects(id),
  manager_id uuid not null references users(id),
  employee_id uuid not null references users(id),
  score smallint not null check (score between 1 and 5),
  comment text check (length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index manager_ratings_pair_idx on manager_ratings (org_id, manager_id, employee_id);

-- A one-time link that lets the client rate one piece of work without an account.
-- The link itself is never stored: it is rebuilt from the id and a secret key.
create table rating_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  task_id uuid not null references tasks(id),
  project_id uuid not null references projects(id),
  client_name text,
  client_email text not null check (client_email = lower(client_email)),
  expires_at timestamptz not null,
  used_at timestamptz,      -- set when the client rates; the link never works again
  revoked_at timestamptz,   -- set when a newer link replaces this one
  sent_at timestamptz,
  reminded_at timestamptz,  -- at most one reminder per link
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rating_links_task_idx on rating_links (task_id);
create index rating_links_reminder_idx on rating_links (sent_at) where used_at is null and revoked_at is null and reminded_at is null;

-- The client's rating of one delivered piece of work. The "second witness". Write-once.
create table client_ratings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  task_id uuid not null unique references tasks(id),
  project_id uuid not null references projects(id),
  manager_id uuid not null references users(id),
  employee_id uuid not null references users(id),
  score smallint not null check (score between 1 and 5),
  comment text check (length(comment) <= 1000),
  client_name text check (length(client_name) <= 120),   -- who rated, as it was at that moment
  client_email text check (length(client_email) <= 254),
  link_id uuid references rating_links(id),
  created_at timestamptz not null default now()
);
create index client_ratings_pair_idx on client_ratings (org_id, manager_id, employee_id);

-- "This manager's ratings of this person keep landing far from the clients'. Worth a look."
-- snapshot: the numbers when the card was raised (never change); latest: from the newest run.
create table gap_cards (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  manager_id uuid not null references users(id),
  employee_id uuid not null references users(id),
  status text not null default 'open' check (status in ('open', 'reviewed')),
  snapshot jsonb not null,
  latest jsonb,
  latest_at timestamptz,
  review_by uuid references users(id),
  review_at timestamptz,
  review_outcome text check (review_outcome in ('no_issue', 'discussed_with_manager', 'escalated')),
  review_note text check (length(review_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index gap_cards_one_open_idx on gap_cards (org_id, manager_id, employee_id) where status = 'open';
create index gap_cards_org_status_idx on gap_cards (org_id, status, created_at desc);

-- A permanent diary of important actions, including blocked attempts. Write-once.
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organizations(id),
  actor_id uuid references users(id),     -- empty for clients and the system
  actor_label text check (length(actor_label) <= 300),
  action text not null,
  entity text not null,
  entity_id text,
  outcome text not null check (outcome in ('allowed', 'blocked')),
  detail text check (length(detail) <= 500),
  created_at timestamptz not null default now()
);
create index audit_log_org_created_idx on audit_log (org_id, created_at desc);

-- ---------------------------------------------------------------------------------------
-- Rules the database enforces
-- ---------------------------------------------------------------------------------------

create trigger organizations_updated_at before update on organizations for each row execute function set_updated_at();
create trigger users_updated_at before update on users for each row execute function set_updated_at();
create trigger projects_updated_at before update on projects for each row execute function set_updated_at();
create trigger tasks_updated_at before update on tasks for each row execute function set_updated_at();
create trigger rating_links_updated_at before update on rating_links for each row execute function set_updated_at();
create trigger gap_cards_updated_at before update on gap_cards for each row execute function set_updated_at();

-- Write-once tables.
create trigger manager_ratings_lock before update or delete on manager_ratings for each row execute function lock_record('ManagerRating');
create trigger manager_ratings_lock_truncate before truncate on manager_ratings for each statement execute function lock_record('ManagerRating');
create trigger client_ratings_lock before update or delete on client_ratings for each row execute function lock_record('ClientRating');
create trigger client_ratings_lock_truncate before truncate on client_ratings for each statement execute function lock_record('ClientRating');
create trigger audit_log_lock before update or delete on audit_log for each row execute function lock_record('AuditLog');
create trigger audit_log_lock_truncate before truncate on audit_log for each statement execute function lock_record('AuditLog');

-- Fields that never change after creation.
create trigger users_fixed before update on users for each row execute function keep_fixed('org_id', 'created_at');
create trigger projects_fixed before update on projects for each row execute function keep_fixed('org_id', 'manager_id', 'created_at');
create trigger tasks_fixed before update on tasks for each row execute function keep_fixed('org_id', 'project_id', 'manager_id', 'employee_id', 'created_at');
create trigger rating_links_fixed before update on rating_links for each row
  execute function keep_fixed('org_id', 'task_id', 'project_id', 'client_name', 'client_email', 'created_by', 'created_at');
create trigger gap_cards_fixed before update on gap_cards for each row
  execute function keep_fixed('org_id', 'manager_id', 'employee_id', 'snapshot', 'created_at');

-- Supabase publishes every table in the public schema through its Data API. FairView never
-- uses that API (only its own server talks to the database), so row level security is turned
-- on with no policies: the API's roles can read and write nothing. The server's own database
-- role owns the tables and is not affected.
alter table organizations enable row level security;
alter table users enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table manager_ratings enable row level security;
alter table rating_links enable row level security;
alter table client_ratings enable row level security;
alter table gap_cards enable row level security;
alter table audit_log enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
    revoke all on all functions in schema public from anon, authenticated;
  end if;
end $$;
