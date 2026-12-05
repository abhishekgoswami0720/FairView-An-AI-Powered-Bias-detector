-- Account basics and data rights (D-86).
--   * password reset: a one-time nonce in the signed link, valid for one hour
--   * email verification for whoever signs a company up (invited people prove their email
--     by using the invite link, so they count as verified)
--   * consent: when the person accepted the terms, and which version
--   * erasure: a person's or a client's name and email can be wiped on request,
--     without unlocking anything else

alter table users add column if not exists reset_nonce text;
alter table users add column if not exists reset_expires_at timestamptz;
alter table users add column if not exists password_changed_at timestamptz;
-- Default now(): people added by HR, the demo and every existing account count as verified.
-- Only the sign-up route inserts null, until the link in its email is used.
alter table users add column if not exists email_verified_at timestamptz default now();
alter table users add column if not exists verify_nonce text;
alter table users add column if not exists terms_accepted_at timestamptz;
alter table users add column if not exists terms_version text check (length(terms_version) <= 20);
alter table users add column if not exists erased_at timestamptz;

-- Erasure is the one exception to the locks, and it is narrow:
--   * only inside a transaction that has set fairview.erase = 'on' (set_config(..., true),
--     which ends with the transaction), which only the erasure code does;
--   * only UPDATE, never DELETE or TRUNCATE;
--   * only the personal columns listed below may change. Scores, dates, links and every
--     other column stay exactly as they were, or the update is refused as before.
create or replace function erasable_columns(tbl text) returns text[]
language sql immutable set search_path = pg_catalog as $$
  select case tbl
    when 'client_ratings' then array['client_name', 'client_email']
    when 'audit_log' then array['detail']
    when 'rating_links' then array['client_name', 'client_email']
    else array[]::text[]
  end
$$;

create or replace function erasing() returns boolean
language sql stable set search_path = pg_catalog as $$
  select coalesce(current_setting('fairview.erase', true), '') = 'on'
$$;

-- Write-once records: any UPDATE, DELETE or TRUNCATE is refused with SQLSTATE FV001,
-- except an erasure that changes only the table's personal columns.
create or replace function lock_record() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
declare
  allowed text[];
  col text;
begin
  if tg_op = 'UPDATE' and erasing() then
    allowed := erasable_columns(tg_table_name);
    for col in select key from jsonb_each(to_jsonb(new)) loop
      if not (col = any(allowed)) and (to_jsonb(old) -> col) is distinct from (to_jsonb(new) -> col) then
        raise exception '% records are locked: an erasure may change only %.', tg_argv[0], allowed
          using errcode = 'FV001';
      end if;
    end loop;
    if cardinality(allowed) > 0 then
      return new;
    end if;
  end if;
  raise exception '% records are locked and cannot be changed or deleted.', tg_argv[0]
    using errcode = 'FV001';
end $$;

-- Columns named in the trigger's arguments can never change once the row exists (SQLSTATE FV002),
-- except the personal columns during an erasure.
create or replace function keep_fixed() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
declare
  col text;
  before jsonb := to_jsonb(old);
  after jsonb := to_jsonb(new);
begin
  foreach col in array tg_argv loop
    if before -> col is distinct from after -> col
       and not (erasing() and col = any(erasable_columns(tg_table_name))) then
      raise exception 'The field "%" of % cannot be changed.', col, tg_table_name
        using errcode = 'FV002';
    end if;
  end loop;
  return new;
end $$;

-- Supabase publishes functions in the public schema through its Data API. These helpers are
-- for the triggers only: nobody outside the database owner may call them.
revoke all on function erasable_columns(text) from public;
revoke all on function erasing() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function erasable_columns(text) from anon, authenticated';
    execute 'revoke all on function erasing() from anon, authenticated';
  end if;
end $$;
