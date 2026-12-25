// Testy reguł bazy (RLS, triggery, Storage) bez przeglądarki: każde zapytanie działa
// jako konkretna osoba (rola authenticated + jej id), tak jak przez API Supabase.
require('../lib/env');
const { Client } = require('pg');
const ST = '11111111-1111-1111-1111-111111111111', AN = '22222222-2222-2222-2222-222222222222', OB = '33333333-3333-3333-3333-333333333333';
let fails = 0;
const ok = (c, m) => { console.log((c ? '  OK   ' : '  BŁĄD ') + m); if (!c) fails++; };

(async () => {
  const c = new Client();
  await c.connect();
  c.on('notice', () => {});
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  // zapytanie jako użytkownik (uid) albo niezalogowany (null); zwraca wiersze/liczbę albo błąd
  const as = async (uid, sql, p = []) => {
    await c.query('begin');
    try {
      await c.query(uid ? 'set local role authenticated' : 'set local role anon');
      await c.query(`select set_config('request.jwt.claim.sub',$1,true)`, [uid || '']);
      const r = await c.query(sql, p);
      await c.query('commit');
      return { rows: r.rows, n: r.rowCount, err: null };
    } catch (e) { await c.query('rollback'); return { rows: [], n: 0, err: e.message }; }
  };

  // ---------- dane: projekt Anny z wersją 1, uwagą, komentarzem i plikiem ----------
  const P = (await q(`insert into projects(name) values('Test RLS') returning id`))[0].id;
  await q(`insert into project_members values($1,$2)`, [P, AN]);
  const V1 = (await q(`insert into versions(project_id,n) values($1,1) returning id`, [P]))[0].id;
  const IMG = P + '/v1/ujecie-1.jpg';
  await q(`insert into version_images values($1,1,$2)`, [V1, IMG]);
  await q(`insert into storage.objects(bucket_id,name,owner,owner_id) values('projekty',$1,$2::uuid,$3)`, [IMG, ST, ST]);
  await q(`insert into notes(project_id,no,kind,from_version,created_by) values($1,1,'issue',1,$2),($1,2,'comment',1,$3)`, [P, AN, ST]);
  const N1 = (await q(`select id from notes where project_id=$1 and no=1`, [P]))[0].id;
  await q(`insert into pins values($1,1,10,10),($1,2,20,20)`, [V1]);
  const acc = (uid, st = 'tekst z przeglądarki') => as(uid, `insert into project_acceptances(project_id,version_id,statement) values($1,$2,$3)`, [P, V1, st]);

  console.log('A. Akceptacja');
  let r = await acc(AN);
  ok(/czeka jeszcze na poprawkę/.test(r.err || ''), 'z otwartą uwagą baza odrzuca akceptację: ' + r.err);
  await q(`update notes set added_in=1 where id=$1`, [N1]);
  r = await acc(OB); ok(!!r.err, 'obcy klient nie zaakceptuje cudzego projektu');
  r = await acc(ST); ok(!!r.err, 'stolarz nie zaakceptuje za klienta');
  r = await acc(AN, 'Akceptuję pod warunkiem, że będzie taniej');
  ok(!r.err, 'klient akceptuje, gdy uwagi są poprawione ' + (r.err || ''));
  const a = (await q(`select statement, acceptance_statement(project_id, version_n) s from project_acceptances where project_id=$1`, [P]))[0];
  ok(a && a.statement === a.s && !/taniej/.test(a.statement), 'treść oświadczenia z bazy, nie z przeglądarki');
  ok(/nie oznacza jeszcze skierowania do produkcji/.test(a.statement), 'oświadczenie: akceptacja to nie produkcja');
  r = await as(AN, `update project_acceptances set statement='x' where project_id=$1`, [P]); ok(r.n === 0, 'klient nie zmieni akceptacji');
  r = await as(AN, `delete from project_acceptances where project_id=$1`, [P]); ok(r.n === 0, 'klient nie usunie akceptacji');

  console.log('B. Zaakceptowana wersja jest zamrożona (także dla stolarza)');
  r = await as(ST, `update pins set x=50 where version_id=$1 and note_no=1`, [V1]); ok(/zaakceptowana/.test(r.err || ''), 'pinezki uwagi klienta nie da się przesunąć');
  r = await as(ST, `delete from pins where version_id=$1 and note_no=1`, [V1]); ok(!!r.err, 'pinezki uwagi klienta nie da się usunąć');
  r = await as(ST, `update pins set x=55 where version_id=$1 and note_no=2`, [V1]); ok(!r.err && r.n === 1, 'pinezkę niebieskiego komentarza stolarz może przesunąć');
  r = await as(ST, `update version_images set path='inna.jpg' where version_id=$1`, [V1]); ok(!!r.err, 'zdjęcia wersji nie da się podmienić');
  r = await as(ST, `insert into version_images values($1,2,'nowe.jpg')`, [V1]); ok(!!r.err, 'do wersji nie da się dodać ujęcia');
  await q(`insert into notes(project_id,no,kind,from_version) values($1,3,'issue',1)`, [P]);
  r = await as(ST, `insert into pins values($1,3,30,30)`, [V1]); ok(!!r.err, 'do wersji nie da się dodać pinezki nowej uwagi');
  r = await as(ST, `delete from versions where id=$1`, [V1]); ok(!!r.err, 'wersji nie da się usunąć');
  r = await as(ST, `delete from projects where id=$1`, [P]); ok(!!r.err, 'projektu z akceptacją nie da się usunąć');
  ok((await q(`select count(*)::int c from project_acceptances where project_id=$1`, [P]))[0].c === 1, 'zapis akceptacji jest na miejscu');
  await c.query('begin'); await c.query(`set local app.allow_frozen_edit = 'on'`);
  ok((await c.query(`update pins set x=11 where version_id=$1 and note_no=1`, [V1])).rowCount === 1, 'awaryjnie (SQL Editor, app.allow_frozen_edit) zmiana jest możliwa');
  await c.query('rollback');
  await q(`delete from notes where project_id=$1 and no=3`, [P]);

  console.log('C. Po akceptacji i przy blokadzie klient nie pisze');
  const msg = (uid) => as(uid, `insert into note_messages(note_id,type,body,author_id) values($1,'msg','Pytanie',$2)`, [N1, uid]);
  r = await msg(AN); ok(!!r.err, 'po akceptacji klient nie odpowie w wątku');
  r = await as(AN, `insert into notes(project_id,no,kind,from_version,created_by) values($1,10,'issue',1,$2)`, [P, AN]); ok(!!r.err, 'po akceptacji klient nie doda uwagi');
  r = await msg(ST); ok(!r.err, 'stolarz pisze dalej');
  const V2 = (await q(`insert into versions(project_id,n) values($1,2) returning id`, [P]))[0].id;
  r = await msg(AN); ok(!r.err, 'nowa wersja (niezaakceptowana): klient znów odpowiada ' + (r.err || ''));
  r = await as(ST, `insert into pins values($1,1,40,40)`, [V2]); ok(!r.err, 'w nowej wersji stolarz ustawia pinezki');
  await q(`update projects set client_notes_locked=true where id=$1`, [P]);
  r = await msg(AN); ok(!!r.err, 'blokada: klient nie odpowie w wątku');
  r = await as(AN, `insert into notes(project_id,no,kind,from_version,created_by) values($1,11,'issue',2,$2)`, [P, AN]); ok(!!r.err, 'blokada: klient nie doda uwagi');
  await q(`update projects set client_notes_locked=false where id=$1`, [P]);

  console.log('D. Storage');
  const obj = (uid, sql, p) => as(uid, sql, p);
  r = await obj(ST, `delete from storage.objects where name=$1`, [IMG]); ok(r.n === 0, 'stolarz nie usunie pliku zaakceptowanej wersji');
  r = await obj(ST, `update storage.objects set name=name||'x' where name=$1`, [IMG]); ok(r.n === 0, 'stolarz nie podmieni pliku zaakceptowanej wersji');
  r = await obj(ST, `insert into storage.objects(bucket_id,name,owner_id) values('projekty',$1,$2)`, [P + '/v2/ujecie-1.jpg', ST]); ok(!r.err, 'stolarz wgrywa plik nowej wersji');
  r = await obj(ST, `delete from storage.objects where name=$1`, [P + '/v2/ujecie-1.jpg']); ok(r.n === 1, 'stolarz usuwa plik niezaakceptowanej wersji');
  const INS = P + '/inspiracje/anna.jpg', INS2 = P + '/inspiracje/stolarz.jpg';
  r = await obj(AN, `insert into storage.objects(bucket_id,name,owner_id) values('projekty',$1,$2)`, [INS, AN]); ok(!r.err, 'klient wgrywa inspirację ' + (r.err || ''));
  r = await obj(OB, `insert into storage.objects(bucket_id,name,owner_id) values('projekty',$1,$2)`, [P + '/inspiracje/obcy.jpg', OB]); ok(!!r.err, 'obcy nie wgra pliku do cudzego projektu');
  r = await obj(AN, `insert into storage.objects(bucket_id,name,owner_id) values('projekty',$1,$2)`, [P + '/v9/x.jpg', AN]); ok(!!r.err, 'klient nie wgra pliku poza inspiracje');
  await q(`insert into storage.objects(bucket_id,name,owner_id) values('projekty',$1,$2)`, [INS2, ST]);
  r = await obj(AN, `delete from storage.objects where name=$1`, [INS2]); ok(r.n === 0, 'klient nie usunie cudzej inspiracji');
  r = await obj(AN, `delete from storage.objects where name=$1`, [IMG]); ok(r.n === 0, 'klient nie usunie zdjęcia projektu');
  r = await obj(AN, `delete from storage.objects where name=$1`, [INS]); ok(r.n === 1, 'klient usuwa plik swojej inspiracji');
  r = await obj(OB, `select name from storage.objects where name like $1`, [P + '/%']); ok(r.rows.length === 0, 'obcy nie widzi plików projektu');

  console.log('E. Dostęp do danych');
  r = await as(OB, `select id from projects where id=$1`, [P]); ok(r.rows.length === 0, 'obcy nie widzi projektu');
  r = await as(OB, `select id from project_acceptances where project_id=$1`, [P]); ok(r.rows.length === 0, 'obcy nie widzi akceptacji');
  r = await as(AN, `select id from notes where project_id=$1`, [P]); ok(r.rows.length === 1, 'klient nie widzi niebieskich komentarzy stolarza');
  r = await as(AN, `select * from project_work`); ok(r.rows.length === 0, 'klient nie widzi wyceny');
  r = await as(null, `select id from projects`); ok(!!r.err || r.rows.length === 0, 'bez logowania: brak dostępu do projektów');
  r = await as(AN, `update profiles set role='stolarz' where id=$1`, [AN]); ok(r.n === 0, 'klient nie nada sobie roli stolarza');

  await c.end();
  console.log(fails ? `\nNIEUDANE: ${fails}` : '\nWSZYSTKO OK');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('PRZERWANO:', e.message); process.exit(2); });
