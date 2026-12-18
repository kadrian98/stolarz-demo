-- =====================================================================
-- Uzupełnienia potrzebne do zapisu danych panelu w Supabase.
-- Skrypt można uruchomić ponownie bez szkody.
-- =====================================================================

-- Znacznik zdarzenia w wątku (np. „c” = dodano niebieski komentarz).
alter table public.note_messages
  add column if not exists tag text;

-- Klient zapisuje pinezkę swojej nowej uwagi (tylko w najnowszej wersji
-- projektu i tylko dla uwagi, którą sam dodał).
drop policy if exists "pins: klient dodaje do swojej uwagi" on public.pins;
create policy "pins: klient dodaje do swojej uwagi" on public.pins
  for insert to authenticated
  with check (exists (
    select 1
    from public.versions v
    join public.notes n on n.project_id = v.project_id and n.no = note_no
    where v.id = version_id
      and n.created_by = auth.uid()
      and v.n = (select max(v2.n) from public.versions v2 where v2.project_id = v.project_id)
      and public.can_see_project(v.project_id)));

-- Zdjęcia projektu nie są publiczne: przeglądarka pobiera je przez
-- podpisane linki, więc nic więcej w Storage nie trzeba zmieniać.
