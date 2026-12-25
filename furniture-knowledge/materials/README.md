# materials: materiały

Dane o materiałach, z których powstają formatki.

**Co tu trafia:** płyty laminowane, MDF, sklejka, HDF, blaty, obrzeża, z grubościami, formatami arkuszy, dekorami i informacją o usłojeniu.

**Co nie trafia:** ceny, stany magazynowe, preferencje jednego stolarza (`carpenter-profiles/`).

## Jak uzupełniać

Jeden plik na materiał lub serię. Użyj nagłówka z [głównego README](../README.md) i podaj:

| Pole | Uwagi |
|---|---|
| producent i nazwa handlowa | dokładnie jak w dokumentacji |
| kod dekoru | jeśli dotyczy |
| grubości | rzeczywiste i tolerancja, jeśli producent ją podaje |
| format arkusza | długość × szerokość |
| usłojenie | czy występuje i względem którego boku arkusza |
| pasujące obrzeża | typ, grubość, szerokość |
| zastosowanie | np. odporność na wilgoć według producenta |
| dokument | link, nazwa, wersja, data |

Nieznane pole oznacz jako `BRAK`. Nie przepisuj wartości z podobnego produktu.
