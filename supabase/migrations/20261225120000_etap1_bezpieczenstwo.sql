-- =====================================================================
-- Etap 1: bezpieczeństwo akceptacji i plików.
--
-- 1. Zapisu akceptacji nie da się usunąć razem z wersją ani projektem
--    (wcześniej usunięcie wersji kasowało też akceptację).
-- 2. Zaakceptowana wersja jest zamrożona: jej zdjęć i pinezek uwag klienta
--    nie zmieni nikt, także stolarz. Zmiany idą w nowej wersji.
--    Niebieskie komentarze stolarza (klient ich nie widzi) można dalej ruszać.
-- 3. Treść oświadczenia akceptacji tworzy baza, nie przeglądarka.
-- 4. Akceptacja jest możliwa tylko wtedy, gdy żadna uwaga nie czeka na poprawkę.
-- 5. Po akceptacji i przy blokadzie uwag klient nie pisze też w wątkach.
-- 6. Pliki zaakceptowanych wersji w Storage są chronione przed zmianą
--    i usunięciem; klient może usunąć plik swojej inspiracji.
--
-- Migracja niczego nie usuwa. Skrypt można uruchomić ponownie bez szkody.
--
-- Awaryjna poprawka zamrożonych danych (tylko w SQL Editor, świadomie):
--   begin; set local app.allow_frozen_edit = 'on'; ...zmiana...; commit;
-- =====================================================================

-- ---------- 1. Akceptacji nie usuwa kaskada ---------------------------
alter table public.project_acceptances drop constraint if exists project_acceptances_version_id_fkey;
alter table public.project_acceptances add constraint project_acceptances_version_id_fkey
  foreign key (version_id) references public.versions (id) on delete restrict;
alter table public.project_acceptances drop constraint if exists project_acceptances_project_id_fkey;
alter table public.project_acceptances add constraint project_acceptances_project_id_fkey
  foreign key (project_id) references public.projects (id) on delete restrict;

-- ---------- 2. Zamrożenie zaakceptowanych wersji ----------------------
create or replace function public.version_frozen(vid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select vid is not null and exists (select 1 from public.project_acceptances a where a.version_id = vid);
$$;

-- Pinezka należy do uwagi klienta (nie do niebieskiego komentarza stolarza).
create or replace function public.pin_is_issue(vid uuid, nno int)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.versions v
      join public.notes n on n.project_id = v.project_id and n.no = nno
     where v.id = vid and n.kind = 'comment');
$$;

create or replace function public.guard_frozen()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  msg constant text := 'Ta wersja projektu jest zaakceptowana przez klienta i nie można jej zmienić. Wgraj nową wersję.';
begin
  if coalesce(current_setting('app.allow_frozen_edit', true), '') = 'on' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_table_name = 'versions' then
    if tg_op in ('UPDATE', 'DELETE') and public.version_frozen(old.id) then raise exception '%', msg; end if;
  elsif tg_table_name = 'version_images' then
    if tg_op in ('UPDATE', 'DELETE') and public.version_frozen(old.version_id) then raise exception '%', msg; end if;
    if tg_op in ('INSERT', 'UPDATE') and public.version_frozen(new.version_id) then raise exception '%', msg; end if;
  elsif tg_table_name = 'pins' then
    if tg_op in ('UPDATE', 'DELETE') and public.version_frozen(old.version_id)
       and public.pin_is_issue(old.version_id, old.note_no) then raise exception '%', msg; end if;
    if tg_op in ('INSERT', 'UPDATE') and public.version_frozen(new.version_id)
       and public.pin_is_issue(new.version_id, new.note_no) then raise exception '%', msg; end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists versions_frozen on public.versions;
create trigger versions_frozen before update or delete on public.versions
  for each row execute function public.guard_frozen();
drop trigger if exists version_images_frozen on public.version_images;
create trigger version_images_frozen before insert or update or delete on public.version_images
  for each row execute function public.guard_frozen();
drop trigger if exists pins_frozen on public.pins;
create trigger pins_frozen before insert or update or delete on public.pins
  for each row execute function public.guard_frozen();

-- ---------- 3 i 4. Akceptacja: treść z bazy, bez otwartych uwag -------
create or replace function public.acceptance_statement(pid uuid, vn int)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select format('Akceptuję projekt „%s” w wersji %s z %s. Potwierdzam, że wizualizacje w tej wersji przedstawiają to, co ma zostać wykonane. '
             || 'Akceptacja nie oznacza jeszcze skierowania do produkcji: wykonawca%s sprawdzi projekt technicznie przed rozpoczęciem prac. '
             || 'Dalsze zmiany wymagają osobnego uzgodnienia z wykonawcą.',
           p.name, v.n, to_char(v.created_at at time zone 'Europe/Warsaw', 'DD.MM.YYYY'),
           coalesce((select ' (' || btrim(c.name) || ')' from public.company_settings c where btrim(coalesce(c.name, '')) <> '' limit 1), ''))
    from public.projects p join public.versions v on v.project_id = p.id and v.n = vn
   where p.id = pid;
$$;

-- Uwagi klienta, które w danej wersji nadal czekają na poprawkę.
create or replace function public.open_notes_count(pid uuid, vn int)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.notes n
   where n.project_id = pid and n.kind = 'issue' and n.from_version <= vn
     and (n.closed_in is null or n.closed_in > vn)
     and (n.added_in is null or n.added_in > vn);
$$;

create or replace function public.fill_acceptance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare vn int; latest int; open_n int;
begin
  -- jedna akceptacja naraz w projekcie (blokada wiersza projektu)
  perform 1 from public.projects p where p.id = new.project_id for update;
  select v.n into vn from public.versions v where v.id = new.version_id and v.project_id = new.project_id;
  if vn is null then
    raise exception 'Ta wersja nie należy do projektu.';
  end if;
  select max(v.n) into latest from public.versions v where v.project_id = new.project_id;
  if vn <> latest then
    raise exception 'Można zaakceptować tylko najnowszą wersję projektu.';
  end if;
  open_n := public.open_notes_count(new.project_id, vn);
  if open_n > 0 then
    raise exception 'Nie można zaakceptować projektu: % uwag(i) czeka jeszcze na poprawkę.', open_n;
  end if;
  new.user_id := auth.uid();
  new.version_n := vn;
  new.accepted_at := now();
  new.statement := public.acceptance_statement(new.project_id, vn);
  select coalesce(p.email, ''), coalesce(p.full_name, '') into new.user_email, new.user_name
    from public.profiles p where p.id = auth.uid();
  new.user_email := coalesce(new.user_email, '');
  new.user_name := coalesce(new.user_name, '');
  return new;
end;
$$;

-- ---------- 5. Klient nie pisze po akceptacji ani przy blokadzie -------
create or replace function public.client_can_write(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_see_project(pid)
     and not exists (select 1 from public.projects p where p.id = pid and p.client_notes_locked)
     and not public.latest_accepted(pid);
$$;

drop policy if exists "note_messages: klient pisze" on public.note_messages;
create policy "note_messages: klient pisze" on public.note_messages
  for insert to authenticated
  with check (type = 'msg' and author_id = auth.uid()
              and exists (select 1 from public.notes n
                          where n.id = note_id and n.kind = 'issue'
                            and public.client_can_write(n.project_id)));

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
      and public.client_can_write(v.project_id)));

-- ---------- 6. Storage ---------------------------------------------------
-- Plik należy do zaakceptowanej wersji projektu.
create or replace function public.path_frozen(p text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.version_images vi
                   join public.project_acceptances a on a.version_id = vi.version_id
                  where vi.path = p);
$$;

-- Stolarz: zapis nowych plików; zmiana i usuwanie z wyjątkiem plików zaakceptowanych wersji.
drop policy if exists "projekty: stolarz zapisuje" on storage.objects;
drop policy if exists "projekty: stolarz dodaje" on storage.objects;
create policy "projekty: stolarz dodaje" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'projekty' and public.is_stolarz());
drop policy if exists "projekty: stolarz zmienia" on storage.objects;
create policy "projekty: stolarz zmienia" on storage.objects
  for update to authenticated
  using (bucket_id = 'projekty' and public.is_stolarz() and not public.path_frozen(name))
  with check (bucket_id = 'projekty' and public.is_stolarz() and not public.path_frozen(name));
drop policy if exists "projekty: stolarz usuwa" on storage.objects;
create policy "projekty: stolarz usuwa" on storage.objects
  for delete to authenticated
  using (bucket_id = 'projekty' and public.is_stolarz() and not public.path_frozen(name));

-- Klient usuwa plik swojej inspiracji (właściciela pliku zapisuje Storage).
do $$
declare col text;
begin
  select case when exists (select 1 from information_schema.columns
                            where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id')
              then 'owner_id = (auth.uid())::text' else 'owner = auth.uid()' end into col;
  execute 'drop policy if exists "projekty: klient usuwa swoje inspiracje" on storage.objects';
  execute format('create policy "projekty: klient usuwa swoje inspiracje" on storage.objects
    for delete to authenticated
    using (bucket_id = %L and (storage.foldername(name))[2] = %L and %s)', 'projekty', 'inspiracje', col);
end $$;

-- ---------- Uprawnienia ---------------------------------------------------
grant execute on function public.version_frozen(uuid) to authenticated;
grant execute on function public.pin_is_issue(uuid, int) to authenticated;
grant execute on function public.acceptance_statement(uuid, int) to authenticated;
grant execute on function public.open_notes_count(uuid, int) to authenticated;
grant execute on function public.client_can_write(uuid) to authenticated;
grant execute on function public.path_frozen(text) to authenticated;
