// Uruchomienie: node --experimental-strip-types engine/testy.ts
// Dane TC-001 są wymyślone na potrzeby testu i nie są zaleceniem technologicznym.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generuj } from './generator.ts';
import { sprawdz } from './kontrola.ts';
import type { Dane, Element, Status } from './typy.ts';

const tc = new URL('../furniture-knowledge/test-cases/TC-001-szafka-wiszaca/', import.meta.url);
const wczytaj = (f: string): Element[] => JSON.parse(readFileSync(new URL(f, tc), 'utf8')).elementy;
const dane = (zmiany: Record<string, number | null> = {}, status: Record<string, Status> = {}, uklad: Partial<Dane['uklad']> = {}): Dane => {
  const w: Record<string, number | null> = {
    szerokosc: 800, wysokosc: 720, glebokosc_korpusu: 300, gr_korpus: 18, gr_front: 18, gr_plecy: 3, gr_obrzeza: 1, cofniecie_wienca: 0,
    odstep_frontu: 2, szczelina_frontow: 3, odstep_od_czola: 2, luz_polki: 1, cofniecie_polki: 20, pomniejszenie_plecow: 1, polka_1_z: 351, ...zmiany,
  };
  return {
    parametry: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, { wartosc: v, status: v === null ? 'BRAK' : status[k] ?? 'POTWIERDZONE' }])),
    uklad: { wience: 'MIEDZY_BOKAMI', liczba_frontow: 2, polki: 1, sloje_frontow: 'PIONOWO', ...uklad },
    oklejanie: { boki: ['przod', 'gora', 'dol'], wience: ['przod'], polki: ['przod'], fronty: ['lewa', 'prawa', 'gora', 'dol'] },
  };
};
const elementy = (d: Dane) => { const w = generuj(d); assert.ok(w.ok, JSON.stringify(w)); return w; };

const testy: Record<string, () => void> = {
  'TC-001: formatki zgodne z kluczem': () => {
    const pola = ['id', 'dlugosc', 'szerokosc', 'grubosc', 'wymiar_ciecia', 'uslojenie', 'obrzeza', 'pozycje', 'orientacja'] as const;
    const skrot = (l: Element[]) => l.map((e) => Object.fromEntries(pola.map((p) => [p, e[p]])));
    assert.deepEqual(skrot(elementy(dane()).elementy), skrot(wczytaj('oczekiwane/projekt-poprawny.json')));
  },
  'Kontrola: poprawny projekt bez uwag': () => assert.deepEqual(sprawdz(dane(), wczytaj('oczekiwane/projekt-poprawny.json')), []),
  'Kontrola: wykrywa błędy geometryczne z TC-001': () => {
    const b = sprawdz(dane(), wczytaj('projekt-do-kontroli.json'));
    const jest = (kat: string, el: string) => assert.ok(b.some((x) => x.kategoria === kat && x.element.includes(el)), `${kat} ${el}`);
    jest('KOLIZJE', 'K1-WD-01'); jest('POLKI', 'K1-PR-01'); jest('SZCZELINY_FRONTOW', 'K1-FP-01'); jest('USLOJENIE', 'K1-FP-01'); jest('OBRZEZA', 'K1-BP-01');
    const zle = ['K1-WD-01', 'K1-PR-01', 'K1-FL-01', 'K1-FP-01', 'K1-BP-01'];
    for (const x of b) assert.ok(zle.some((z) => x.element.includes(z)), `fałszywy alarm: ${JSON.stringify(x)}`);
  },
  'Brak parametru: lista braków zamiast wyniku': () => {
    const w = generuj(dane({ gr_plecy: null, luz_polki: null }));
    assert.ok(!w.ok); assert.deepEqual(w.braki.sort(), ['gr_plecy', 'luz_polki']);
  },
  'Propozycja przechodzi na wynik': () => {
    const { status } = elementy(dane({}, { szczelina_frontow: 'PROPONOWANE' }));
    assert.equal(status['K1-FL-01'], 'PROPONOWANE'); assert.equal(status['K1-BL-01'], 'OBLICZONE');
  },
  'Kontrola: brak parametru to NOT_VERIFIED': () => {
    const b = sprawdz(dane({ szczelina_frontow: null }), wczytaj('oczekiwane/projekt-poprawny.json'));
    assert.deepEqual(b.map((x) => x.waznosc), ['NOT_VERIFIED']);
  },
  'Wieńce cofnięte, plecy między bokami, jeden front': () => {
    const d = dane({ cofniecie_wienca: 15 }, {}, { liczba_frontow: 1, polki: 0 });
    const { elementy: e } = elementy(d);
    const x = Object.fromEntries(e.map((i) => [i.id, [i.dlugosc, i.szerokosc]]));
    // boki 300; wieńce 300-15; plecy 800-36-2 na 720-2; front 800-4 na 720-4
    assert.deepEqual(x, { 'K1-BL-01': [720, 300], 'K1-BP-01': [720, 300], 'K1-WD-01': [764, 285], 'K1-WG-01': [764, 285], 'K1-PL-01': [762, 718], 'K1-FR-01': [716, 796] });
    assert.deepEqual(sprawdz(d, e), []);
  },
  'Boki między wieńcami': () => {
    const d = dane({}, {}, { wience: 'NA_PELNA_SZEROKOSC' });
    d.oklejanie.boki = ['przod']; d.oklejanie.wience = ['przod', 'lewa', 'prawa'];
    const { elementy: e } = elementy(d);
    assert.equal(e[0].dlugosc, 684); assert.equal(e[2].dlugosc, 800); assert.equal(e[2].wymiar_ciecia!.dlugosc, 798);
    assert.deepEqual(sprawdz(d, e), []);
  },
  'Niewykonalne dane są odrzucane': () => {
    assert.ok(!generuj(dane({ szerokosc: 30 })).ok);
    assert.ok(!generuj(dane({ cofniecie_wienca: 2 })).ok);
    assert.ok(!generuj(dane({ gr_korpus: -18 })).ok);
  },
  'Losowe wymiary: generator i kontrola są zgodne; zepsuty wymiar zawsze wykryty': () => {
    let z = 7; const los = (a: number, b: number) => { z = (z * 16807) % 2147483647; return a + Math.round((z / 2147483647) * (b - a) * 2) / 2; };
    for (let i = 0; i < 2000; i++) {
      const cof = i % 3 ? los(5, 30) : 0, na = !cof && i % 2 === 0;
      const d = dane({ szerokosc: los(300, 1200), wysokosc: los(200, 2400), glebokosc_korpusu: los(250, 650), cofniecie_wienca: cof, odstep_frontu: los(1, 3), pomniejszenie_plecow: los(1, 4), polka_1_z: 80 },
        {}, { wience: na ? 'NA_PELNA_SZEROKOSC' : 'MIEDZY_BOKAMI', liczba_frontow: (i % 3) as 0 | 1 | 2 });
      const { elementy: e } = elementy(d);
      assert.deepEqual(sprawdz(d, e), [], JSON.stringify(d.parametry));
      const el = e[i % e.length], w = (['dlugosc', 'szerokosc', 'grubosc'] as const)[i % 3], delta = i % 2 ? 1 : -1;
      el[w] += delta;
      // Błąd konsekwentny: wymiar cięcia też zmieniony, więc musi go wykryć geometria.
      if (w !== 'grubosc') el.wymiar_ciecia![w] += delta;
      assert.ok(sprawdz(d, e).length, `niewykryty błąd: ${el.id} ${w} ${delta}`);
    }
  },
};

let zle = 0;
for (const [nazwa, f] of Object.entries(testy)) {
  try { f(); console.log('✓', nazwa); } catch (e) { zle++; console.error('✗', nazwa, '\n ', (e as Error).message.slice(0, 1500)); }
}
console.log(zle ? `NIEUDANE: ${zle}` : `WSZYSTKIE TESTY OK (${Object.keys(testy).length})`);
process.exit(zle ? 1 : 0);
