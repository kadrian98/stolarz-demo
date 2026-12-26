// Niezależna kontrola: nie używa wzorów generatora. Odtwarza mebel z pozycji XYZ
// i mierzy go: gabaryt, przenikanie, styki, szczeliny, obrzeża i cięcie.
import type { Blad, Dane, Element, Os, Strona } from './typy.ts';

type Zakres = Record<Os, [number, number]>;
const EPS = 0.005;
const rowne = (a: number, b: number) => Math.abs(a - b) < EPS;
const n = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');

export function sprawdz(d: Dane, elementy: Element[]): Blad[] {
  const bledy: Blad[] = [];
  const zglos = (waznosc: Blad['waznosc'], kategoria: string, element: string, opis: string, jest: string | null = null, ma: string | null = null) =>
    bledy.push({ id: `S-${String(bledy.length + 1).padStart(3, '0')}`, kategoria, element, opis, aktualna_wartosc: jest, oczekiwana_wartosc: ma, waznosc });

  const par = (nazwa: string): number | null => {
    const x = d.parametry[nazwa];
    return x && x.status !== 'BRAK' ? x.wartosc : null;
  };
  const porownaj = (kategoria: string, element: string, opis: string, jest: number, parametr: string, waznosc: Blad['waznosc'] = 'ERROR') => {
    const ma = par(parametr);
    if (ma === null) zglos('NOT_VERIFIED', kategoria, element, `${opis}: brak parametru ${parametr}`, n(jest));
    else if (!rowne(jest, ma)) zglos(waznosc, kategoria, element, opis, n(jest), n(ma));
  };

  // 1. Bryły z pozycji i orientacji
  const bryly: { e: Element; r: Zakres }[] = [];
  const idy = new Set<string>();
  for (const e of elementy) {
    if (idy.has(e.id)) zglos('ERROR', 'KOMPLETNOSC', e.id, 'Powtórzony identyfikator');
    idy.add(e.id);
    if (e.pozycje.length !== e.ilosc) zglos('ERROR', 'KOMPLETNOSC', e.id, 'Liczba pozycji nie zgadza się z ilością', String(e.pozycje.length), String(e.ilosc));
    const o = e.orientacja;
    if (new Set([o.dlugosc, o.szerokosc, o.grubosc]).size !== 3) { zglos('ERROR', 'MATEMATYKA', e.id, 'Orientacja nie wskazuje trzech różnych osi'); continue; }
    for (const poz of e.pozycje) {
      const start: Record<Os, number> = { X: poz.x, Y: poz.y, Z: poz.z };
      const r = {} as Zakres;
      for (const w of ['dlugosc', 'szerokosc', 'grubosc'] as const) r[o[w]] = [start[o[w]], start[o[w]] + e[w]];
      bryly.push({ e, r });
    }
  }
  const typ = (kod: string) => bryly.filter((b) => b.e.id.split('-')[1] === kod);
  const [bl, bp, wd, wg, pl] = ['BL', 'BP', 'WD', 'WG', 'PL'].map((k) => typ(k)[0]);
  const fronty = [...typ('FL'), ...typ('FP'), ...typ('FR')].sort((a, b) => a.r.X[0] - b.r.X[0]);
  const polki = typ('PR');
  for (const [k, b] of Object.entries({ 'bok lewy': bl, 'bok prawy': bp, 'wieniec dolny': wd, 'wieniec górny': wg, plecy: pl })) if (!b) zglos('CRITICAL', 'KOMPLETNOSC', k, 'Brakuje elementu');
  if (fronty.length !== d.uklad.liczba_frontow) zglos('ERROR', 'KOMPLETNOSC', 'fronty', 'Zła liczba frontów', String(fronty.length), String(d.uklad.liczba_frontow));
  if (polki.length !== d.uklad.polki) zglos('ERROR', 'KOMPLETNOSC', 'półki', 'Zła liczba półek', String(polki.length), String(d.uklad.polki));
  if (!bl || !bp || !wd || !wg || !pl) return bledy;

  // 2. Gabaryt korpusu
  const korpus = [bl, bp, wd, wg, pl];
  const rozpietosc = (os: Os) => Math.max(...korpus.map((b) => b.r[os][1])) - Math.min(...korpus.map((b) => b.r[os][0]));
  porownaj('WYMIARY_ZEWNETRZNE', 'korpus', 'Szerokość zewnętrzna', rozpietosc('X'), 'szerokosc');
  porownaj('WYMIARY_ZEWNETRZNE', 'korpus', 'Wysokość zewnętrzna', rozpietosc('Z'), 'wysokosc');
  porownaj('WYMIARY_ZEWNETRZNE', 'korpus', 'Głębokość bez frontu', rozpietosc('Y'), 'glebokosc_korpusu');

  // Oba boki muszą zajmować ten sam zakres głębokości i wysokości.
  for (const os of ['Y', 'Z'] as Os[]) for (const k of [0, 1]) if (!rowne(bl.r[os][k], bp.r[os][k]))
    zglos('ERROR', 'WYMIARY_ZEWNETRZNE', `${bl.e.id}, ${bp.e.id}`, `Boki nie są jednakowe w osi ${os} (${k ? 'koniec' : 'początek'})`, n(bp.r[os][k]), n(bl.r[os][k]));

  // 3. Przenikanie
  for (let i = 0; i < bryly.length; i++) for (let j = i + 1; j < bryly.length; j++) {
    const a = bryly[i], b = bryly[j];
    const wsp = (['X', 'Y', 'Z'] as Os[]).map((os) => Math.min(a.r[os][1], b.r[os][1]) - Math.max(a.r[os][0], b.r[os][0]));
    if (wsp.every((v) => v > EPS)) zglos('CRITICAL', 'KOLIZJE', `${a.e.id}, ${b.e.id}`, `Elementy przenikają się na ${wsp.map(n).join(' × ')} (X × Y × Z)`);
  }

  // 4. Styk wieńców z bokami: bez szczeliny
  for (const w of [wd, wg]) {
    const pion = d.uklad.wience === 'NA_PELNA_SZEROKOSC';
    const luki: [string, number][] = pion
      ? [bl, bp].map((b) => [b.e.id, w === wd ? b.r.Z[0] - w.r.Z[1] : w.r.Z[0] - b.r.Z[1]])
      : [[bl.e.id, w.r.X[0] - bl.r.X[1]], [bp.e.id, bp.r.X[0] - w.r.X[1]]];
    for (const [bok, luka] of luki) if (luka > EPS) zglos('ERROR', 'WIENCE', w.e.id, `Szczelina między wieńcem a elementem ${bok}`, n(luka), '0');
    if (!rowne(w.r.Y[0], bl.r.Y[0])) zglos('ERROR', 'WIENCE', w.e.id, 'Przód wieńca nie jest równo z przodem boku', n(w.r.Y[0]), n(bl.r.Y[0]));
    porownaj('WIENCE', w.e.id, 'Cofnięcie wieńca względem tyłu boku', bl.r.Y[1] - w.r.Y[1], 'cofniecie_wienca');
  }

  // 5. Plecy: styk z wieńcami i pomniejszenie
  if (!rowne(pl.r.Y[0], wd.r.Y[1])) zglos('ERROR', 'PLECY', pl.e.id, 'Plecy nie przylegają do wieńców', n(pl.r.Y[0]), n(wd.r.Y[1]));
  const miedzyBokami = bl.r.Y[1] > pl.r.Y[0] + EPS;
  const [lewo, prawo] = miedzyBokami ? [bl.r.X[1], bp.r.X[0]] : [bl.r.X[0], bp.r.X[1]];
  for (const [strona, luz] of [['lewej', pl.r.X[0] - lewo], ['prawej', prawo - pl.r.X[1]], ['dołu', pl.r.Z[0] - wd.r.Z[0]], ['góry', wg.r.Z[1] - pl.r.Z[1]]] as const)
    porownaj('PLECY', pl.e.id, `Pomniejszenie pleców z ${strona}`, luz, 'pomniejszenie_plecow');

  // 6. Półki
  for (const s of polki) {
    porownaj('POLKI', s.e.id, 'Luz półki z lewej', s.r.X[0] - bl.r.X[1], 'luz_polki');
    porownaj('POLKI', s.e.id, 'Luz półki z prawej', bp.r.X[0] - s.r.X[1], 'luz_polki');
    porownaj('POLKI', s.e.id, 'Cofnięcie półki od przodu korpusu', s.r.Y[0] - bl.r.Y[0], 'cofniecie_polki');
    if (!rowne(s.r.Y[1], pl.r.Y[0])) zglos('ERROR', 'POLKI', s.e.id, 'Tył półki nie kończy się przy plecach', n(s.r.Y[1]), n(pl.r.Y[0]));
  }

  // 7. Fronty
  if (fronty.length) {
    porownaj('SZCZELINY_FRONTOW', fronty[0].e.id, 'Odstęp frontu od lewej krawędzi', fronty[0].r.X[0] - Math.min(bl.r.X[0], wd.r.X[0]), 'odstep_frontu');
    porownaj('SZCZELINY_FRONTOW', fronty.at(-1)!.e.id, 'Odstęp frontu od prawej krawędzi', Math.max(bp.r.X[1], wd.r.X[1]) - fronty.at(-1)!.r.X[1], 'odstep_frontu');
    for (const f of fronty) {
      porownaj('SZCZELINY_FRONTOW', f.e.id, 'Odstęp frontu od dołu', f.r.Z[0] - wd.r.Z[0], 'odstep_frontu');
      porownaj('SZCZELINY_FRONTOW', f.e.id, 'Odstęp frontu od góry', wg.r.Z[1] - f.r.Z[1], 'odstep_frontu');
      porownaj('SZCZELINY_FRONTOW', f.e.id, 'Odstęp frontu od czoła korpusu', bl.r.Y[0] - f.r.Y[1], 'odstep_od_czola');
      const s = d.uklad.sloje_frontow;
      const osSlojow = f.e.uslojenie === 'WZDLUZ_DLUGOSCI' ? f.e.orientacja.dlugosc : f.e.uslojenie === 'WZDLUZ_SZEROKOSCI' ? f.e.orientacja.szerokosc : null;
      const ma = s === 'PIONOWO' ? 'Z' : s === 'POZIOMO' ? 'X' : null;
      if (osSlojow !== ma) zglos('ERROR', 'USLOJENIE', f.e.id, 'Zły kierunek słojów (oś)', osSlojow ?? 'brak', ma ?? 'brak');
    }
    for (let i = 1; i < fronty.length; i++) porownaj('SZCZELINY_FRONTOW', `${fronty[i - 1].e.id}, ${fronty[i].e.id}`, 'Szczelina między frontami', fronty[i].r.X[0] - fronty[i - 1].r.X[1], 'szczelina_frontow');
  }

  // 8. Grubości, obrzeża i cięcie
  const nazwyStron: Record<Os, [Strona, Strona]> = { X: ['lewa', 'prawa'], Y: ['przod', 'tyl'], Z: ['dol', 'gora'] };
  const reguly: Record<string, [string, Strona[]]> = {
    BL: ['gr_korpus', d.oklejanie.boki], BP: ['gr_korpus', d.oklejanie.boki], WD: ['gr_korpus', d.oklejanie.wience], WG: ['gr_korpus', d.oklejanie.wience],
    PR: ['gr_korpus', d.oklejanie.polki], PL: ['gr_plecy', []], FL: ['gr_front', d.oklejanie.fronty], FP: ['gr_front', d.oklejanie.fronty], FR: ['gr_front', d.oklejanie.fronty],
  };
  for (const e of elementy) {
    const reg = reguly[e.id.split('-')[1]];
    if (!reg) { zglos('NOT_VERIFIED', 'KOMPLETNOSC', e.id, 'Nieznany rodzaj elementu'); continue; }
    porownaj('GRUBOSC_PLYT', e.id, 'Grubość płyty', e.grubosc, reg[0]);
    const k = e.obrzeza, sz = nazwyStron[e.orientacja.szerokosc], dl = nazwyStron[e.orientacja.dlugosc];
    for (const [klucz, strona] of [['dlugosc_1', sz[0]], ['dlugosc_2', sz[1]], ['szerokosc_1', dl[0]], ['szerokosc_2', dl[1]]] as const) {
      const jest = k[klucz]?.grubosc;
      if (jest === undefined) { zglos('NOT_VERIFIED', 'OBRZEZA', e.id, `Nie ustalono obrzeża: ${strona}`); continue; }
      if (reg[1].includes(strona)) porownaj('OBRZEZA', e.id, `Grubość obrzeża: ${strona}`, jest, 'gr_obrzeza');
      else if (jest > 0) zglos('ERROR', 'OBRZEZA', e.id, `Zbędne obrzeże: ${strona}`, n(jest), '0');
    }
    if (!e.wymiar_ciecia) { zglos('NOT_VERIFIED', 'MATEMATYKA', e.id, 'Brak wymiaru cięcia'); continue; }
    // Po doklejeniu obrzeży z listy płyta musi mieć wymiar gotowy.
    const poOklejeniu: [string, number, number][] = [
      ['długość', e.wymiar_ciecia.dlugosc + (k.szerokosc_1?.grubosc ?? 0) + (k.szerokosc_2?.grubosc ?? 0), e.dlugosc],
      ['szerokość', e.wymiar_ciecia.szerokosc + (k.dlugosc_1?.grubosc ?? 0) + (k.dlugosc_2?.grubosc ?? 0), e.szerokosc],
    ];
    for (const [nazwa, jest, ma] of poOklejeniu) if (!rowne(jest, ma)) zglos('ERROR', 'MATEMATYKA', e.id, `Wymiar cięcia po oklejeniu, ${nazwa}`, n(jest), n(ma));
  }
  return bledy;
}
