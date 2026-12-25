// Test zapisu danych panelu w Supabase (atrapa API + prawdziwy Postgres z RLS).
const {chromium}=require('playwright');const fs=require('fs');const {Client}=require('pg');const {install}=require('../lib/fakesb');
require('../lib/env');const {serveApp,ROOT}=require('../lib/serve');const OUT=require('path').join(__dirname,'../out/01-zapis');fs.mkdirSync(OUT,{recursive:true});
const USERS={'stolarz@test.pl':{id:'11111111-1111-1111-1111-111111111111',password:'haslo'},'anna@test.pl':{id:'22222222-2222-2222-2222-222222222222',password:'haslo'},'obcy@test.pl':{id:'33333333-3333-3333-3333-333333333333',password:'haslo'}};
const files=new Map();let fails=0;
const ok=(c,msg)=>{console.log((c?'  OK   ':'  BŁĄD ')+msg);if(!c)fails++};
const acceptLegal=async p=>{await p.waitForSelector('header, .lchk',{timeout:10000});if(await p.locator('.lchk').count()&&!(await p.locator('header').count())){await p.locator('.lchk input').check();await p.getByRole('button',{name:'Przejdź do panelu'}).click();await p.waitForSelector('header',{timeout:10000})}};
(async()=>{
 const db=new Client();await db.connect();
 const adm=new Client();await adm.connect();
 const one=async(sql,p)=>(await adm.query(sql,p)).rows;
 const b=await chromium.launch();
 async function open(email){const ctx=await b.newContext({viewport:{width:1200,height:900}});const pg=await ctx.newPage();const errs=[],log=[];
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
    await serveApp(pg);
  await install(pg,{db,users:USERS,files,log});
  module.exports.lastLog=log;await pg.goto('http://app.test/index.html');await pg.fill('#lem',email);await pg.fill('#lpw','haslo');await pg.getByRole('button',{name:'Zaloguj się'}).click();
  await acceptLegal(pg);return{pg,ctx,errs,log}}
 const toList=async pg=>{await pg.getByRole('button',{name:'Projekty'}).first().click();await pg.waitForTimeout(150);const bk=pg.getByRole('button',{name:'← Projekty'});if(await bk.count())await bk.click();await pg.waitForTimeout(150)};
 const saved=async pg=>{await pg.waitForTimeout(700);await pg.waitForFunction(()=>{const s=document.querySelector('.sv');return s&&!/Zapisywanie/.test(s.textContent)},null,{timeout:15000});const t=await pg.locator('.sv').innerText();if(/Błąd/.test(t))console.log('   >> błąd zapisu:',await pg.locator('.sv').getAttribute('title'),'\n   >> log:',(module.exports.lastLog||[]).slice(-6).join('\n           '));return t};
 const count=async t=>+(await one(`select count(*) c from public.${t}`))[0].c;

 console.log('A. Stolarz, pusta baza: dodanie przykładowych projektów');
 let {pg,ctx,errs,log}=await open('stolarz@test.pl');
 ok(await pg.getByText('Brak projektów').count()===1,'pusta lista uwag');
 await pg.getByRole('button',{name:'Projekty'}).first().click();
 await pg.getByRole('button',{name:/Dodaj przykładowe projekty/}).click();
 let st=await saved(pg);ok(st==='Zapisano','status po zapisie: '+st);
 ok(await count('projects')===3,'3 projekty w bazie');ok(await count('versions')===3,'3 wersje');ok(await count('version_images')===4,'4 zdjęcia ujęć w bazie');
 ok(await count('notes')===8,'8 uwag i komentarzy');ok(await count('note_messages')===8,'8 wiadomości');ok(await count('todos')===3,'3 zadania');
 ok(await count('inspirations')===1,'1 inspiracja');ok(await count('pins')===8,'8 pinezek');ok(files.size===5,'5 plików w Storage (4 ujęcia + inspiracja): '+files.size);
 ok(+(await one(`select quote from project_work w join projects p on p.id=w.project_id where p.name='Kuchnia Zaściankowa'`))[0].quote===48500,'wycena 48500 zapisana jako liczba');
 const listA=await pg.locator('.pgrid').innerText();await pg.screenshot({path:OUT+'/A-projekty.png'});
 await pg.reload();await pg.waitForSelector('header');await pg.getByRole('button',{name:'Projekty'}).first().click();await pg.waitForTimeout(800);
 ok(await pg.locator('.pgrid').innerText()===listA,'po przeładowaniu lista projektów taka sama (z bazy)');
 await pg.waitForFunction(()=>[...document.querySelectorAll('.pgrid img')].every(i=>i.complete),null,{timeout:8000}).catch(()=>{});
 const imgs=await pg.$$eval('.pgrid img',a=>a.map(i=>i.naturalWidth));if(imgs.some(w=>!w))console.log('   >> src:',await pg.$$eval('.pgrid img',a=>a.map(i=>i.src.slice(0,140))));ok(imgs.length===3&&imgs.every(w=>w>0),'miniatury wczytane ze Storage: '+imgs.join(','));
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));
 module.exports.state={pg,ctx,errs,log};
 // ---------------------------------------------------------------------------
 console.log('B. Stolarz: zmiany w projekcie');
 await pg.locator('.pcm',{hasText:'Kuchnia Zaściankowa'}).click();await pg.waitForTimeout(400);console.log('   >> z bazy:',await pg.evaluate(()=>createStore(sb,{isClient:false}).load().then(ps=>{const p=ps.find(x=>x.name==='Kuchnia Zaściankowa');return JSON.stringify({pins:p.versions[0].pins,n:p.notes.map(n=>[n.id,n.shot,n.from,typeof n.shot])})})));
 // odpowiedź w wątku
 await pg.locator('.pin').first().click();await pg.waitForTimeout(300);
 const ta=pg.locator('#thread textarea').first();await ta.fill('Przesunę gniazdo na 15 cm.');await pg.locator('#thread').getByRole('button',{name:'Wyślij'}).first().click();
 // status poprawiono
 await pg.locator('#thread .tc-smb').click();await pg.locator('#thread .tc-sml button',{hasText:'Poprawiono'}).click();
 // nazwa projektu, dane klienta, wycena, zadanie
 await pg.locator('.seg button',{hasText:'Dla stolarza'}).first().click();await pg.locator('.fld',{hasText:'Wycena całkowita'}).locator('input').fill('51000');
 await pg.locator('.seg button',{hasText:'To-do'}).first().click();await pg.getByPlaceholder('Dodaj zadanie…').fill('Zamówić zawiasy');await pg.keyboard.press('Enter');
 await pg.locator('.seg button',{hasText:'Wizualizacje'}).first().click();await pg.getByLabel('Klient może dodawać uwagi').uncheck();
 st=await saved(pg);ok(st==='Zapisano','status: '+st);
 const n1=(await one(`select n.added_in,n.filed,(select count(*) from note_messages m where m.note_id=n.id) msgs from notes n join projects p on p.id=n.project_id where p.name='Kuchnia Zaściankowa' and n.no=1`))[0];
 ok(n1.added_in===1&&n1.filed===false,'uwaga 1: poprawiono w wersji 1, jeszcze nie w „Zrobione”');ok(+n1.msgs===3,'uwaga 1: 3 wiadomości (klient, odpowiedź, zdarzenie): '+n1.msgs);
 ok(+(await one(`select quote from project_work w join projects p on p.id=w.project_id where p.name='Kuchnia Zaściankowa'`))[0].quote===51000,'wycena zmieniona na 51000');
 ok((await one(`select text from todos where text='Zamówić zawiasy'`)).length===1,'nowe zadanie w bazie');
 ok((await one(`select client_notes_locked l from projects where name='Kuchnia Zaściankowa'`))[0].l===true,'blokada uwag klienta zapisana');
 // przeniesienie do Zrobione
 await pg.getByRole('button',{name:/Do zrobienia/}).first().click();await pg.getByRole('button',{name:/Przenieś poprawione/}).click();st=await saved(pg);
 ok((await one(`select filed from notes n join projects p on p.id=n.project_id where p.name='Kuchnia Zaściankowa' and n.no=1`))[0].filed===true,'uwaga 1 przeniesiona do „Zrobione” w bazie');
 // nowa wersja z innym zdjęciem (dopasowanie pinezek)
 await toList(pg);await pg.locator('.pcm',{hasText:'Kuchnia Zaściankowa'}).click();await pg.waitForTimeout(300);
 await pg.locator('.pin').nth(1).click();await pg.getByRole('button',{name:'⬆ Wgraj poprawkę'}).first().click();await pg.waitForTimeout(300);
 await pg.getByRole('button',{name:/Przykład: ujęcie/}).click();await pg.waitForTimeout(3500);
 const mt=await pg.locator('body').innerText();ok(/dopasowana automatycznie/.test(mt),'dopasowanie pinezek działa na zdjęciu ze Storage');
 await pg.getByRole('button',{name:/Opublikuj wersję 2/}).click();st=await saved(pg);ok(st==='Zapisano','status po nowej wersji: '+st);
 ok(+(await one(`select count(*) c from versions v join projects p on p.id=v.project_id where p.name='Kuchnia Zaściankowa'`))[0].c===2,'wersja 2 w bazie');
 ok(+(await one(`select count(*) c from pins pi join versions v on v.id=pi.version_id join projects p on p.id=v.project_id where p.name='Kuchnia Zaściankowa' and v.n=2`))[0].c===4,'4 pinezki w wersji 2');
 ok([...files.keys()].some(k=>/\/v2\/ujecie-1-/.test(k)),'zdjęcie wersji 2 w Storage');
 // usunięcie komentarza
 await pg.locator('.pin').nth(2).click();await pg.waitForTimeout(200);const delB=pg.getByRole('button',{name:'Usuń komentarz'});
 if(await delB.count()){await delB.click();st=await saved(pg);ok(+(await one(`select count(*) c from notes n join projects p on p.id=n.project_id where p.name='Kuchnia Zaściankowa'`))[0].c===3,'komentarz usunięty z bazy (zostały 3 uwagi)')}
 else ok(false,'nie znaleziono przycisku „Usuń komentarz”');
 await pg.reload();await pg.waitForSelector('header');await pg.waitForTimeout(800);
 ok(await pg.getByRole('button',{name:/Zrobione \(1\)/}).count()===1,'po przeładowaniu: „Zrobione (1)”');
 await pg.screenshot({path:OUT+'/B-po-przeladowaniu.png'});
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));
 if(log.some(l=>/BŁĄD/.test(l)))console.log('   log:',log.filter(l=>/BŁĄD/.test(l)).join('\n   '));
 await ctx.close();
 // ---------------------------------------------------------------------------
 const pid=(await one(`select id from projects where name='Kuchnia Pustułki'`))[0].id;
 console.log('D. Obcy klient i błąd zapisu');
 ({pg,ctx,errs,log}=await open('obcy@test.pl'));await pg.waitForTimeout(500);
 ok(await pg.getByText('Twój projekt jest w przygotowaniu').count()===1,'obcy klient nie widzi żadnego projektu');await ctx.close();
 ({pg,ctx,errs,log}=await open('stolarz@test.pl'));await pg.getByRole('button',{name:'Projekty'}).first().click();await pg.locator('.pcm',{hasText:'Kuchnia Pustułki'}).click();
 await pg.route('**/rest/v1/projects**',r=>r.abort('failed'));
 await pg.locator('h1 + button, .bar button[aria-label*="nazw"], .bar .edit, .bar [title*="nazw"]').first().click().catch(()=>{});
 await pg.getByLabel('Klient może dodawać uwagi').uncheck();await pg.waitForTimeout(1500);
 ok(/Błąd zapisu/.test(await pg.locator('.sv').innerText()),'bez połączenia: „Błąd zapisu”');
 await pg.unroute('**/rest/v1/projects**');await pg.getByRole('button',{name:'Spróbuj ponownie'}).click();st=await saved(pg);
 ok(st==='Zapisano','po „Spróbuj ponownie”: '+st);ok((await one(`select client_notes_locked l from projects where id=$1`,[pid]))[0].l===true,'zmiana zapisana po ponowieniu');
 await ctx.close();
 console.log(fails?`\nNIEUDANE: ${fails}`:'\nWSZYSTKO OK');await b.close();await db.end();await adm.end();process.exit(fails?1:0)})().catch(e=>{console.error('PRZERWANO:',e.message);process.exit(2)});
