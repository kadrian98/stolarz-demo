# SmartStolarz AI: architektura przyszłej integracji

**Status: projekt. Nic z tego dokumentu nie jest wdrożone.** Nie dodano tabel, funkcji Supabase, kluczy API ani zmian w interfejsie. Nazwy oznaczone jako proponowane mogą się zmienić.

## 1. Punkt wyjścia

- Strona statyczna bez budowania (React i htm z `vendor/`), publikowana przez Cloudflare Pages z `main`.
- Supabase: baza z regułami RLS, prywatny bucket `projekty`, role `stolarz` i `klient`.
- Jedna Edge Function, `invite-client`: logika w `handler.ts`, osobno od `index.ts`, sprawdza sesję i rolę. To dobry wzór dla nowych funkcji.
- Panel obsługuje wizualizacje i uwagi. Nie ma modelu technicznego mebla.

## 2. Subagenci Claude Code a agenci aplikacji

To dwa różne byty. Łączy je treść instrukcji, nie sposób działania.

| | Subagenci Claude Code | Agenci aplikacji |
|---|---|---|
| Cel | praca nad modułem i testowanie instrukcji | obsługa projektów stolarza |
| Gdzie działają | w sesji Claude Code | w kodzie serwerowym, przez Claude API |
| Definicja | `.claude/agents/*.md` | prompt systemowy, schemat i narzędzia w kodzie |
| Uruchamia | osoba pracująca w repozytorium | zalogowany stolarz, przyciskiem w panelu |
| Dane | pliki w repozytorium | baza i Storage, z kontrolą dostępu |
| Narzędzia | `Read`, `Grep`, `Glob`, `Write`, `Edit` | tylko funkcje napisane przez nas |
| Pytania | przekazuje je główna sesja | zapis w bazie i formularz w panelu |
| Limit poprawek | instrukcja dla głównej sesji | licznik w kodzie |
| Brak zapisu weryfikatora | lista `tools` | brak funkcji zapisu i osobne uprawnienia |
| Koszt | plan lub konto Claude Code | rozliczenie Claude API według zużycia |

**Aplikacja nie uruchamia plików z `.claude/agents/`.** Claude API nie zna nagłówka YAML ani narzędzi Claude Code. Skopiowanie pliku w całości jako promptu dałoby agentowi polecenia, których nie może wykonać („przeczytaj plik”, „zapisz w folderze”).

### Jak wykorzystać instrukcje

Każdą instrukcję trzeba podzielić:

| Część | W aplikacji |
|---|---|
| zasady merytoryczne, statusy, lista kontrolna, poziomy ważności | prompt systemowy |
| format modelu i raportu | schemat JSON i typy TypeScript |
| praca na plikach | zastępuje kod, który dołącza dane do zapytania |
| obliczenia, sumy, kolizje | silnik TypeScript |
| kolejność i limit iteracji | kod koordynujący |

Prompty produkcyjne powinny być osobnymi, wersjonowanymi plikami. Każdy wynik zapisuje wersję promptu, modelu i silnika, żeby dało się go odtworzyć. Zmiana promptu wymaga przejścia przypadków z `furniture-knowledge/test-cases/`.

## 3. Podział odpowiedzialności

> Model językowy rozumie materiały i proponuje. Silnik liczy. Człowiek decyduje.

```
Panel stolarza (Cloudflare Pages)
      │  sesja użytkownika
      ▼
Edge Function: przyjęcie zlecenia ──► baza: zlecenie, wersje, raporty
      │
      ▼
Koordynator (stan w bazie, limit 3 iteracji)
      │
      ├─► Konstruktor (Claude API) ──► parametry i układ mebla
      │                                      │
      │                                      ▼
      │                         Silnik TypeScript: formatki
      │                                      │
      ├─► Reguły kontrolne TypeScript ◄──────┤
      │                                      │
      └─► Weryfikator (Claude API) ◄─────────┘
                 ▲
                 └── oryginalne materiały i dane potwierdzone
      │
      ▼
Raport ──► decyzja stolarza
```

## 4. Silnik obliczeniowy TypeScript

Czysta biblioteka: bez sieci, bazy i modelu językowego. Te same dane zawsze dają ten sam wynik.

**Wejście:** parametry, profil stolarza i układ mebla. **Wyjście:** formatki z pozycjami, wymiary cięcia, lista braków.

Zasady:

- Brak parametru daje jawny błąd „brak danych”, nie wartość domyślną.
- Status pochodzenia przechodzi przez obliczenia: najsłabsza dana decyduje o statusie wyniku.
- Obliczenia na liczbach całkowitych (np. setne części milimetra), żeby uniknąć błędów zaokrągleń.
- Kod bez zależności od Deno i przeglądarki, by działał w Edge Function, w testach Node i ewentualnie w podglądzie 3D.

**Dwa osobne moduły.** Generator formatek i reguły kontrolne nie mogą współdzielić wzorów. Gdyby korzystały z tej samej funkcji, błąd we wzorze przeszedłby kontrolę. Kontrola powinna działać inaczej niż generator: sumować zakresy XYZ i porównywać je z gabarytem, wykrywać przenikanie i odczytywać szczeliny z pozycji.

Dla weryfikatora AI zostaje to, czego nie da się łatwo zapisać regułą: zgodność z oryginalnym materiałem, sens konstrukcji, możliwość montażu i brakujące założenia.

## 5. Claude API

- **Osobne wywołania** konstruktora i weryfikatora, bez wspólnej historii. Weryfikator dostaje oryginały i projekt, bez rozmowy z konstruktorem.
- **Wynik w ustalonym formacie.** API obsługuje wymuszenie schematu przez `output_config.format` ([dokumentacja](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). Nie wszystkie ograniczenia JSON Schema są obsługiwane, a zgodność ze schematem nie oznacza poprawnych wymiarów. Odpowiedź i tak sprawdza nasz kod.
- **Narzędzia.** Konstruktor może dostać narzędzie do przeliczenia układu w silniku. Weryfikator nie dostaje żadnego narzędzia zapisującego.
- **Materiały wejściowe.** Obrazy i PDF jako załączniki zapytania. Notatki głosowe najpierw trzeba zamienić na tekst, a sposób transkrypcji jest do wyboru.
- **Treść od klienta to dane, nie polecenia.** Musi być wyraźnie oddzielona od instrukcji. Uprawnień pilnuje kod, nie prompt.
- **Model** jest ustawieniem, nie stałą w kodzie. Wybór na podstawie wyników przypadków testowych i kosztu.

## 6. Supabase Edge Functions

- Klucz Claude API tylko jako sekret funkcji. Nigdy w `js/config.js`, repozytorium ani przeglądarce.
- Funkcja sprawdza sesję i rolę `stolarz`, a także dostęp do projektu, tak jak robi to `invite-client`.
- Istniejący nagłówek CSP nie wymaga zmiany, jeśli przeglądarka łączy się wyłącznie z Supabase.

**Limity wymuszają pracę etapami.** Według [dokumentacji Supabase](https://supabase.com/docs/guides/functions/limits) (sprawdzono 25.12.2026) funkcja ma do 2 s czasu procesora na żądanie, 256 MB pamięci i do 150 s działania w planie darmowym lub 400 s w płatnym. Cały proces z trzema poprawkami może się w tym nie zmieścić. Dlatego:

1. Panel tworzy zlecenie i od razu dostaje jego numer.
2. Każdy etap (analiza, projekt, kontrola, poprawka) to osobne, krótkie uruchomienie.
3. Stan po każdym etapie jest w bazie, więc przerwany etap można powtórzyć.
4. Powtórzenie nie może utworzyć drugiej wersji ani naliczyć iteracji dwa razy.
5. Panel odczytuje postęp z bazy.

Sposób uruchamiania etapów (kolejka, harmonogram, osobny serwer) trzeba wybrać po pomiarze czasu na przypadkach testowych.

Stany zlecenia (proponowane): `analiza`, `czeka_na_odpowiedzi`, `projektowanie`, `kontrola`, `poprawka`, `czeka_na_decyzje`, `zakonczone`, `blad`.

## 7. Dane (koncepcja, bez migracji)

| Obiekt (proponowany) | Zawartość |
|---|---|
| profil stolarza | standardy technologiczne, wersja, data potwierdzenia |
| zlecenie projektowe | powiązany projekt, stan, licznik iteracji |
| pytania i odpowiedzi | treść, odpowiedź, kto i kiedy |
| wersja modelu | JSON, numer, wersja promptu, modelu AI i silnika |
| raport kontroli | wersja modelu, wynik, lista błędów |
| decyzja | kto, kiedy, którą wersję dopuścił do produkcji |

- Wersje modelu i raporty tylko się dopisuje.
- Klient nie widzi danych technicznych. To osobny zakres od akceptacji wyglądu, która już działa w panelu. **Akceptacja klienta nie jest zgodą na produkcję.**
- Każda nowa tabela wymaga reguł RLS i testów w `tests/db/`.

## 8. Bezpieczeństwo, prywatność i koszty

- Zdjęcia pomieszczeń i szkice mogą zawierać dane osobowe. Wysyłanie ich do zewnętrznej usługi AI wymaga sprawdzenia umowy powierzenia, miejsca przetwarzania i czasu przechowywania oraz aktualizacji polityki prywatności (`js/legal.js`). Warto to skonsultować z prawnikiem.
- Przed wysłaniem trzeba usunąć zbędne dane: nazwisko, adres, telefon, metadane zdjęć.
- Potrzebne są limity: liczba zleceń na stolarza, rozmiar materiałów, miesięczny budżet, wyłącznik awaryjny.
- Koszt i zużycie zapisuje się przy każdym etapie.
- Przy obsłudze wielu stolarzy trzeba rozdzielić ich dane. Obecna baza ma rolę `stolarz`, ale nie ma podziału na firmy.

## 9. Kolejność prac

| Etap | Wynik | Warunek przejścia dalej |
|---|---|---|
| 0. Subagenci (ten etap) | instrukcje, format, przypadek testowy | instrukcje sprawdzone na prawdziwych projektach |
| 1. Wiedza | profil prawdziwego stolarza, kilka zweryfikowanych przykładów | stolarz potwierdził dane |
| 2. Silnik | generator i reguły kontrolne w TypeScript | wyniki zgodne z przykładami |
| 3. Próba z API | skrypt poza aplikacją, z limitem kosztu | jakość, czas i koszt zmierzone |
| 4. Serwer | tabele, RLS, Edge Functions | testy bazy i przerwanych etapów |
| 5. Panel | zlecenie, pytania, raport, decyzja | próba z jednym stolarzem |

Silnik jest przed API, bo daje niezależny sposób oceny odpowiedzi modelu.

## 10. Decyzje do podjęcia

1. Gdzie trzymać profile stolarzy i przykłady: repozytorium jest publiczne.
2. Czy wydzielić stronę do osobnego folderu (np. `public/`), aby Cloudflare nie publikował dokumentacji i bazy wiedzy.
3. Jak uruchamiać długie zlecenia.
4. Jaki format eksportu formatek jest potrzebny (np. program do rozkroju stolarza).
5. Kto odpowiada za zatwierdzenie projektu i jak to zapisać.
6. Budżet miesięczny na Claude API.
