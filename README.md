# Meble na wymiar

Na ekranie logowania i w tytule strony widać nazwę „Meble na wymiar” (bez słowa „stolarz”), bo logują się tam i stolarz, i klienci.

W nagłówku panelu jest awatar zalogowanej osoby: u klienta z imieniem i nazwiskiem w profilu to inicjały (np. „AK”), a u stolarza i u klienta bez imienia szara sylwetka. Te same inicjały są przy klientach na liście wyboru.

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
js/components.js      komponenty: edycja nazwy, pinezka, zdjęcie z pinezkami, wątek, wybór klienta
js/store.js           zapis i odczyt danych w Supabase (baza + zdjęcia w Storage)
js/invite.js          zaproszenia klientów: link dla stolarza, ekran ustawiania hasła
js/app.js             panel stolarza: lista uwag, projekty, wersje, okna
js/client.js          panel klienta: jego projekty, uwagi z pinezkami, odpowiedzi, inspiracje
js/auth.js            logowanie, sesja i rola użytkownika
js/main.js            start aplikacji
supabase/migrations/  baza danych (tabele, reguły dostępu), pliki RRRRMMDDGGMMSS_nazwa.sql
supabase/functions/   funkcja invite-client (zakładanie kont klientów)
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

## Konta klientów

Konta klientów zakłada stolarz w panelu, bez wchodzenia do Supabase. Strona nie ma rejestracji.

1. „＋ Nowy projekt” → „Klient” → „Nowy klient” (domyślnie): imię i nazwisko oraz e-mail klienta. Jeśli podobny klient (to samo nazwisko albo e-mail) jest już w bazie, pod polami pojawi się podpowiedź „To ktoś z nich?” z przyciskiem „Wybierz”, żeby nie zakładać drugiego konta.
2. Po kliknięciu „Utwórz projekt” powstaje konto z rolą `klient`, przypisane do projektu, i okno z **linkiem zaproszenia**.
3. Stolarz wysyła link klientowi sam: „Kopiuj link”, „Kopiuj wiadomość”, „Napisz e-mail” albo „Udostępnij…” (na telefonie, np. do WhatsAppa). Strona nie wysyła maili.
4. Klient otwiera link, ustawia hasło i od razu widzi swój panel. Później loguje się e-mailem i hasłem.

Inne przypadki:

- **Klient z bazy** (kolejny projekt dla tego samego klienta): „Klient z bazy” → wpisz imię, nazwisko lub e-mail, a lista podpowie pasujących klientów (bez wpisywania: ostatnio dodani). Enter wybiera pierwszy wynik. Jeśli klienta nie ma w bazie, przycisk „＋ Dodaj jako nowego klienta” przenosi wpisany tekst do formularza nowego klienta. Jeśli w „Nowy klient” poda się e-mail, który ma już aktywne konto, projekt zostanie przypisany do tego konta bez linku.
- **Klient bez konta**: „Nowy klient” bez e-maila. Projekt ma tylko dane klienta, zaprosić można później.
- **Zakładka „Klient” → „Konto klienta”**: „Zmień klienta” (ta sama wyszukiwarka), „Odłącz konto”, „＋ Nowy klient (spoza bazy)”, „Nowy link zaproszenia” (gdy klient nie ustawił jeszcze hasła) albo „Link do ustawienia nowego hasła” (gdy zapomniał hasła).

Link działa jeden raz. Wygasa po czasie ustawionym w Supabase: Authentication → Sign In / Providers → Email → „Email OTP Expiration” (w sekundach, najwięcej 86400, czyli doba). Zaproszenie zużywa się dopiero po kliknięciu „Ustaw hasło i wejdź”, więc podgląd linku w komunikatorze go nie spali. Nowy link unieważnia poprzedni.

Klient po zalogowaniu widzi „Panel klienta” (`js/client.js`): tylko swoje projekty, uwagi stolarzowi z pinezką na zdjęciu, odpowiedzi w wątkach, starsze wersje i inspiracje. Nie widzi wewnętrznych komentarzy, zadań ani danych dla stolarza.

Konto stolarza: w tabeli `profiles` ustaw `role = 'stolarz'`. Konto można też założyć ręcznie: Supabase → Authentication → Users → „Add user” (dostaje rolę `klient`).

### Funkcja zaproszeń (Supabase Edge Function)

Konto zakłada funkcja `supabase/functions/invite-client`. Tylko ona ma klucz administratora Supabase: Supabase podaje go funkcji sam, nie ma go w kodzie strony ani w repozytorium. Funkcja sprawdza, czy wywołuje ją zalogowany stolarz.

Integracja z GitHubem wdraża ją po scaleniu do `main`, bo jest wpisana w `supabase/config.toml` (`[functions.invite-client]`). Warunek: w ustawieniach integracji jest włączone „Deploy to production”. Sprawdzenie: Supabase → Edge Functions, na liście powinna być `invite-client`.

Wdrożenie ręczne (gdyby integracja jej nie wdrożyła), z folderu repozytorium:

```bash
npx supabase functions deploy invite-client --no-verify-jwt --project-ref ssgarqbxrtzqtydadutu
```

## Regulamin i polityka prywatności

- Dokumenty są pod adresem strony z `#regulamin` i `#prywatnosc`. Otwierają się bez logowania, mają przycisk „Drukuj / PDF”, a linki do nich są na ekranie logowania, przy ustawianiu hasła i w stopce panelu klienta.
- Dane firmy (administrator danych, usługodawca) wstawiają się same z „⚙ Dane firmy”. Bez nich dokument pokazuje czerwone pola „[do uzupełnienia]”.
- Przy ustawianiu hasła z zaproszenia klient musi zaznaczyć „Akceptuję Regulamin i potwierdzam zapoznanie się z Polityką prywatności”. Klient, który ma już konto, zobaczy ten sam ekran przy najbliższym logowaniu.
- Akceptacja zapisuje się w tabeli `legal_consents` (kto, który dokument, wersja, data z serwera). Wpisów nie da się zmienić ani usunąć z aplikacji. Stolarz widzi datę akceptacji w zakładce „Klient” → „Konto klienta”.
- **Zmiana dokumentów:** treść jest w `js/legal.js`. Po istotnej zmianie ustaw nową wartość `LEGAL_V` (np. datę zmiany) i `LEGAL_DATE`. Każdy klient przy następnym logowaniu zaakceptuje nową wersję.
- Treść to rzetelny wzór oparty na RODO i ustawie o świadczeniu usług drogą elektroniczną, ale **nie jest poradą prawną**. Przed udostępnieniem klientom warto, żeby przejrzał ją prawnik.

## Dane firmy i „wykonawca”

Stolarz klika w nagłówku „⚙ Dane firmy” i uzupełnia:
- **nazwę widoczną dla klientów** (np. „Meble Kowalski”) i **logo** (zmniejszane w przeglądarce do 256 px i zapisywane w bazie);
- **telefon i e-mail kontaktowy**: klient widzi je w stopce swojego panelu;
- **dane formalne** (pełna nazwa firmy, NIP, adres): trafiają do regulaminu i polityki prywatności.

Klient w swoim panelu widzi logo i nazwę firmy zamiast „Panel klienta”, a w tekstach zamiast słowa „stolarz” jest „wykonawca”. Wiadomość z zaproszeniem kończy się podpisem z nazwą firmy. Ekran logowania zostaje neutralny („Meble na wymiar”).

Dane są w tabeli `company_settings` (jeden wiersz). Czytają je wszyscy zalogowani, zmienia tylko stolarz.

## Wątek uwagi (czat)

Po kliknięciu pinezki otwiera się wątek w formie czatu:
- na górze numer i tytuł uwagi, ujęcie i wersja oraz status jako kolorowa etykieta (stolarz klika ją i wybiera: Do poprawy, Poprawiono, Zamknięte);
- pierwszy dymek to zgłoszenie klienta (czerwona ramka) albo niebieski komentarz stolarza;
- odpowiedzi to dymki: własne po prawej, drugiej strony po lewej; zdarzenia (np. „Poprawiono w wersji 2”) jako szare wpisy pośrodku;
- nad polem pisania małe przyciski: „Przesuń pinezkę”, „⬆ Wgraj poprawkę”, „Zamknij temat”, „＋ Niebieski komentarz”;
- Enter wysyła wiadomość, Shift+Enter robi nową linię.

## Nowe wiadomości i akceptacja projektu

**Nowe (nieprzeczytane):** wiadomość od drugiej strony (stolarz ↔ klient), której jeszcze nie oglądałeś, ma niebieskie oznaczenie „Nowe”. Widać je:
- na liście wątków,
- na pinezce,
- na karcie projektu,
- na zakładce „Wizualizacje”,
- w menu „Projekty”.

Otwarcie wątku oznacza go jako przeczytany, a nowe wiadomości są w nim wyróżnione. Stan odczytu zapisuje się w bazie (`note_reads`) osobno dla każdej osoby, więc działa na każdym urządzeniu. Nowe wiadomości innych osób widać po odświeżeniu strony.

**Akceptacja:** klient w swoim panelu klika „✓ Akceptuję projekt”, czyta oświadczenie i zaznacza potwierdzenie. Potem pojawia się jeszcze okienko „Na pewno akceptujesz projekt?” (nie będzie powrotu, projekt trafia do produkcji). Akceptacja zapisuje się dopiero po „Tak, akceptuję”. „Wróć” niczego nie zapisuje.
- Baza zapisuje w `project_acceptances` wersję, treść oświadczenia, konto klienta (e-mail, imię) i datę serwera.
- Wpisu nie da się z aplikacji zmienić ani usunąć. Stolarz nie może akceptować za klienta.
- Po akceptacji klient nie doda nowych uwag do tej wersji (pilnuje tego też baza), ale może odpowiadać w wątkach.
- Stolarz widzi akceptację w projekcie i na karcie projektu, a treść oświadczenia w zakładce „Klient”.
- Nowa wersja projektu wymaga nowej akceptacji.

## Baza danych i integracja z GitHubem

Supabase jest połączony z tym repozytorium. Po scaleniu pull requesta do `main` integracja wykonuje nowe pliki z `supabase/migrations/`, których jeszcze nie ma w bazie (kolejność według daty w nazwie pliku).

Nowa zmiana bazy = nowy plik w `supabase/migrations/` z późniejszą datą w nazwie. Nie zmieniaj plików, które już zostały wykonane. Wszystkie migracje w repozytorium można bezpiecznie uruchomić ponownie.

## Praca z repozytorium

Każda zmiana trafia na osobną gałąź i do `main` przez pull request.
