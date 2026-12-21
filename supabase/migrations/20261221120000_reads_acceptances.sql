-- =====================================================================
-- 1. Nieprzeczytane wiadomości (jak w komunikatorze).
--    note_reads: kiedy dana osoba ostatnio otworzyła wątek uwagi.
--    Wiadomość od kogoś innego, nowsza niż ta data, jest „nowa”.
--
-- 2. Akceptacja projektu przez klienta.
--    project_acceptances: kto, kiedy i którą wersję zaakceptował, z treścią
--    oświadczenia. Datę i autora ustawia baza (nie przeglądarka), a wpisu
--    nie da się z aplikacji zmienić ani usunąć. Po akceptacji najnowszej
--    wersji klient nie doda już nowych uwag (odpowiadać w wątkach może).
--
-- Skrypt można uruchomić ponownie bez szkody.
-- =====================================================================

-- ---------- 1. Odczytane wątki --------------------------------------

create table if not exists public.note_reads (
  note_id  uuid not null references public.notes (id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  read_at  timestamptz not null default now(),
  primary key (note_id, user_id)
);

create or replace function public.can_see_note(nid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.notes n where n.id = nid and public.can_see_project(n.project_id));
$$;

alter table public.note_reads enable row level security;

drop policy if exists "note_reads: swoje czyta" on public.note_reads;
create policy "note_reads: swoje czyta" on public.note_reads
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "note_reads: swoje dodaje" on public.note_reads;
create policy "note_reads: swoje dodaje" on public.note_reads
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_note(note_id));

drop policy if exists "note_reads: swoje zmienia" on public.note_reads;
create policy "note_reads: swoje zmienia" on public.note_reads
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_see_note(note_id));

-- ---------- 2. Akceptacje projektu ----------------------------------

create table if not exists public.project_acceptances (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  version_id   uuid not null references public.versions (id) on delete cascade,
  version_n    int not null default 0,
  user_id      uuid default auth.uid() references auth.users (id) on delete set null,
  user_email   text not null default '',
  user_name    text not null default '',
  statement    text not null check (char_length(statement) between 1 and 2000),
  accepted_at  timestamptz not null default now(),
  unique (version_id, user_id)
);

create index if not exists project_acceptances_project_idx on public.project_acceptances (project_id);

-- Autor, e-mail, numer wersji i data zawsze z bazy. Akceptować można tylko najnowszą wersję.
create or replace function public.fill_acceptance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare vn int; latest int;
begin
  select v.n into vn from public.versions v where v.id = new.version_id and v.project_id = new.project_id;
  if vn is null then
    raise exception 'Ta wersja nie należy do projektu.';
  end if;
  select max(v.n) into latest from public.versions v where v.project_id = new.project_id;
  if vn <> latest then
    raise exception 'Można zaakceptować tylko najnowszą wersję projektu.';
  end if;
  new.user_id := auth.uid();
  new.version_n := vn;
  new.accepted_at := now();
  select coalesce(p.email, ''), coalesce(p.full_name, '') into new.user_email, new.user_name
    from public.profiles p where p.id = auth.uid();
  new.user_email := coalesce(new.user_email, '');
  new.user_name := coalesce(new.user_name, '');
  return new;
end;
$$;

drop trigger if exists project_acceptances_fill on public.project_acceptances;
create trigger project_acceptances_fill
  before insert on public.project_acceptances
  for each row execute function public.fill_acceptance();

-- Czy najnowsza wersja projektu jest zaakceptowana.
create or replace function public.latest_accepted(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.project_acceptances a
     where a.project_id = pid
       and a.version_n = (select max(v.n) from public.versions v where v.project_id = pid)
  );
$$;

alter table public.project_acceptances enable row level security;

drop policy if exists "project_acceptances: odczyt" on public.project_acceptances;
create policy "project_acceptances: odczyt" on public.project_acceptances
  for select to authenticated
  using (public.can_see_project(project_id));

-- Akceptuje tylko klient przypisany do projektu. Zmiany i usuwania nie ma (brak reguł).
drop policy if exists "project_acceptances: klient akceptuje" on public.project_acceptances;
create policy "project_acceptances: klient akceptuje" on public.project_acceptances
  for insert to authenticated
  with check (user_id = auth.uid() and not public.is_stolarz() and public.can_see_project(project_id));

-- Klient nie dodaje nowych uwag do zaakceptowanej wersji.
drop policy if exists "notes: klient dodaje" on public.notes;
create policy "notes: klient dodaje" on public.notes
  for insert to authenticated
  with check (kind = 'issue' and created_by = auth.uid()
              and added_in is null and closed_in is null and filed = false
              and public.can_see_project(project_id)
              and not exists (select 1 from public.projects p
                              where p.id = project_id and p.client_notes_locked)
              and not public.latest_accepted(project_id));

-- ---------- Uprawnienia dla zalogowanych -----------------------------
grant select, insert, update on public.note_reads to authenticated;
grant select, insert on public.project_acceptances to authenticated;
grant execute on function public.can_see_note(uuid) to authenticated;
grant execute on function public.latest_accepted(uuid) to authenticated;
