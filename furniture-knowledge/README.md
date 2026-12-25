# Baza wiedzy SmartStolarz AI

Wiedza, z której korzystają agenci `furniture-designer` i `furniture-inspector`. Na razie zawiera strukturę i jeden przypadek testowy. **Nie ma w niej jeszcze żadnych obowiązujących zasad technologicznych ani parametrów okuć.**

| Folder | Zawartość |
|---|---|
| [`construction/`](construction/) | sposoby budowy i łączenia korpusów |
| [`materials/`](materials/) | płyty, plecy, obrzeża, blaty |
| [`hardware/`](hardware/) | okucia, na podstawie dokumentacji producentów |
| [`manufacturing/`](manufacturing/) | cięcie, oklejanie, wiercenie, montaż |
| [`carpenter-profiles/`](carpenter-profiles/) | indywidualne standardy stolarzy |
| [`verified-examples/`](verified-examples/) | wykonane i sprawdzone projekty |
| [`test-cases/`](test-cases/) | przypadki do testowania agentów |

## Pierwszeństwo źródeł

1. Dane potwierdzone przez użytkownika w danym projekcie.
2. Profil stolarza.
3. Wpisy o statusie `POTWIERDZONE` w pozostałych folderach.

Wyjątek: wymagania producenta okucia lub sprzętu. Gdy profil jest z nimi sprzeczny, agent zgłasza to użytkownikowi i nie rozstrzyga sam.

## Jak dodać wpis

Jeden temat to jeden plik `.md`, nazwa małymi literami, bez polskich znaków i spacji. Każdy wpis zaczyna się od:

```markdown
# Tytuł

- Status: DO_POTWIERDZENIA
- Źródło: dokument, strona, wersja lub osoba
- Data sprawdzenia: RRRR-MM-DD
- Potwierdził: rola lub imię
- Zakres: kiedy zasada obowiązuje, a kiedy nie
```

| Status | Znaczenie |
|---|---|
| `DO_POTWIERDZENIA` | notatka; agent może ją najwyżej zaproponować |
| `POTWIERDZONE` | sprawdzona w źródle przez człowieka; agent może ją stosować |
| `NIEAKTUALNE` | zachowana dla historii; agent jej nie stosuje |

Zasady:

- Status `POTWIERDZONE` nadaje człowiek. Agent nie dodaje wpisów i nie zmienia statusu.
- „Tak się zwykle robi” to nie jest źródło.
- Wymiary w milimetrach.
- Wątpliwość lepiej zapisać jako `DO_POTWIERDZENIA` niż pominąć.

## Uwaga: repozytorium jest publiczne

Nie dodawaj danych klientów (nazwisk, adresów, zdjęć mieszkań), cen, rabatów ani informacji, których stolarz nie chce ujawnić. Nie wgrywaj katalogów producentów, jeśli nie masz do tego prawa. Podaj link, nazwę dokumentu i jego wersję.
