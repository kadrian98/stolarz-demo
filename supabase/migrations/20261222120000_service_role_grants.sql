-- Uprawnienia dla roli service_role (klucz serwerowy funkcji Edge „invite-client”).
--
-- W projekcie z wyłączoną opcją „automatically expose new tables” rola service_role,
-- tak jak authenticated, nie dostaje dostępu do nowych tabel. Funkcja zapraszania
-- klientów kończyła się wtedy komunikatem „Nie udało się sprawdzić uprawnień.”,
-- bo nie mogła odczytać roli stolarza z tabeli profiles.
-- Funkcja czyta profile (rola, e-mail, imię) i uzupełnia imię klienta, więc
-- potrzebuje tylko select i update na profiles. Plik można uruchomić ponownie.

grant usage on schema public to service_role;
grant select, update on public.profiles to service_role;
