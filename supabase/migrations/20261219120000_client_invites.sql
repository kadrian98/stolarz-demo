-- =====================================================================
-- Zaproszenia klientów.
--
-- Stolarz zakłada konto klienta w panelu (funkcja invite-client).
-- Klient dostaje link, przez który ustawia hasło. Kolumna joined_at mówi,
-- czy klient już z linku skorzystał (konto potwierdzone). Panel pokazuje
-- wtedy „Konto aktywne” zamiast „Zaproszenie czeka”.
--
-- Skrypt można uruchomić ponownie bez szkody.
-- =====================================================================

alter table public.profiles
  add column if not exists joined_at timestamptz;

-- Nowe konto: profil z e-mailem i datą potwierdzenia (konta zakładane
-- w panelu Supabase z „Auto Confirm User” są potwierdzone od razu).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, joined_at)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          coalesce(new.email, ''), new.email_confirmed_at)
  on conflict (id) do update
    set email = excluded.email,
        joined_at = coalesce(public.profiles.joined_at, excluded.joined_at);
  return new;
end;
$$;

-- Klient otworzył link z zaproszenia: konto zostaje potwierdzone.
create or replace function public.handle_user_confirmed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
     set joined_at = coalesce(joined_at, new.email_confirmed_at)
   where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null)
  execute function public.handle_user_confirmed();

-- Konta, które już istnieją.
update public.profiles p
   set joined_at = u.email_confirmed_at
  from auth.users u
 where u.id = p.id and p.joined_at is null and u.email_confirmed_at is not null;
