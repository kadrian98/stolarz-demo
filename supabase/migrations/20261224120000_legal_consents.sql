-- Regulamin i polityka prywatności.
--
-- 1. legal_consents: kto i kiedy zaakceptował regulamin („regulamin”) oraz potwierdził
--    zapoznanie się z polityką prywatności („prywatnosc”), w której wersji.
--    Wpis tworzy sam użytkownik; data i autor ustawia baza. Wpisów nie da się zmienić
--    ani usunąć z aplikacji (dowód akceptacji). Stolarz widzi wpisy wszystkich klientów.
-- 2. public_company(): dane formalne firmy do treści dokumentów, dostępne też bez
--    logowania (dokumenty muszą być dostępne przed założeniem konta). Zwraca tylko
--    dane identyfikujące firmę, bez logo i bez innych tabel.
-- Plik można uruchomić ponownie.

create table if not exists public.legal_consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  doc          text not null check (doc in ('regulamin', 'prywatnosc')),
  version      text not null check (char_length(version) between 1 and 40),
  accepted_at  timestamptz not null default now(),
  unique (user_id, doc, version)
);

create or replace function public.fill_legal_consent()
returns trigger language plpgsql as $$
begin
  new.user_id := auth.uid();
  new.accepted_at := now();
  return new;
end $$;

drop trigger if exists fill_legal_consent on public.legal_consents;
create trigger fill_legal_consent before insert on public.legal_consents
  for each row execute function public.fill_legal_consent();

alter table public.legal_consents enable row level security;

drop policy if exists "zgody: odczyt" on public.legal_consents;
create policy "zgody: odczyt" on public.legal_consents
  for select to authenticated using (user_id = auth.uid() or public.is_stolarz());

drop policy if exists "zgody: własny wpis" on public.legal_consents;
create policy "zgody: własny wpis" on public.legal_consents
  for insert to authenticated with check (user_id = auth.uid());

grant select, insert on public.legal_consents to authenticated;

create or replace function public.public_company()
returns table (name text, legal_name text, nip text, address text, email text, phone text)
language sql stable security definer set search_path = public as $$
  select c.name, c.legal_name, c.nip, c.address, c.email, c.phone
  from public.company_settings c
  limit 1
$$;

revoke all on function public.public_company() from public;
grant execute on function public.public_company() to anon, authenticated;
