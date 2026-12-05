-- Who chose a project's client contact: HR, or the project's own manager (D-85).
-- A personal email address chosen by the manager is the main sign of a "client" who is
-- really the manager's friend, so HR is shown both facts together.
-- Older projects stay null: it is not known who set their contact.
alter table projects
  add column if not exists client_added_by_role text
  check (client_added_by_role in ('hr', 'manager'));
