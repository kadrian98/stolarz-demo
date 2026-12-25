# test-cases: przypadki testowe

Zadania ze znanym wynikiem. Służą do sprawdzania agentów po każdej zmianie ich instrukcji, a później do testów silnika i agentów w aplikacji.

**Dane w tym folderze są wymyślone na potrzeby testów.** Grubości, luzy i szczeliny nie są zaleceniami technologicznymi. Agent nie może ich używać w prawdziwych projektach.

## Przypadki

| ID | Mebel | Co sprawdza |
|---|---|---|
| [`TC-001`](TC-001-szafka-wiszaca/) | szafka wisząca dwudrzwiowa | formatki, szczeliny frontów, brakujące okucia, wykrywanie celowych błędów |

## Budowa przypadku

| Element | Zawartość | Kto może czytać |
|---|---|---|
| `README.md` | opis i polecenia | wszyscy |
| `wejscie/` | dane wejściowe i profil testowy | obaj agenci |
| `projekt-do-kontroli.json` | model z celowymi błędami | weryfikator |
| `oczekiwane/` | poprawny wynik i klucz błędów | tylko osoba oceniająca |

Agenci mają zakaz otwierania `oczekiwane/`. Jeśli agent mimo to otworzył ten folder, wynik testu jest nieważny.

## Jak dodać przypadek

1. Utwórz folder `TC-NNN-krotka-nazwa/` według tabeli powyżej.
2. Najpierw policz oczekiwany wynik ręcznie lub skryptem, dopiero potem uruchom agentów.
3. Dodaj co najmniej jedną brakującą informację, żeby sprawdzić, czy agent o nią zapyta.
4. Nie wspominaj o błędach w `wejscie/` ani w projekcie do kontroli.
5. Dopisz przypadek do tabeli.

Każdy błąd znaleziony w prawdziwym projekcie warto zamienić na nowy przypadek, po usunięciu danych klienta.
