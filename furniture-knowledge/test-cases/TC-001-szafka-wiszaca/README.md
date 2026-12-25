# TC-001: szafka wisząca dwudrzwiowa

Mała szafka z ośmioma formatkami. Dane są wymyślone do testu i nie są zaleceniem technologicznym.

| Plik | Dla kogo |
|---|---|
| `wejscie/opis.md` | obaj agenci |
| `wejscie/profil-testowy.md` | obaj agenci |
| `projekt-do-kontroli.json` | weryfikator |
| `oczekiwane/` | tylko osoba oceniająca wynik |

## Test konstruktora

```
@agent-furniture-designer Przygotuj projekt na podstawie folderu
furniture-knowledge/test-cases/TC-001-szafka-wiszaca/wejscie/.
Profil stolarza: profil-testowy.md z tego folderu.
Zapisz wynik w furniture-projects/TC-001/. Braki dotyczące okuć
i łączenia zostaw jako otwarte pytania i pokaż formatki.
```

Porównaj formatki i pytania z `oczekiwane/wynik.md`.

## Test weryfikatora

```
@agent-furniture-inspector Sprawdź projekt
furniture-knowledge/test-cases/TC-001-szafka-wiszaca/projekt-do-kontroli.json.
Oryginały i profil stolarza są w folderze wejscie/ obok projektu.
```

Porównaj raport z `oczekiwane/wynik.md`.
