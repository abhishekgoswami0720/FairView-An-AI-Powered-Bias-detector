-- Fixes found by reviewing D-85, D-86 and D-88 (D-89).

-- 1. Erasure missed two places in the audit log: the client's email in actor_label
--    ("client olga@..."), and the employee's name in task.create lines ("Assigned to ...").
--    actor_label becomes one of the few columns an erasure may change.
create or replace function erasable_columns(tbl text) returns text[]
language sql immutable set search_path = pg_catalog as $$
  select case tbl
    when 'client_ratings' then array['client_name', 'client_email']
    when 'audit_log' then array['detail', 'actor_label']
    when 'rating_links' then array['client_name', 'client_email']
    else array[]::text[]
  end
$$;

-- People and clients erased before this fix: clean what was left behind. The setting ends
-- with this migration's transaction.
select set_config('fairview.erase', 'on', true);

update audit_log a set actor_label = 'Erased client'
from client_ratings c
where a.entity = 'ClientRating' and a.entity_id = c.id::text and a.actor_label is not null
  and c.client_email like 'erased-%@erased.invalid';

update audit_log a
set detail = 'Assigned to Erased person' || case when a.detail like '% (CSV import)' then ' (CSV import)' else '' end
from tasks t join users u on u.id = t.employee_id
where a.action = 'task.create' and a.entity_id = t.id::text and u.erased_at is not null;

select set_config('fairview.erase', '', true);

-- 2. Who chose the client contact is now kept with each rating link, as it was when the work
--    was delivered. Before, it was read from the project, so HR changing the contact removed
--    the "chosen by the manager" flag from the old contact's ratings.
alter table rating_links add column if not exists client_added_by_role text
  check (client_added_by_role in ('hr', 'manager'));

drop trigger rating_links_fixed on rating_links;
update rating_links l set client_added_by_role = p.client_added_by_role
from projects p where p.id = l.project_id and p.client_email = l.client_email;

-- Links to a contact that HR has since replaced: the audit log says if the manager chose it.
update rating_links l set client_added_by_role = 'manager'
from projects p
where p.id = l.project_id and p.client_email <> l.client_email
  and exists (
    select 1 from audit_log a
    where a.action = 'project.create' and a.entity_id = p.id::text
      and a.actor_id = p.manager_id and a.detail = 'Client ' || l.client_email
  );

create trigger rating_links_fixed before update on rating_links for each row
  execute function keep_fixed('org_id', 'task_id', 'project_id', 'client_name', 'client_email', 'client_added_by_role', 'created_by', 'created_at');

-- 3. A run marks a digest as its own before emailing it, so two runs at the same moment
--    (HR's button during Monday's job) can't both send it.
alter table rating_digests add column if not exists sending_at timestamptz;
