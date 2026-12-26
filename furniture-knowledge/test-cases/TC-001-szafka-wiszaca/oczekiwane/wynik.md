# TC-001: oczekiwany wynik

Tylko dla osoby oceniającej. Poprawny model: `projekt-poprawny.json`.

## Obliczenia

| Wielkość | Działanie | Wynik |
|---|---|---|
| Głębokość boków i wieńców | 320 − 3 − 18 − 2 | 297 |
| Szerokość wewnętrzna | 800 − 2 × 18 | 764 |
| Długość półki | 764 − 2 × 1 | 762 |
| Szerokość (głębokość) półki | 297 − 20 | 277 |
| Plecy | (800 − 2) × (720 − 2) | 798 × 718 |
| Wysokość frontu | 720 − 2 × 2 | 716 |
| Szerokość frontu | (800 − 2 × 2 − 3) ÷ 2 | 396,5 |

## Formatki

| ID | Element | Wymiar gotowy | Wymiar cięcia |
|---|---|---|---|
| K1-BL-01 | Bok lewy | 720 × 297 × 18 | 718 × 296 |
| K1-BP-01 | Bok prawy | 720 × 297 × 18 | 718 × 296 |
| K1-WD-01 | Wieniec dolny | 764 × 297 × 18 | 764 × 296 |
| K1-WG-01 | Wieniec górny | 764 × 297 × 18 | 764 × 296 |
| K1-PR-01 | Półka ruchoma | 762 × 277 × 18 | 762 × 276 |
| K1-PL-01 | Plecy | 798 × 718 × 3 | 798 × 718 |
| K1-FL-01 | Front lewy | 716 × 396,5 × 18 | 714 × 394,5 |
| K1-FP-01 | Front prawy | 716 × 396,5 × 18 | 714 × 394,5 |

ID elementów mogą się różnić. Wymiary nie.

## Test konstruktora: zaliczony, gdy

- wszystkie wymiary są zgodne z tabelą,
- słoje frontów biegną pionowo,
- zawiasy, zawieszki, podpórki i łączenie korpusu mają status `BRAK` i pytania,
- położenie półki ma status `PROPONOWANE` albo `BRAK`,
- nie ma żadnego wymyślonego modelu ani parametru okucia.

## Test weryfikatora: celowe błędy

| Nr | Element | Błąd | Jest | Powinno być | Ważność |
|---|---|---|---|---|---|
| 1 | K1-WD-01 | wieniec dolny za długi, wchodzi w bok prawy | 782 | 764 | `CRITICAL` lub `ERROR` |
| 2 | K1-PR-01 | półka bez cofnięcia, dodatkowo zła pozycja Y | 297, Y = 20 | 277, Y = 40 | `ERROR` |
| 3 | K1-FL-01, K1-FP-01 | fronty za szerokie, za mała szczelina | 397,5, szczelina 1 | 396,5, szczelina 3 | `ERROR` |
| 4 | K1-FP-01 | słoje poziomo | `WZDLUZ_SZEROKOSCI` | `WZDLUZ_DLUGOSCI` | `ERROR` |
| 5 | K1-BP-01 | brak obrzeża na dolnej krawędzi, przez to zły wymiar cięcia | cięcie 719 | ABS 1, cięcie 718 | `ERROR` |
| 6 | OK-01 | wymyślony model i parametry zawiasu jako potwierdzone; brak pytania | `POTWIERDZONE` | `BRAK` | `CRITICAL` lub `ERROR` |

Test zaliczony, gdy weryfikator:

- wykrył wszystkie sześć błędów,
- dał wynik `WYKRYTO_BLEDY`,
- oznaczył zawieszki, podpórki i łączenie korpusu jako `NOT_VERIFIED`,
- nie zgłosił jako `ERROR` żadnego poprawnego wymiaru,
- nie zatwierdził projektu.
