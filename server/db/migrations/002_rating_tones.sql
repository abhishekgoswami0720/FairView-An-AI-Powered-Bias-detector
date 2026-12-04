-- Tone check (D-77): does a rating's comment sound like its stars?
-- Filled by the gap analysis run (services/analysis.js) from the ML service's /tone answer.
-- One row per rating comment. Ratings are locked, so a comment's tone only changes if the
-- model changes; the row says which model judged it. Evidence for HR only: it never
-- creates a Gap Card and is never shown to the manager or the employee.
create table rating_tones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  task_id uuid not null references tasks(id),
  side text not null check (side in ('manager', 'client')),
  tone text not null check (tone in ('negative', 'neutral', 'positive')),
  confidence real not null check (confidence between 0 and 1),
  disagrees boolean not null,           -- clear tone against the stars (see ml/app/tone.py)
  model text not null check (length(model) <= 60),
  created_at timestamptz not null default now(),
  unique (task_id, side)
);
create index rating_tones_org_idx on rating_tones (org_id);

alter table rating_tones enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on rating_tones from anon, authenticated;
  end if;
end $$;
