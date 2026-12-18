-- Uprawnienia dla zalogowanych użytkowników (rola authenticated).
--
-- Projekty Supabase utworzone z wyłączoną opcją „automatically expose new tables”
-- nie nadają roli authenticated dostępu do nowych tabel. Wtedy strona dostaje błąd
-- „permission denied for table …”. To, co kto widzi i zmienia, nadal ograniczają
-- reguły RLS z poprzednich migracji: same uprawnienia niczego nie odsłaniają.
-- Rola anon (niezalogowani) nie dostaje nic. Plik można uruchomić ponownie.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles, public.projects, public.project_work, public.project_members,
  public.versions, public.version_images, public.notes, public.pins,
  public.note_messages, public.todos, public.inspirations
to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant execute on function public.is_stolarz() to authenticated;
grant execute on function public.can_see_project(uuid) to authenticated;
