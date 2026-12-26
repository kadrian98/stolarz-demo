// SmartStolarz AI: wspólne typy silnika. Opis pól: docs/SMARTSTOLARZ_AI_MODEL.md
// Tylko typy. Generator i kontrola nie mogą współdzielić żadnych wzorów.

export type Status = 'POTWIERDZONE' | 'ODCZYTANE' | 'OBLICZONE' | 'PROPONOWANE' | 'BRAK';
export type Parametr = { wartosc: number | null; status: Status };
export type Os = 'X' | 'Y' | 'Z';
export type Krawedz = { typ: string; grubosc: number };
export type Uslojenie = 'WZDLUZ_DLUGOSCI' | 'WZDLUZ_SZEROKOSCI' | 'BRAK_USLOJENIA';
/** Krawędzie nazwane tak, jak widzi je stolarz. */
export type Strona = 'przod' | 'tyl' | 'gora' | 'dol' | 'lewa' | 'prawa';

/** Jeden korpus z frontem nakładanym. Wymiary w mm. */
export type Dane = {
  parametry: Record<string, Parametr>;
  uklad: {
    /** MIEDZY_BOKAMI: boki na pełną wysokość. NA_PELNA_SZEROKOSC: boki stoją między wieńcami. */
    wience: 'MIEDZY_BOKAMI' | 'NA_PELNA_SZEROKOSC';
    liczba_frontow: 0 | 1 | 2;
    polki: number;
    /** Kierunek słojów na frontach; BRAK_USLOJENIA dla płyty jednolitej. */
    sloje_frontow: 'PIONOWO' | 'POZIOMO' | 'BRAK_USLOJENIA';
  };
  /** Które krawędzie są oklejane. */
  oklejanie: { boki: Strona[]; wience: Strona[]; polki: Strona[]; fronty: Strona[] };
};

export type Element = {
  id: string;
  nazwa: string;
  dlugosc: number;
  szerokosc: number;
  grubosc: number;
  ilosc: number;
  wymiar_ciecia: { dlugosc: number; szerokosc: number } | null;
  uslojenie: Uslojenie | null;
  obrzeza: Record<'dlugosc_1' | 'dlugosc_2' | 'szerokosc_1' | 'szerokosc_2', Krawedz | null>;
  pozycje: { x: number; y: number; z: number }[];
  orientacja: { dlugosc: Os; szerokosc: Os; grubosc: Os };
};

export type Blad = {
  id: string;
  kategoria: string;
  element: string;
  opis: string;
  aktualna_wartosc: string | null;
  oczekiwana_wartosc: string | null;
  waznosc: 'CRITICAL' | 'ERROR' | 'WARNING' | 'INFO' | 'NOT_VERIFIED';
};
