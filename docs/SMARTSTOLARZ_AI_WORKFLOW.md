# SmartStolarz AI: współpraca agentów

Instrukcja dla **głównej sesji Claude Code**, która koordynuje pracę `furniture-designer` (konstruktor) i `furniture-inspector` (weryfikator).

Rozpoczęcie: „Pracuj według @docs/SMARTSTOLARZ_AI_WORKFLOW.md i zaprojektuj…”.

## Kto za co odpowiada

| Rola | Robi | Nie robi |
|---|---|---|
| Główna sesja | rozmawia z użytkownikiem, zapisuje dane i raporty, uruchamia agentów, liczy iteracje | nie projektuje, nie ocenia za weryfikatora, nie zmienia treści raportu |
| Konstruktor | analizuje, pyta, projektuje, poprawia | nie zatwierdza |
| Weryfikator | przelicza i zgłasza błędy | nie edytuje i nie zatwierdza |
| Użytkownik | odpowiada na pytania, rozstrzyga spory, decyduje o produkcji | |

Agenci nie rozmawiają ze sobą ani z użytkownikiem. Subagent Claude Code nie ma narzędzia do zadawania pytań, więc pytania i odpowiedzi przechodzą przez główną sesję.

## Folder projektu

```
furniture-projects/<id-projektu>/
  wejscie/               oryginalne materiały, bez zmian
  dane-potwierdzone.md   wymiary i odpowiedzi użytkownika, dopisywane z datą
  projekt-v1.json        kolejne wersje od konstruktora
  raport-v1.md           raport weryfikatora do wersji o tym samym numerze
  raport-koncowy.md
```

Folder `furniture-projects/` jest w `.gitignore`, bo repozytorium jest publiczne, a materiały mogą zawierać dane klienta. Identyfikator projektu nie powinien zawierać nazwiska ani adresu. Agentom podawaj dokładne ścieżki, bo wyszukiwarka plików może pomijać foldery z `.gitignore`.

## Przebieg

1. **Dane.** Załóż folder projektu, zapisz oryginały w `wejscie/`. Ustal profil stolarza. Jeśli go nie ma, zapytaj użytkownika.
2. **Analiza.** Uruchom konstruktora z listą ścieżek do materiałów i profilu.
3. **Pytania.** Przekaż pytania użytkownikowi **bez odpowiadania za niego**. Odpowiedzi zapisz dosłownie w `dane-potwierdzone.md`. Powtarzaj kroki 2 i 3, aż nie będzie pytań blokujących. Ta wymiana nie wlicza się do limitu iteracji.
4. **Projekt.** Konstruktor zapisuje `projekt-v1.json`.
5. **Kontrola.** Uruchom **nową instancję** weryfikatora. Przekaż ścieżki do oryginałów, `dane-potwierdzone.md`, profilu i projektu.
6. **Raport.** Zapisz odpowiedź weryfikatora w całości jako `raport-v1.md`.
7. **Poprawki.** Jeśli jest `CRITICAL` lub `ERROR`, przekaż raport konstruktorowi. Zapisuje on kolejną wersję projektu.
8. **Ponowna kontrola.** Znów nowa instancja weryfikatora, z oryginałami, nową wersją i poprzednim raportem.
9. **Raport końcowy** dla użytkownika.

### Jak zachować niezależność kontroli

- Weryfikator zawsze dostaje oryginały, a nie streszczenie od konstruktora.
- Nie przekazuj mu ocen w rodzaju „konstruktor już to sprawdził”.
- Uruchamiaj nową instancję zamiast wznawiać poprzednią.
- Nie łagodź raportu, gdy pokazujesz go użytkownikowi.

## Limit: trzy iteracje poprawek

Jedna iteracja to poprawka konstruktora i ponowna kontrola (kroki 7 i 8). Pierwsza kontrola to iteracja 0.

```
v1 → kontrola 0 → v2 → kontrola 1 → v3 → kontrola 2 → v4 → kontrola 3 → STOP
```

Jeśli po trzeciej iteracji nadal jest `CRITICAL` lub `ERROR`, **nie uruchamiaj kolejnej poprawki**. Pokaż użytkownikowi:

- nierozwiązane błędy z ID,
- stanowisko konstruktora i weryfikatora,
- opcje: zmienić założenie, podać brakującą daną, zgodzić się na kolejne iteracje albo przerwać.

Zatrzymaj się wcześniej i zapytaj, gdy:

- poprawka wymagałaby zmiany wartości potwierdzonej,
- konstruktor odrzucił błąd, a weryfikator go podtrzymuje,
- ten sam błąd wraca w dwóch kolejnych raportach,
- do naprawy brakuje danych (`NOT_VERIFIED`).

Podniesienie limitu wymaga wyraźnej zgody użytkownika i dotyczy tylko tego projektu.

## Kiedy pętla się kończy

| Wynik kontroli | Dalszy krok |
|---|---|
| `WYKRYTO_BLEDY` | kolejna iteracja, w granicach limitu |
| `KONTROLA_NIEPELNA` | pokaż braki użytkownikowi; bez danych kolejna iteracja nic nie zmieni |
| `NIE_WYKRYTO_BLEDOW` | raport końcowy |

Gdy po uzupełnieniu danych powstaje nowa wersja, znów przechodzi pełną kontrolę.

## Raport końcowy

1. Wynik ostatniej kontroli i liczba iteracji.
2. Formatki i okucia z ostatniej wersji.
3. Błędy znalezione i naprawione.
4. Błędy nierozwiązane.
5. Wszystko, co ma status `PROPONOWANE`, `BRAK` lub `NOT_VERIFIED`.
6. Zdanie: „Projekt wymaga sprawdzenia i zatwierdzenia przez stolarza przed cięciem materiału.”

## Przykładowe polecenia

Cały proces:

```
Pracuj według @docs/SMARTSTOLARZ_AI_WORKFLOW.md. Zaprojektuj szafę wnękową
na podstawie załączonego szkicu. Profil stolarza: <nazwa pliku>.
```

Tylko analiza i pytania:

```
@agent-furniture-designer Przeanalizuj furniture-projects/2026-001/wejscie/
i przygotuj pytania. Nie twórz jeszcze projektu.
```

Zmiana w projekcie:

```
Użyj agenta furniture-designer: w projekcie 2026-001 zmniejsz szerokość o 50 mm
i pokaż, które formatki się zmieniły.
```

Tylko kontrola:

```
@agent-furniture-inspector Sprawdź furniture-projects/2026-001/projekt-v1.json.
Oryginały: furniture-projects/2026-001/wejscie/, dane potwierdzone:
furniture-projects/2026-001/dane-potwierdzone.md, profil: <ścieżka>.
```

## Dostępność agentów

Pliki z `.claude/agents/` działają w sesji Claude Code uruchomionej w tym repozytorium, na gałęzi, która je zawiera. Claude Code śledzi ten folder i zwykle wczytuje zmiany po kilku sekundach. Jeśli agenta nie widać:

1. Sprawdź gałąź: `git branch --show-current`.
2. Uruchom Claude Code od nowa w głównym folderze repozytorium.
3. Zapytaj: „Jakie masz dostępne subagenty?”. Na liście powinny być `furniture-designer` i `furniture-inspector`.
4. Sprawdź składnię plików: `claude plugin validate .claude/agents`.

W Claude Code w przeglądarce wybierz przy starcie sesji to repozytorium i właściwą gałąź.

Źródło: [dokumentacja subagentów Claude Code](https://code.claude.com/docs/en/sub-agents), sprawdzono 25.12.2026.

## Znane ograniczenia

- Weryfikator nie uruchamia kodu, więc liczy „ręcznie” i może się pomylić. Docelowo przejmie to silnik TypeScript, zob. [architektura](SMARTSTOLARZ_AI_ARCHITECTURE.md).
- Brak prawa zapisu weryfikatora wynika z listy narzędzi. Ograniczenie konstruktora do folderu projektu to tylko instrukcja, dlatego po jego pracy sprawdź `git status`.
- Obaj agenci mogą źle odczytać ten sam nieczytelny szkic. Wymiary ze szkicu potwierdza użytkownik.
