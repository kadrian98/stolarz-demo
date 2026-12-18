# Panel stolarza

Panel do obsługi uwag klienta na wizualizacjach mebli: pinezki na zdjęciach, wersje projektu, wątki, lista „Do zrobienia / Zrobione”, logowanie przez Supabase.

Wszystkie dane (projekty, uwagi, wątki, zadania, inspiracje) zapisują się w bazie Supabase, a zdjęcia w Supabase Storage (prywatny bucket `projekty`).

Strona jest statyczna (bez budowania). Cloudflare Pages publikuje ją z gałęzi `main`.

## Struktura

```
index.html            szkielet strony, dołącza style i skrypty
css/style.css         wygląd (motyw jasny i ciemny)
img/                  zdjęcia przykładowych projektów
js/config.js          adres projektu Supabase i klucz publiczny
js/utils.js           wspólne narzędzia: React + htm, formatowanie, statusy uwag
js/demo-data.js       przykładowe projekty (przycisk „Dodaj przykładowe projekty” przy pustej bazie)
js/pin-match.js       automatyczne dopasowanie pinezek do nowego zdjęcia
js/components.js      komponenty: edycja nazwy, pinezka, zdjęcie z pinezkami, wątek
js/store.js           zapis i odczyt danych w Supabase (baza + zdjęcia w Storage)
js/app.js             główny panel: lista uwag, projekty, wersje, okna
js/auth.js            logowanie, sesja i rola użytkownika
js/main.js            start aplikacji
supabase/migrations/  baza danych (tabele, reguły dostępu), pliki RRRRMMDDGGMMSS_nazwa.sql
supabase/config.toml  konfiguracja dla integracji Supabase z GitHubem
```

Skrypty to zwykłe pliki `<script src>` ładowane po kolei. Kolejność w `index.html` ma znaczenie: późniejsze pliki korzystają z tego, co zdefiniowały wcześniejsze.

## Uruchomienie na komputerze

Najlepiej przez prosty serwer lokalny, np. w folderze projektu:

```bash
python3 -m http.server 8000
```

i otwórz http://localhost:8000.

Otwarcie `index.html` podwójnym kliknięciem też działa, ale przeglądarka blokuje wtedy odczyt pikseli zdjęć z dysku, więc nie działa automatyczne dopasowanie pinezek przy wgrywaniu nowej wersji. Na stronie w Cloudflare działa normalnie.

## Jak działa zapis

- Po zalogowaniu `js/store.js` wczytuje wszystkie projekty, do których użytkownik ma dostęp (reguły RLS w bazie).
- Każda zmiana w panelu jest zapisywana ok. 0,6 s później: wysyłane są tylko różnice względem ostatniego zapisu.
- Stan zapisu widać w nagłówku: „Zapisywanie…”, „Zapisano” albo „Błąd zapisu” z przyciskiem „Spróbuj ponownie”.
- Zdjęcia trafiają do Storage pod ścieżką `<id projektu>/…`, w bazie jest tylko ścieżka pliku.
- Klient widzi tylko projekty, do których jest przypisany (tabela `project_members`), i może: dodawać uwagi (jeśli projekt nie jest zablokowany), odpowiadać w wątkach i dodawać inspiracje.

Zmiany innych osób widać po odświeżeniu strony.

## Baza danych i integracja z GitHubem

Supabase jest połączony z tym repozytorium. Po scaleniu pull requesta do `main` integracja wykonuje nowe pliki z `supabase/migrations/`, których jeszcze nie ma w bazie (kolejność według daty w nazwie pliku).

Nowa zmiana bazy = nowy plik w `supabase/migrations/` z późniejszą datą w nazwie. Nie zmieniaj plików, które już zostały wykonane. Wszystkie migracje w repozytorium można bezpiecznie uruchomić ponownie.

## Praca z repozytorium

Każda zmiana trafia na osobną gałąź i do `main` przez pull request.
