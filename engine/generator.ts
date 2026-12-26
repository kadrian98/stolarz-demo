// Generator formatek: z parametrów i układu liczy elementy, pozycje i wymiary cięcia.
// Bez wartości domyślnych: gdy brakuje parametru, zwraca listę braków zamiast wyniku.
import type { Dane, Element, Krawedz, Os, Status, Strona, Uslojenie } from './typy.ts';

export type Wynik =
  | { ok: true; elementy: Element[]; status: Record<string, Status> }
  | { ok: false; braki: string[]; bledy: string[] };

// Liczymy na liczbach całkowitych (setne części mm), żeby uniknąć błędów zaokrągleń.
const J = 100;
const mm = (v: number) => v / J;

export function generuj(d: Dane): Wynik {
  const braki = new Set<string>();
  const bledy: string[] = [];
  const uzyte = new Set<string>();
  const p = (nazwa: string): number => {
    uzyte.add(nazwa);
    const x = d.parametry[nazwa];
    if (!x || x.wartosc === null || x.status === 'BRAK') { braki.add(nazwa); return 0; }
    if (!Number.isFinite(x.wartosc) || x.wartosc < 0) { bledy.push(`${nazwa}: niedozwolona wartość ${x.wartosc}`); return 0; }
    return Math.round(x.wartosc * J);
  };
  // Najsłabsza dana decyduje o statusie wyniku.
  const elementy: Element[] = [];
  const status: Record<string, Status> = {};
  const licz = <T>(f: () => T): [T, Status] => {
    uzyte.clear();
    const w = f();
    const s = [...uzyte].map((n) => d.parametry[n]?.status ?? 'BRAK');
    return [w, s.includes('BRAK') ? 'BRAK' : s.includes('PROPONOWANE') ? 'PROPONOWANE' : 'OBLICZONE'];
  };

  type Opis = { l: number; s: number; g: number; x: number; y: number; z: number };
  const dodaj = (id: string, nazwa: string, os: [Os, Os, Os], strony: [Strona, Strona, Strona, Strona], okl: Strona[], usl: Uslojenie, f: () => Opis) => {
    const [[o, k], st] = licz(() => {
      const wym = f();
      const gr = strony.map((s) => (okl.includes(s) ? p('gr_obrzeza') : 0));
      return [wym, gr] as const;
    });
    const kr = (g: number): Krawedz => (g ? { typ: 'ABS', grubosc: mm(g) } : { typ: 'BEZ_OBRZEZA', grubosc: 0 });
    status[id] = st;
    elementy.push({
      id, nazwa, ilosc: 1,
      dlugosc: mm(o.l), szerokosc: mm(o.s), grubosc: mm(o.g),
      wymiar_ciecia: { dlugosc: mm(o.l - k[2] - k[3]), szerokosc: mm(o.s - k[0] - k[1]) },
      uslojenie: usl,
      obrzeza: { dlugosc_1: kr(k[0]), dlugosc_2: kr(k[1]), szerokosc_1: kr(k[2]), szerokosc_2: kr(k[3]) },
      pozycje: [{ x: mm(o.x), y: mm(o.y), z: mm(o.z) }],
      orientacja: { dlugosc: os[0], szerokosc: os[1], grubosc: os[2] },
    });
  };

  const { wience, liczba_frontow: nf, polki, sloje_frontow } = d.uklad;
  const miedzy = wience === 'MIEDZY_BOKAMI';
  if (![0, 1, 2].includes(nf)) bledy.push('Obsługiwane są 0, 1 lub 2 fronty.');
  if (!Number.isInteger(polki) || polki < 0) bledy.push('Liczba półek musi być liczbą całkowitą, nie mniejszą niż 0.');

  const W = () => p('szerokosc'), H = () => p('wysokosc'), g = () => p('gr_korpus');
  // Początek korpusu na osi Y: za frontem i jego odstępem.
  const Y = () => (nf ? p('gr_front') + p('odstep_od_czola') : 0);
  // glebokosc_korpusu: skrajna głębokość korpusu bez frontu. Przy cofniętych wieńcach plecy chowają się między bokami.
  const wCofnieciu = () => p('cofniecie_wienca') > 0;
  const glBoku = () => p('glebokosc_korpusu') - (wCofnieciu() ? 0 : p('gr_plecy'));
  const glWienca = () => glBoku() - p('cofniecie_wienca');

  if (!miedzy && wCofnieciu()) bledy.push('Cofnięte wieńce są obsługiwane tylko w układzie MIEDZY_BOKAMI.');
  if (wCofnieciu() && p('cofniecie_wienca') < p('gr_plecy')) bledy.push('Cofnięcie wieńca jest mniejsze niż grubość pleców.');

  const bok = (id: string, nazwa: string, prawy: boolean) =>
    dodaj(id, nazwa, ['Z', 'Y', 'X'], ['przod', 'tyl', 'dol', 'gora'], d.oklejanie.boki, 'BRAK_USLOJENIA', () => ({
      l: miedzy ? H() : H() - 2 * g(), s: glBoku(), g: g(),
      x: prawy ? W() - g() : 0, y: Y(), z: miedzy ? 0 : g(),
    }));
  bok('K1-BL-01', 'Bok lewy', false);
  bok('K1-BP-01', 'Bok prawy', true);

  const wieniec = (id: string, nazwa: string, gorny: boolean) =>
    dodaj(id, nazwa, ['X', 'Y', 'Z'], ['przod', 'tyl', 'lewa', 'prawa'], d.oklejanie.wience, 'BRAK_USLOJENIA', () => ({
      l: miedzy ? W() - 2 * g() : W(), s: glWienca(), g: g(),
      x: miedzy ? g() : 0, y: Y(), z: gorny ? H() - g() : 0,
    }));
  wieniec('K1-WD-01', 'Wieniec dolny', false);
  wieniec('K1-WG-01', 'Wieniec górny', true);

  for (let i = 1; i <= polki; i++) {
    dodaj(`K1-PR-${String(i).padStart(2, '0')}`, 'Półka ruchoma', ['X', 'Y', 'Z'], ['przod', 'tyl', 'lewa', 'prawa'], d.oklejanie.polki, 'BRAK_USLOJENIA', () => ({
      l: W() - 2 * g() - 2 * p('luz_polki'), s: glWienca() - p('cofniecie_polki'), g: g(),
      x: g() + p('luz_polki'), y: Y() + p('cofniecie_polki'), z: p(`polka_${i}_z`),
    }));
  }

  dodaj('K1-PL-01', 'Plecy', ['X', 'Z', 'Y'], ['dol', 'gora', 'lewa', 'prawa'], [], 'BRAK_USLOJENIA', () => {
    const x0 = wCofnieciu() ? g() : 0;
    return {
      l: W() - 2 * x0 - 2 * p('pomniejszenie_plecow'), s: H() - 2 * p('pomniejszenie_plecow'), g: p('gr_plecy'),
      x: x0 + p('pomniejszenie_plecow'), y: Y() + glWienca(), z: p('pomniejszenie_plecow'),
    };
  });

  for (let i = 0; i < nf; i++) {
    const szer = () => (W() - 2 * p('odstep_frontu') - (nf === 2 ? p('szczelina_frontow') : 0)) / nf;
    const [id, nazwa] = nf === 1 ? ['K1-FR-01', 'Front'] : i ? ['K1-FP-01', 'Front prawy'] : ['K1-FL-01', 'Front lewy'];
    const usl: Uslojenie = sloje_frontow === 'PIONOWO' ? 'WZDLUZ_DLUGOSCI' : sloje_frontow === 'POZIOMO' ? 'WZDLUZ_SZEROKOSCI' : 'BRAK_USLOJENIA';
    dodaj(id, nazwa, ['Z', 'X', 'Y'], ['lewa', 'prawa', 'dol', 'gora'], d.oklejanie.fronty, usl, () => ({
      l: H() - 2 * p('odstep_frontu'), s: szer(), g: p('gr_front'),
      x: p('odstep_frontu') + i * (szer() + (nf === 2 ? p('szczelina_frontow') : 0)), y: 0, z: p('odstep_frontu'),
    }));
  }

  if (!braki.size) for (const e of elementy) {
    const c = e.wymiar_ciecia!;
    if (Math.min(e.dlugosc, e.szerokosc, e.grubosc, c.dlugosc, c.szerokosc) <= 0) bledy.push(`${e.id}: wymiar nie jest dodatni`);
  }
  return braki.size || bledy.length ? { ok: false, braki: [...braki], bledy } : { ok: true, elementy, status };
}
