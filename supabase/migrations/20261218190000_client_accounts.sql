-- =====================================================================
-- Konta klientów do wyboru przy tworzeniu projektu.
--
-- Administrator zakłada konto klienta w Supabase (Authentication → Users).
-- Profil dostaje rolę „klient” i e-mail konta. Stolarz widzi listę klientów
-- (imię i e-mail) i przy tworzeniu projektu wybiera, do kogo projekt należy.
--
-- Skrypt można uruchomić ponownie bez szkody.
-- =====================================================================

alter table public.profiles
  add column if not exists email text not null default '';

-- Nowe konto: profil z e-mailem.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

-- Zmiana e-maila konta: aktualizacja profilu.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- E-maile kont, które już istnieją.
update public.profiles p
   set email = coalesce(u.email, '')
  from auth.users u
 where u.id = p.id and p.email is distinct from coalesce(u.email, '');

-- =====================================================================
-- Imię i nazwisko klienta (widoczne dla stolarza na liście) ustawisz
-- w Table Editor → profiles → kolumna full_name, albo poleceniem:
--
--   update public.profiles set full_name = 'Anna Kowalska'
--   where email = 'anna@example.com';
-- =====================================================================
