-- =====================================================================
-- Panel stolarza – baza danych (Supabase / PostgreSQL)
--
-- Jak użyć: Supabase → SQL Editor → New query → wklej całość → Run.
-- Skrypt można uruchomić ponownie bez szkody (niczego nie usuwa
-- ani nie dubluje).
--
-- Role:
--   stolarz – widzi i zmienia wszystko,
--   klient  – widzi tylko projekty, do których został przypisany
--             (tabela project_members), może dodawać uwagi, odpowiedzi
--             i inspiracje; nie widzi danych „Dla stolarza”, listy
--             zadań ani niebieskich komentarzy stolarza.
--
-- Konta zakładasz w Supabase: Authentication → Users → Add user.
-- Każde nowe konto dostaje rolę „klient”. Swoje konto zmień na
-- stolarza poleceniem z końca tego pliku.
-- =====================================================================

-- ---------- Profile użytkowników ------------------------------------

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  role       text not null default 'klient' check (role in ('stolarz', 'klient')),
  created_at timestamptz not null default now()
);

-- Profil zakłada się sam przy dodaniu konta w Supabase.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profile dla kont, które już istniały przed uruchomieniem skryptu.
insert into public.profiles (id, full_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', '')
from auth.users u
on conflict (id) do nothing;

-- ---------- Projekty -------------------------------------------------

create table if not exists public.projects (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  archived     boolean not null default false,
  -- dane klienta: imię i nazwisko, telefon, e-mail, adres, notatka
  client_name    text not null default '',
  client_phone   text not null default '',
  client_email   text not null default '',
  client_address text not null default '',
  client_note    text not null default '',
  next_note_no int not null default 1,   -- kolejny numer pinezki
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);

-- Zakładka „Dla stolarza”: wycena, materiały, terminy. Klient tego nie widzi.
create table if not exists public.project_work (
  project_id  uuid primary key references public.projects (id) on delete cascade,
  fronts      text not null default '',
  carcass     text not null default '',
  top         text not null default '',
  hardware    text not null default '',
  appliances  text not null default '',
  quote       numeric(12, 2),
  deposit     numeric(12, 2),
  deposit_paid boolean not null default false,
  deadline    date,
  note        text not null default ''
);

-- Którzy klienci mają dostęp do którego projektu.
create table if not exists public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (project_id, user_id)
);

-- ---------- Wersje wizualizacji i zdjęcia ----------------------------

create table if not exists public.versions (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  n          int not null,                       -- numer wersji: 1, 2, 3…
  created_at timestamptz not null default now(),
  unique (project_id, n)
);

-- Jedno zdjęcie = jedno ujęcie w danej wersji. Plik leży w Storage
-- (bucket „projekty”), tutaj jest tylko ścieżka do niego.
create table if not exists public.version_images (
  version_id uuid not null references public.versions (id) on delete cascade,
  shot       int not null,                       -- numer ujęcia: 1, 2…
  path       text not null,                      -- np. <id projektu>/v1/ujecie-1.jpg
  primary key (version_id, shot)
);

-- Położenie pinezki uwagi na zdjęciu w danej wersji (w procentach).
create table if not exists public.pins (
  version_id uuid not null references public.versions (id) on delete cascade,
  note_no    int not null,
  x          numeric(6, 3) not null check (x between 0 and 100),
  y          numeric(6, 3) not null check (y between 0 and 100),
  primary key (version_id, note_no)
);

-- ---------- Uwagi i wątki ---------------------------------------------

create table if not exists public.notes (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  no           int not null,                     -- numer na pinezce (nadaje baza)
  kind         text not null default 'issue' check (kind in ('issue', 'comment')),
  parent_no    int,                              -- komentarz przypięty do uwagi
  name         text not null default '',
  shot         int not null default 1,
  from_version int not null default 1,           -- wersja, w której dodano uwagę
  added_in     int,                              -- wersja, w której poprawiono
  closed_in    int,                              -- wersja, w której zamknięto temat
  filed        boolean not null default false,   -- przeniesiona do „Zrobione”
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  unique (project_id, no)
);

-- Wiadomości i zdarzenia w wątku uwagi.
create table if not exists public.note_messages (
  id          uuid primary key default gen_random_uuid(),
  note_id     uuid not null references public.notes (id) on delete cascade,
  type        text not null default 'msg' check (type in ('msg', 'ev')), -- ev = zmiana statusu
  author_id   uuid references auth.users (id) on delete set null default auth.uid(),
  author_name text not null default '',
  body        text not null,
  created_at  timestamptz not null default now()
);

-- ---------- Inspiracje i lista zadań ---------------------------------

create table if not exists public.inspirations (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  type        text not null check (type in ('photo', 'link')),
  path        text,                              -- zdjęcie w Storage
  url         text,                              -- link
  caption     text not null default '',
  author_id   uuid references auth.users (id) on delete set null default auth.uid(),
  author_name text not null default '',
  created_at  timestamptz not null default now(),
  check ((type = 'photo' and path is not null) or (type = 'link' and url is not null))
);

create table if not exists public.todos (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  text       text not null,
  done       boolean not null default false,
  position   int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Indeksy ---------------------------------------------------

create index if not exists versions_project_idx      on public.versions (project_id);
create index if not exists notes_project_idx         on public.notes (project_id);
create index if not exists note_messages_note_idx    on public.note_messages (note_id, created_at);
create index if not exists inspirations_project_idx  on public.inspirations (project_id);
create index if not exists todos_project_idx         on public.todos (project_id, position);
create index if not exists project_members_user_idx  on public.project_members (user_id);

-- ---------- Funkcje pomocnicze do reguł dostępu ----------------------

create or replace function public.is_stolarz()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'stolarz'
  );
$$;

create or replace function public.can_see_project(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_stolarz() or exists (
    select 1 from public.project_members
    where project_id = pid and user_id = auth.uid()
  );
$$;

-- ---------- Reguły dostępu (Row Level Security) ----------------------

alter table public.profiles        enable row level security;
alter table public.projects        enable row level security;
alter table public.project_work    enable row level security;
alter table public.project_members enable row level security;
alter table public.versions        enable row level security;
alter table public.version_images  enable row level security;
alter table public.pins            enable row level security;
alter table public.notes           enable row level security;
alter table public.note_messages   enable row level security;
alter table public.inspirations    enable row level security;
alter table public.todos           enable row level security;

-- Profile: każdy widzi swój; stolarz widzi i zmienia wszystkie.
drop policy if exists "profiles: odczyt" on public.profiles;
create policy "profiles: odczyt" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_stolarz());

drop policy if exists "profiles: stolarz zmienia" on public.profiles;
create policy "profiles: stolarz zmienia" on public.profiles
  for update to authenticated
  using (public.is_stolarz()) with check (public.is_stolarz());

-- Stolarz ma pełny dostęp do tabel projektu.
do $$
declare t text;
begin
  foreach t in array array['projects','project_work','project_members','versions',
                           'version_images','pins','notes','note_messages',
                           'inspirations','todos']
  loop
    execute format('drop policy if exists "%1$s: stolarz" on public.%1$I', t);
    execute format(
      'create policy "%1$s: stolarz" on public.%1$I for all to authenticated
         using (public.is_stolarz()) with check (public.is_stolarz())', t);
  end loop;
end $$;

-- Klient: odczyt swoich projektów.
drop policy if exists "projects: klient czyta" on public.projects;
create policy "projects: klient czyta" on public.projects
  for select to authenticated
  using (public.can_see_project(id));

drop policy if exists "project_members: klient czyta swoje" on public.project_members;
create policy "project_members: klient czyta swoje" on public.project_members
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "versions: klient czyta" on public.versions;
create policy "versions: klient czyta" on public.versions
  for select to authenticated
  using (public.can_see_project(project_id));

drop policy if exists "version_images: klient czyta" on public.version_images;
create policy "version_images: klient czyta" on public.version_images
  for select to authenticated
  using (exists (select 1 from public.versions v
                 where v.id = version_id and public.can_see_project(v.project_id)));

drop policy if exists "pins: klient czyta" on public.pins;
create policy "pins: klient czyta" on public.pins
  for select to authenticated
  using (exists (select 1 from public.versions v
                 where v.id = version_id and public.can_see_project(v.project_id)));

-- Uwagi: klient widzi uwagi (bez niebieskich komentarzy stolarza)
-- i może dodawać własne uwagi do poprawy.
drop policy if exists "notes: klient czyta" on public.notes;
create policy "notes: klient czyta" on public.notes
  for select to authenticated
  using (kind = 'issue' and public.can_see_project(project_id));

drop policy if exists "notes: klient dodaje" on public.notes;
create policy "notes: klient dodaje" on public.notes
  for insert to authenticated
  with check (kind = 'issue' and created_by = auth.uid()
              and added_in is null and closed_in is null and filed = false
              and public.can_see_project(project_id));

-- Wątki: klient czyta i odpowiada w uwagach swojego projektu.
drop policy if exists "note_messages: klient czyta" on public.note_messages;
create policy "note_messages: klient czyta" on public.note_messages
  for select to authenticated
  using (exists (select 1 from public.notes n
                 where n.id = note_id and n.kind = 'issue'
                   and public.can_see_project(n.project_id)));

drop policy if exists "note_messages: klient pisze" on public.note_messages;
create policy "note_messages: klient pisze" on public.note_messages
  for insert to authenticated
  with check (type = 'msg' and author_id = auth.uid()
              and exists (select 1 from public.notes n
                          where n.id = note_id and n.kind = 'issue'
                            and public.can_see_project(n.project_id)));

-- Inspiracje: klient czyta i dodaje; usuwa tylko swoje.
drop policy if exists "inspirations: klient czyta" on public.inspirations;
create policy "inspirations: klient czyta" on public.inspirations
  for select to authenticated
  using (public.can_see_project(project_id));

drop policy if exists "inspirations: klient dodaje" on public.inspirations;
create policy "inspirations: klient dodaje" on public.inspirations
  for insert to authenticated
  with check (author_id = auth.uid() and public.can_see_project(project_id));

drop policy if exists "inspirations: klient usuwa swoje" on public.inspirations;
create policy "inspirations: klient usuwa swoje" on public.inspirations
  for delete to authenticated
  using (author_id = auth.uid() and public.can_see_project(project_id));

-- project_work i todos: tylko stolarz (reguła wyżej), klient nie ma dostępu.

-- ---------- Numer pinezki nadawany przez bazę ------------------------
-- Gdy uwaga przychodzi bez numeru, dostaje kolejny numer w projekcie.
create or replace function public.assign_note_no()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.no is null then
    update public.projects
       set next_note_no = next_note_no + 1
     where id = new.project_id
    returning next_note_no - 1 into new.no;
  else
    update public.projects
       set next_note_no = greatest(next_note_no, new.no + 1)
     where id = new.project_id;
  end if;
  return new;
end;
$$;

drop trigger if exists notes_assign_no on public.notes;
create trigger notes_assign_no
  before insert on public.notes
  for each row execute function public.assign_note_no();

-- Podpis autora bierze się z profilu (stolarz może wpisać własny).
create or replace function public.fill_author_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.author_name, '') = '' or not public.is_stolarz() then
    select coalesce(nullif(p.full_name, ''),
                    case p.role when 'stolarz' then 'Stolarz' else 'Klient' end)
      into new.author_name
      from public.profiles p where p.id = auth.uid();
    new.author_name := coalesce(new.author_name, '');
  end if;
  return new;
end;
$$;

drop trigger if exists note_messages_author on public.note_messages;
create trigger note_messages_author
  before insert on public.note_messages
  for each row execute function public.fill_author_name();

drop trigger if exists inspirations_author on public.inspirations;
create trigger inspirations_author
  before insert on public.inspirations
  for each row execute function public.fill_author_name();

-- ---------- Zdjęcia: Storage ------------------------------------------
-- Prywatny bucket „projekty”. Ścieżka pliku zaczyna się od id projektu:
--   <id projektu>/v1/ujecie-1.jpg, <id projektu>/inspiracje/….jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('projekty', 'projekty', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "projekty: odczyt" on storage.objects;
create policy "projekty: odczyt" on storage.objects
  for select to authenticated
  using (bucket_id = 'projekty'
         and (storage.foldername(name))[1] in (
           select p.id::text from public.projects p
           where public.can_see_project(p.id)));

drop policy if exists "projekty: stolarz zapisuje" on storage.objects;
create policy "projekty: stolarz zapisuje" on storage.objects
  for all to authenticated
  using (bucket_id = 'projekty' and public.is_stolarz())
  with check (bucket_id = 'projekty' and public.is_stolarz());

drop policy if exists "projekty: klient wgrywa inspiracje" on storage.objects;
create policy "projekty: klient wgrywa inspiracje" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'projekty'
              and (storage.foldername(name))[2] = 'inspiracje'
              and (storage.foldername(name))[1] in (
                    select p.id::text from public.projects p
                    where public.can_see_project(p.id)));

-- =====================================================================
-- PO URUCHOMIENIU (osobno, ręcznie):
--
-- 1) Załóż swoje konto: Authentication → Users → Add user.
-- 2) Nadaj sobie rolę stolarza (wpisz swój e-mail):
--
--    update public.profiles set role = 'stolarz', full_name = 'Stolarz'
--    where id = (select id from auth.users where email = 'TWOJ@EMAIL.pl');
--
-- 3) Przypisz klienta do projektu (gdy projekt już będzie w bazie):
--
--    insert into public.project_members (project_id, user_id)
--    select p.id, u.id from public.projects p, auth.users u
--    where p.name = 'Kuchnia Zaściankowa' and u.email = 'klient@example.com';
-- =====================================================================
