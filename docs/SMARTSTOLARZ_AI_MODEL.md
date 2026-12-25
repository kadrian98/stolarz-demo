# SmartStolarz AI: format projektu mebla

Wspólny format dla `furniture-designer` (zapisuje) i `furniture-inspector` (czyta). Wersja formatu: `0.1`.

To opis formatu, nie zbiór zasad technologicznych. Nie ma tu żadnych „domyślnych” grubości, luzów ani szczelin. Pełny przykład: [`TC-001`](../furniture-knowledge/test-cases/TC-001-szafka-wiszaca/).

## Zasady ogólne

- Wymiary są w milimetrach, jako liczby (`396.5`, nie `"396,5 mm"`).
- Nieznana wartość to `null` ze statusem `BRAK`. Nigdy `0` ani wartość „na oko”.
- Każda wersja to osobny plik: `projekt-v1.json`, `projekt-v2.json`…

## Układ współrzędnych

Patrzymy na mebel od przodu.

| Oś | Kierunek | Zero |
|---|---|---|
| X | od lewej do prawej | lewa skrajna płaszczyzna mebla |
| Y | od przodu do tyłu | przednia skrajna płaszczyzna mebla (lico frontów) |
| Z | od dołu do góry | dolna skrajna płaszczyzna mebla |

Pozycja elementu to jego narożnik o najmniejszych współrzędnych X, Y, Z. Pozycje są globalne, czyli liczone od zera całego mebla, a nie korpusu.

Orientacja mówi, wzdłuż której osi leży każdy wymiar formatki. Bok stojący pionowo ma `{"dlugosc": "Z", "szerokosc": "Y", "grubosc": "X"}`. Zakres elementu w danej osi to `pozycja` do `pozycja + wymiar`. Dzięki temu kolizje sprawdza się zwykłym porównaniem zakresów.

Elementy ustawione pod kątem (np. ścianka skośna) nie mieszczą się w tym zapisie. Trzeba je opisać w `uwagi`, a kontroler oznacza ich kolizje jako `NOT_VERIFIED`.

## Status pochodzenia

`POTWIERDZONE`, `ODCZYTANE`, `OBLICZONE`, `PROPONOWANE`, `BRAK`.

- Status wyniku obliczenia nie może być lepszy niż status jego danych: z `PROPONOWANE` wychodzi `PROPONOWANE`, z `BRAK` wychodzi `BRAK`.
- Oszacowanie ze zdjęcia to zawsze `PROPONOWANE`.
- Wartość `ODCZYTANE` ze szkicu odręcznego wymaga potwierdzenia przed produkcją.

## Budowa pliku

| Pole | Zawartość |
|---|---|
| `wersja_formatu` | `"0.1"` |
| `projekt_id`, `nazwa`, `wersja` | identyfikator, nazwa, numer wersji (liczba) |
| `stan` | `ROBOCZY` albo `DO_KONTROLI`; model nie ma stanu „zatwierdzony” |
| `profil_stolarza` | identyfikator użytego profilu albo `null` |
| `zrodla` | lista materiałów: `id`, `plik`, `opis` |
| `wymiary_zewnetrzne` | `szerokosc`, `wysokosc`, `glebokosc` |
| `parametry` | wszystkie wartości, od których zależą formatki |
| `segmenty` | części mebla: `id`, `nazwa` |
| `korpusy` | `id`, `segment_id`, `nazwa`, `pozycja`, `wymiary` |
| `elementy` | lista formatek |
| `okucia` | lista okuć |
| `dane_do_rysunkow` | widoki, przekroje i wymiary do pokazania |
| `pytania` | otwarte pytania: `id`, `tresc`, `blokujace`, `wplyw` |
| `historia_zmian` | `wersja`, `opis`, `powod`, np. ID błędu z raportu |

### Parametr

```json
{
  "id": "szer_wewn",
  "nazwa": "Szerokość wewnętrzna korpusu",
  "wartosc": 764,
  "status": "OBLICZONE",
  "zrodlo": null,
  "wzor": "szerokosc - 2 * gr_korpus"
}
```

`zrodlo` jest wymagane dla `POTWIERDZONE` i `ODCZYTANE`, `wzor` dla `OBLICZONE`, uzasadnienie w `zrodlo` dla `PROPONOWANE`.

### Element (formatka)

| Pole | Opis |
|---|---|
| `id` | unikalny, np. `K1-BL-01` (korpus, skrót elementu, numer) |
| `nazwa` | po polsku, np. „Bok lewy” |
| `korpus_id` | korpus, do którego należy |
| `dlugosc`, `szerokosc`, `grubosc` | wymiar **gotowy**, po oklejeniu |
| `wymiar_ciecia` | `{"dlugosc", "szerokosc"}` albo `null`, gdy profil nie podaje, jak go liczyć |
| `ilosc` | liczba sztuk |
| `material`, `dekor` | materiał i dekor |
| `uslojenie` | `WZDLUZ_DLUGOSCI`, `WZDLUZ_SZEROKOSCI`, `BRAK_USLOJENIA` albo `null` |
| `obrzeza` | cztery krawędzie, opis niżej |
| `pozycje` | lista `{"x", "y", "z"}`, tyle wpisów, ile wynosi `ilosc` |
| `orientacja` | oś dla długości, szerokości i grubości |
| `obrobka` | lista operacji: `rodzaj`, `opis`, `status`; pusta lista oznacza „bez obróbki” |
| `pochodzenie` | status i wzór lub źródło dla pól elementu |
| `uwagi` | tekst lub `null` |

Formatki łączy się w jedną pozycję z `ilosc` większą niż 1 tylko wtedy, gdy są identyczne także pod względem obrzeży, usłojenia i obróbki. Elementy lustrzane z wierceniem to osobne pozycje.

**Obrzeża**

| Klucz | Krawędź |
|---|---|
| `dlugosc_1` | biegnie wzdłuż długości, po stronie mniejszej współrzędnej osi szerokości |
| `dlugosc_2` | biegnie wzdłuż długości, po stronie większej współrzędnej |
| `szerokosc_1` | biegnie wzdłuż szerokości, po stronie mniejszej współrzędnej osi długości |
| `szerokosc_2` | biegnie wzdłuż szerokości, po stronie większej współrzędnej |

Przykład: w boku stojącym pionowo `dlugosc_1` to krawędź przednia, a `szerokosc_1` dolna.

Wartości krawędzi:

- `{"typ": "ABS", "grubosc": 1}`: oklejona,
- `{"typ": "BEZ_OBRZEZA", "grubosc": 0}`: świadomie nieoklejona,
- `null`: nie ustalono (status `BRAK`).

### Okucie

`id`, `nazwa`, `producent`, `model`, `ilosc`, `korpus_id`, `elementy` (ID powiązanych formatek), `parametry`, `status`, `zrodlo`.

`producent`, `model` i `parametry` wypełnia się tylko na podstawie wskazania użytkownika, profilu lub karty technicznej. W innym przypadku są `null`, a okucie ma status `BRAK` i pytanie w `pytania`.
