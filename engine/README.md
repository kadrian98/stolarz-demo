# Silnik obliczeniowy SmartStolarz AI

Liczy formatki korpusu z parametrów i niezależnie sprawdza wynik. Zwykły kod TypeScript: bez AI, sieci, bazy i zależności. **Nie jest podłączony do strony ani do Supabase.**

| Plik | Rola |
|---|---|
| `typy.ts` | wspólne typy, bez wzorów |
| `generator.ts` | parametry → formatki, pozycje XYZ, obrzeża, wymiar cięcia |
| `kontrola.ts` | mierzy gotowy projekt i zwraca listę błędów |
| `testy.ts` | testy |

```bash
node --experimental-strip-types engine/testy.ts
```

## Zasady

- **Brak wartości domyślnych.** Gdy brakuje parametru, generator zwraca listę braków, a nie wynik.
- **Status przechodzi na wynik.** Formatka policzona z wartości `PROPONOWANE` też ma status `PROPONOWANE`.
- **Kontrola nie używa wzorów generatora.** Odtwarza mebel z pozycji i mierzy gabaryt, przenikanie, styki i szczeliny. Nie przenoś wzorów między tymi plikami, bo ten sam błąd przeszedłby wtedy niezauważony.
- Pusta lista błędów nie jest zatwierdzeniem do produkcji.

## Co obsługuje

Jeden prostokątny korpus: wieńce między bokami albo na pełną szerokość, plecy nakładane na tył korpusu lub na cofnięte wieńce, półki ruchome, 0, 1 lub 2 fronty nakładane.

## Czego jeszcze nie obsługuje

Szuflady, przegrody, cokoły, półki stałe, fronty wpuszczane, plecy we wpuście, kilka korpusów, skosy, wiercenia i okucia. Kontrola nie ocenia nośności, okuć ani możliwości montażu.

## Parametry

`szerokosc`, `wysokosc`, `glebokosc_korpusu` (bez frontu), `gr_korpus`, `gr_front`, `gr_plecy`, `gr_obrzeza`, `cofniecie_wienca` (0, gdy plecy leżą na tylnej krawędzi boków), `odstep_frontu`, `szczelina_frontow`, `odstep_od_czola`, `luz_polki`, `cofniecie_polki`, `pomniejszenie_plecow` (na stronę), `polka_1_z`, `polka_2_z`…

Wymagane są tylko parametry potrzebne w danym układzie.
