-- Dane firmy wykonawcy (jeden wiersz).
--
-- name, logo, phone, email: to, co widzi klient w swoim panelu (zamiast słowa „stolarz”).
-- legal_name, nip, address: dane formalne do regulaminu i polityki prywatności.
-- Logo jest zapisane jako mały obrazek data:image/… (zmniejszony w przeglądarce do 256 px),
-- więc nie potrzebuje osobnego pliku w Storage ani osobnych uprawnień.
-- Czytają wszyscy zalogowani, zmienia tylko stolarz. Plik można uruchomić ponownie.

create table if not exists public.company_settings (
  id          boolean primary key default true check (id),
  name        text not null default '' check (char_length(name) <= 120),
  legal_name  text not null default '' check (char_length(legal_name) <= 200),
  nip         text not null default '' check (char_length(nip) <= 20),
  address     text not null default '' check (char_length(address) <= 300),
  email       text not null default '' check (char_length(email) <= 200),
  phone       text not null default '' check (char_length(phone) <= 40),
  logo        text check (logo is null or (char_length(logo) <= 300000 and logo like 'data:image/%')),
  updated_at  timestamptz not null default now()
);

insert into public.company_settings (id) values (true) on conflict (id) do nothing;

create or replace function public.touch_company_settings()
returns trigger language plpgsql as $$
begin
  new.id := true;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists touch_company_settings on public.company_settings;
create trigger touch_company_settings before update on public.company_settings
  for each row execute function public.touch_company_settings();

alter table public.company_settings enable row level security;

drop policy if exists "firma: odczyt" on public.company_settings;
create policy "firma: odczyt" on public.company_settings
  for select to authenticated using (true);

drop policy if exists "firma: stolarz zmienia" on public.company_settings;
create policy "firma: stolarz zmienia" on public.company_settings
  for update to authenticated using (public.is_stolarz()) with check (public.is_stolarz());

grant select, update on public.company_settings to authenticated;
