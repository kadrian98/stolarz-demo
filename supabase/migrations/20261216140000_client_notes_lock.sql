-- =====================================================================
-- Blokada dodawania uwag przez klienta w wybranym projekcie.
--
-- projects.client_notes_locked = true  → klient nie może dodać nowej
-- uwagi w tym projekcie (odpowiedzi w istniejących wątkach i inspiracje
-- nadal działają). Stolarz zmienia to przełącznikiem w projekcie.
--
-- Skrypt można uruchomić ponownie bez szkody.
-- =====================================================================

alter table public.projects
  add column if not exists client_notes_locked boolean not null default false;

drop policy if exists "notes: klient dodaje" on public.notes;
create policy "notes: klient dodaje" on public.notes
  for insert to authenticated
  with check (kind = 'issue' and created_by = auth.uid()
              and added_in is null and closed_in is null and filed = false
              and public.can_see_project(project_id)
              and not exists (select 1 from public.projects p
                              where p.id = project_id and p.client_notes_locked));
