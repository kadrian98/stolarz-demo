// Test: wybór konta klienta przez stolarza + panel klienta. Uruchamiać po e2e.js (korzysta z jego danych).
const {chromium}=require('playwright');const fs=require('fs');const {Client}=require('pg');const {install}=require('../lib/fakesb');
require('../lib/env');const {serveApp,ROOT}=require('../lib/serve');const OUT=require('path').join(__dirname,'../out/02-klienci');fs.mkdirSync(OUT,{recursive:true});
const USERS={'stolarz@test.pl':{id:'11111111-1111-1111-1111-111111111111',password:'haslo'},'anna@test.pl':{id:'22222222-2222-2222-2222-222222222222',password:'haslo'},
 'nowy@test.pl':{id:'44444444-4444-4444-4444-444444444444',password:'haslo'}};
const files=new Map();let fails=0;const ok=(c,m)=>{console.log((c?'  OK   ':'  BŁĄD ')+m);if(!c)fails++};
const acceptLegal=async p=>{await p.waitForSelector('header, .lchk',{timeout:10000});if(await p.locator('.lchk').count()&&!(await p.locator('header').count())){await p.locator('.lchk input').check();await p.getByRole('button',{name:'Przejdź do panelu'}).click();await p.waitForSelector('header',{timeout:10000})}};
(async()=>{
 const db=new Client();await db.connect();
 const adm=new Client();await adm.connect();const one=async(q,p)=>(await adm.query(q,p)).rows;
 // pliki ze Storage z poprzedniego testu nie przetrwały (pamięć) – wgraj ponownie zdjęcia z repozytorium pod istniejące ścieżki
 for(const r of await one(`select path from version_images union select path from inspirations where path is not null`))files.set(r.path,{buf:fs.readFileSync(ROOT+'/img/kuchnia-zasciankowa.jpg'),type:'image/jpeg'});
 const b=await chromium.launch();
 async function open(email,vp={width:1200,height:900}){const ctx=await b.newContext({viewport:vp});const pg=await ctx.newPage();const errs=[],log=[];
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
    await serveApp(pg);
  await install(pg,{db,users:USERS,files,log});
  await pg.goto('http://app.test/index.html');await pg.fill('#lem',email);await pg.fill('#lpw','haslo');await pg.getByRole('button',{name:'Zaloguj się'}).click();await acceptLegal(pg);await pg.waitForSelector('header',{timeout:10000});await pg.waitForTimeout(600);return{pg,ctx,errs,log}}
 const saved=async(pg,log)=>{await pg.waitForTimeout(700);await pg.waitForFunction(()=>{const s=document.querySelector('.sv');return s&&!/Zapisywanie/.test(s.textContent)},null,{timeout:15000});const t=await pg.locator('.sv').innerText();
  if(/Błąd/.test(t))console.log('   >>',await pg.locator('.sv').getAttribute('title'),'\n   >>',log.filter(l=>/BŁĄD/.test(l)).join(' | '));return t};

 console.log('E. Konta klientów w bazie');
 ok((await one(`select email from profiles where id='22222222-2222-2222-2222-222222222222'`))[0].email==='anna@test.pl','e-mail istniejącego konta uzupełniony przez migrację');
 await adm.query(`insert into auth.users(id,email) values ('44444444-4444-4444-4444-444444444444','nowy@test.pl')`);
 await adm.query(`update profiles set full_name='Piotr Nowak' where email='nowy@test.pl'`);
 const pr=(await one(`select role,email from profiles where id='44444444-4444-4444-4444-444444444444'`))[0];ok(pr.role==='klient'&&pr.email==='nowy@test.pl','nowe konto: profil z rolą klient i e-mailem');

 console.log('F. Stolarz: nowy projekt z wyborem klienta');
 let {pg,ctx,errs,log}=await open('stolarz@test.pl');
 ok(await pg.locator('header .av.blank svg').count()===1,'awatar stolarza: szara sylwetka');await pg.screenshot({path:OUT+'/F-awatar-stolarz.png',clip:{x:0,y:0,width:1280,height:90}});
 await pg.getByRole('button',{name:'Projekty'}).first().click();await pg.getByRole('button',{name:'＋ Nowy projekt'}).first().click();await pg.waitForTimeout(300);
 ok(await pg.locator('.modal .seg button.on',{hasText:'Nowy klient'}).count()===1,'domyślnie „Nowy klient”');
 ok(/Klient z bazy \(3\)/.test(await pg.locator('.modal .seg').innerText()),'przełącznik „Klient z bazy (3)”');
 // nowy klient: wpisanie e-maila, który już jest w bazie -> propozycja wyboru
 await pg.getByPlaceholder('anna@example.com').fill('nowy@test.pl');
 ok(/Ten e-mail jest już w bazie/.test(await pg.locator('.cdup').innerText())&&/Piotr Nowak/.test(await pg.locator('.cdup').innerText()),'duplikat e-maila: propozycja klienta z bazy');
 await pg.getByPlaceholder('anna@example.com').fill('');await pg.getByPlaceholder('np. Anna Kowalska').fill('kowal');
 ok(/Podobni klienci/.test(await pg.locator('.cdup').innerText())&&/Anna Kowalska/.test(await pg.locator('.cdup').innerText()),'podobne nazwisko: propozycja Anny');
 await pg.screenshot({path:OUT+'/F-nowy-klient-podobny.png'});
 await pg.getByPlaceholder('np. Anna Kowalska').fill('');ok(await pg.locator('.cdup').count()===0,'puste pola: bez propozycji');
 // klient z bazy: wyszukiwarka
 await pg.locator('.modal .seg button',{hasText:'Klient z bazy'}).click();
 ok(/Ostatnio dodani/.test(await pg.locator('.csearch').innerText())&&await pg.locator('.csearch .cpick').count()===3,'bez wpisywania: ostatnio dodani klienci');
 ok(/Piotr Nowak/.test(await pg.locator('.csearch .cpick').first().innerText()),'najnowszy klient na górze');
 await pg.locator('.csearch input').fill('xyz');ok(/Nie ma klienta „xyz”/.test(await pg.locator('.cnone').innerText()),'brak wyników: komunikat');
 await pg.locator('.csearch input').fill('nowa');ok(await pg.locator('.csearch .cpick').count()===1,'wyszukiwanie zawęża listę');
 await pg.screenshot({path:OUT+'/F-nowy-projekt.png'});
 await pg.locator('.csearch input').press('Enter');
 ok(await pg.locator('.csel .cpick.on',{hasText:'Piotr Nowak'}).count()===1,'Enter wybiera pierwszego klienta');
 await pg.getByRole('button',{name:'Zmień klienta'}).click();ok(await pg.locator('.csearch input').count()===1,'„Zmień klienta” otwiera wyszukiwarkę');
 await pg.getByRole('button',{name:'Anuluj zmianę'}).click();ok(await pg.locator('.csel',{hasText:'Piotr'}).count()===1,'anulowanie zostawia wybór');
 await pg.locator('.modal input.txt').first().fill('Garderoba Nowaków');await pg.locator('.modal input[type=file]').setInputFiles([ROOT+'/img/kuchnia-zasciankowa.jpg',ROOT+'/img/kuchnia-pustulki.jpg']);await pg.waitForSelector('.modal .pimgs .thumb:nth-child(2)');ok(await pg.getByRole('button',{name:'Użyj przykładowych zdjęć'}).count()===0,'brak przycisku przykładowych zdjęć');
 await pg.screenshot({path:OUT+'/F-nowy-projekt-wybrany.png'});
 await pg.getByRole('button',{name:'Utwórz projekt'}).click();let st=await saved(pg,log);ok(st==='Zapisano','zapis projektu: '+st);
 const gp=await one(`select p.id,p.client_name,p.client_email,(select array_agg(user_id::text) from project_members m where m.project_id=p.id) mem from projects p where name='Garderoba Nowaków'`);
 ok(gp[0]&&gp[0].mem&&gp[0].mem[0]==='44444444-4444-4444-4444-444444444444','projekt przypisany do konta Piotra (project_members)');
 ok(gp[0]&&gp[0].client_name==='Piotr Nowak'&&gp[0].client_email==='nowy@test.pl','dane klienta wypełnione z konta');
 // zakładka Klient w innym projekcie: przypisanie Anny
 await pg.getByRole('button',{name:'← Projekty'}).click();await pg.locator('.pcm',{hasText:'Kuchnia Pustułki'}).click();await pg.locator('.seg button',{hasText:'Klient'}).first().click();await pg.waitForTimeout(200);
 ok(/nie jest jeszcze przypisany/.test(await pg.locator('.panel').first().innerText()),'zakładka Klient: projekt bez konta');
 ok(/ma już projekt/.test(await pg.locator('.csearch .cpick',{hasText:'Piotr'}).innerText()),'Piotr oznaczony „ma już projekt”');
 await pg.locator('.csearch input').fill('anna');await pg.locator('.csearch .cpick',{hasText:'Anna'}).click();st=await saved(pg,log);
 ok((await one(`select count(*) c from project_members m join projects p on p.id=m.project_id where p.name='Kuchnia Pustułki' and m.user_id='22222222-2222-2222-2222-222222222222'`))[0].c==='1','Anna przypisana do Kuchni Pustułki');
 ok(/anna@test\.pl/.test(await pg.locator('.panel').first().innerText()),'zakładka Klient pokazuje konto Anny');
 await pg.screenshot({path:OUT+'/F-zakladka-klient.png'});
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('G. Panel klienta');
 ({pg,ctx,errs,log}=await open('nowy@test.pl'));
 ok(/Panel klienta/.test(await pg.locator('header').innerText()),'klient dostaje „Panel klienta”');
 ok((await pg.locator('header .av').innerText())==='PN','awatar klienta (Piotr Nowak): inicjały „PN”');await pg.screenshot({path:OUT+'/G-awatar-klient.png',clip:{x:0,y:0,width:1280,height:90}});
 ok((await pg.locator('.chero h1').innerText())==='Garderoba Nowaków','projekt otwarty od razu po zalogowaniu');
 ok(await pg.locator('.cprojs').count()===0,'jeden projekt: bez przełącznika projektów');
 ok(await pg.getByRole('button',{name:'Projekty'}).count()===0&&await pg.getByText('Dla stolarza').count()===0,'brak elementów panelu stolarza');
 await pg.screenshot({path:OUT+'/G-klient-pusty.png'});
 await pg.getByRole('button',{name:'＋ Dodaj uwagę'}).click();const box=await pg.locator('.stage img').boundingBox();await pg.mouse.click(box.x+box.width*.3,box.y+box.height*.55);
 await pg.locator('.cadd textarea').fill('Proszę o lustro na drzwiach szafy.');await pg.getByRole('button',{name:'Wyślij uwagę do wykonawcy'}).click();st=await saved(pg,log);
 ok(st==='Zapisano','uwaga klienta zapisana: '+st);
 ok(/Proszę o lustro/.test(await pg.locator('#cthread').innerText()),'po wysłaniu otwiera się wątek uwagi');
 await pg.locator('#cthread textarea').fill('Najlepiej na całą wysokość.');await pg.getByRole('button',{name:'Wyślij'}).click();st=await saved(pg,log);
 ok(/me/.test(await pg.locator('#cthread .msg').last().getAttribute('class')),'własna odpowiedź oznaczona jako „moja”');
 const nn=await one(`select n.no,(select count(*) from note_messages m where m.note_id=n.id) c,(select count(*) from pins pi join versions v on v.id=pi.version_id where v.project_id=n.project_id and pi.note_no=n.no) pins from notes n where n.project_id=$1`,[gp[0].id]);
 ok(nn.length===1&&nn[0].c==='2'&&nn[0].pins==='1','w bazie: 1 uwaga, 2 wiadomości, 1 pinezka');
 await pg.getByRole('button',{name:'← Wszystkie uwagi'}).click();ok(/Czekają na poprawkę \(1\)/i.test(await pg.locator('.panel').last().innerText()),'lista uwag: „Czekają na poprawkę (1)”');
 await pg.screenshot({path:OUT+'/G-klient-uwaga.png'});
 await pg.locator('.seg button',{hasText:'Inspiracje'}).click();await pg.getByPlaceholder(/Wklej link/).fill('pinterest.com/pin/123');await pg.getByPlaceholder(/Krótki opis/).fill('Taki uchwyt');await pg.getByRole('button',{name:'Dodaj link'}).click();
 st=await saved(pg,log);ok((await one(`select url,author_name from inspirations where project_id=$1`,[gp[0].id]))[0].url==='https://pinterest.com/pin/123','link inspiracji zapisany');
 await pg.screenshot({path:OUT+'/G-klient-inspiracje.png'});
 await pg.getByRole('button',{name:'Usuń'}).first().click();st=await saved(pg,log);ok((await one(`select count(*) c from inspirations where project_id=$1`,[gp[0].id]))[0].c==='0','klient usunął własny link');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('H. Klient z dwoma projektami i zablokowanym projektem');
 await adm.query(`update projects set client_notes_locked=true where name='Kuchnia Zaściankowa'`);
 await adm.query(`insert into project_members select id,'22222222-2222-2222-2222-222222222222' from projects where name='Kuchnia Zaściankowa' on conflict do nothing`);
 ({pg,ctx,errs,log}=await open('anna@test.pl'));
 const tabs=await pg.locator('.cprojs button').allInnerTexts();ok(tabs.length===2,'dwa projekty w przełączniku: '+tabs.join(', '));
 await pg.locator('.cprojs button',{hasText:'Kuchnia Zaściankowa'}).click();await pg.waitForTimeout(300);
 ok(await pg.getByRole('button',{name:'＋ Dodaj uwagę'}).count()===0&&/wyłączył dodawanie/.test(await pg.locator('body').innerText()),'zablokowany projekt: brak „Dodaj uwagę” i informacja');
 ok(await pg.locator('.seg button',{hasText:'Wersja 2 (aktualna)'}).count()===1,'wybór wersji: „Wersja 2 (aktualna)”');
 ok(!/Komentarz nr/.test(await pg.locator('body').innerText()),'brak niebieskich komentarzy stolarza');
 await pg.screenshot({path:OUT+'/H-klient-zablokowany.png'});
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();
 ({pg,ctx,errs,log}=await open('anna@test.pl',{width:390,height:844}));await pg.screenshot({path:OUT+'/H-telefon.png',fullPage:true});
 ok(errs.length===0,'telefon: brak błędów');await ctx.close();
 console.log(fails?`\nNIEUDANE: ${fails}`:'\nWSZYSTKO OK');await b.close();await db.end();await adm.end();process.exit(fails?1:0)})().catch(e=>{console.error('PRZERWANO:',e.message);process.exit(2)});
