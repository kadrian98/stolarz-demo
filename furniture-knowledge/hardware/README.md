# hardware: okucia

Parametry okuć: zawiasów, prowadnic, podnośników, złączy, zawieszek, nóg, drążków, systemów przesuwnych.

**Ten folder jest celowo pusty.** Parametry okuć wpisuje się wyłącznie z dokumentacji producenta. Błąd w wierceniu lub nośności niszczy formatki albo zagraża bezpieczeństwu.

## Jak uzupełniać

Jeden plik na model, np. `producent-model.md`. Użyj nagłówka z [głównego README](../README.md) i podaj:

| Pole | Uwagi |
|---|---|
| producent, model, numer katalogowy | dokładnie jak w karcie |
| karta techniczna | link, wersja, data, strona |
| zakres stosowania | grubości płyt, wymiary i masa frontu, nośność |
| wymagana przestrzeń | luzy, minimalna głębokość, zakres regulacji |
| wiercenie i frezowanie | średnica, głębokość, odległości, rozstaw |
| liczba sztuk | reguła z dokumentacji, np. zależna od wysokości i masy |
| wymagane dodatki | prowadnik, wkręty, zaślepki |

Zasady:

- Jedna wartość to jedno źródło ze stroną. Bez źródła wpisz `BRAK`.
- Nie przenoś parametrów między modelami, nawet tego samego producenta.
- Opis ze sklepu lub forum nie jest źródłem dla statusu `POTWIERDZONE`.
- Po zmianie karty technicznej sprawdź wpis i zaktualizuj datę.

Dopóki okucia nie ma w bazie, konstruktor oznacza jego parametry jako `BRAK`, a kontroler jako `NOT_VERIFIED`.
