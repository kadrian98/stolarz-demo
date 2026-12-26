// Uruchamia wszystkie testy po kolei. Przed każdą serią baza testowa jest tworzona od nowa.
//   node run.js            wszystkie serie
//   node run.js rls 07     tylko wybrane (po fragmencie nazwy)
require('./lib/env');
const { spawnSync } = require('child_process');
const path = require('path');
const { resetDb } = require('./lib/db');

// Seria = testy, które działają po kolei na tych samych danych.
const SERIES = [
  ['db/rls.js'],
  ['e2e/01-zapis.js', 'e2e/02-klienci.js', 'e2e/03-zaproszenia.js'],
  ['e2e/01-zapis.js', 'e2e/04-akceptacja.js'],
  ['e2e/01-zapis.js', 'e2e/05-firma.js'],
  ['e2e/01-zapis.js', 'e2e/06-regulamin.js'],
  ['e2e/01-zapis.js', 'e2e/07-etap1.js'],
  ['e2e/01-zapis.js', 'e2e/08-wygoda.js'],
];

(async () => {
  const only = process.argv.slice(2);
  const pick = only.length ? SERIES.filter((s) => s.some((f) => only.some((o) => f.includes(o)))) : SERIES;
  const failed = [];
  for (const series of pick) {
    await resetDb();
    for (const f of series) {
      console.log('\n=== ' + f);
      const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', path.join(__dirname, f)], { stdio: 'inherit', env: process.env });
      if (r.status !== 0) { failed.push(f); if (f.endsWith('01-zapis.js')) break; }
    }
  }
  console.log(failed.length ? `\nNIEUDANE: ${failed.join(', ')}` : '\nWSZYSTKIE TESTY OK');
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
