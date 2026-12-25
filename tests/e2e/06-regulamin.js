// Test: regulamin, polityka prywatności i zgody. Uruchamiać po e2e.js.
const {chromium}=require('playwright');const fs=require('fs');const {Client}=require('pg');const {install}=require('../lib/fakesb');
require('../lib/env');const {serveApp,ROOT}=require('../lib/serve');const OUT=require('path').join(__dirname,'../out/06-regulamin');fs.mkdirSync(OUT,{recursive:true});
const ST='11111111-1111-1111-1111-111111111111',AN='22222222-2222-2222-2222-222222222222';
const USERS={'stolarz@test.pl':{id:ST,password:'haslo'},'anna@test.pl':{id:AN,password:'haslo'}};
const files=new Map();let fails=0;const ok=(c,m)=>{console.log((c?'  OK   ':'  BŁĄD ')+m);if(!c)fails++};
const acceptLegal=async p=>{await p.waitForSelector('header, .lchk',{timeout:10000});if(await p.locator('.lchk').count()&&!(await p.locator('header').count())){await p.locator('.lchk input').check();await p.getByRole('button',{name:'Przejdź do panelu'}).click();await p.waitForSelector('header',{timeout:10000})}};
(async()=>{
 const db=new Client();await db.connect();
 const adm=new Client();await adm.connect();const one=async(q,p)=>(await adm.query(q,p)).rows;
 for(const r of await one(`select path from version_images union select path from inspirations where path is not null`))files.set(r.path,{buf:fs.readFileSync(ROOT+'/img/kuchnia-zasciankowa.jpg'),type:'image/jpeg'});
 const PID=(await one(`select id from projects where name='Kuchnia Zaściankowa'`))[0].id;
 await adm.query(`insert into project_members values ($1,$2) on conflict do nothing`,[PID,AN]);
 await adm.query(`update projects set client_notes_locked=false where id=$1`,[PID]);
 const b=await chromium.launch();
 async function login(email,vp={width:1280,height:900},noAccept){const ctx=await b.newContext({viewport:vp});const pg=await ctx.newPage();const errs=[],log=[];
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/status of 4\d\d/.test(m.text()))errs.push('console: '+m.text())});
    await serveApp(pg);
  await install(pg,{db,users:USERS,files,log});
  await pg.goto('http://app.test/index.html');await pg.fill('#lem',email);await pg.fill('#lpw','haslo');await pg.getByRole('button',{name:'Zaloguj się'}).click();if(!noAccept)await acceptLegal(pg);
  if(!noAccept)await pg.waitForSelector('header',{timeout:10000});else await pg.waitForSelector('header, .lchk',{timeout:10000});await pg.waitForTimeout(700);return{pg,ctx,errs,log}}
 const saved=async pg=>{await pg.waitForTimeout(700);await pg.waitForFunction(()=>{const s=document.querySelector('.sv');return s&&!/Zapisywanie/.test(s.textContent)},null,{timeout:15000});return pg.locator('.sv').innerText()};

 const asRole=async(role,uid,sql,p)=>{await adm.query('begin');try{await adm.query('set local role '+role);await adm.query(`select set_config('request.jwt.claim.sub',$1,true)`,[uid||'']);const r=await adm.query(sql,p);await adm.query('commit');return r}catch(e){await adm.query('rollback');throw e}};
 const err=async f=>{try{await f();return ''}catch(e){return e.message}};
 const anonPage=async(vp)=>{const ctx=await b.newContext({viewport:vp||{width:1100,height:900}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
    await serveApp(pg);
  await install(pg,{db,users:USERS,files,log:[]});return{pg,ctx,errs}};

 console.log('A. Dokumenty bez logowania, bez danych firmy');
 let {pg,ctx,errs}=await anonPage();await pg.goto('http://app.test/index.html');await pg.waitForSelector('#lem');
 ok(await pg.locator('.lfoot a[href="#regulamin"]').count()===1&&await pg.locator('.lfoot a[href="#prywatnosc"]').count()===1,'logowanie: linki do regulaminu i polityki');
 await pg.locator('.lfoot a[href="#regulamin"]').click();await pg.waitForSelector('.legal h1');
 ok((await pg.locator('.legal h1').innerText())==='Regulamin panelu klienta','otwiera się regulamin');
 ok(/nie jest kompletny/.test(await pg.locator('.legal').innerText())&&await pg.locator('.lph').count()>=3,'brak danych firmy: ostrzeżenie i pola do uzupełnienia');
 await pg.getByRole('link',{name:'← Wróć'}).click();await pg.waitForSelector('#lem');ok(true,'„← Wróć” wraca do logowania');
 await ctx.close();

 console.log('B. Uprawnienia w bazie');
 await adm.query(`update company_settings set name='Meble Kowalski',legal_name='Jan Kowalski Meble Kowalski',nip='123-456-78-90',address='ul. Leśna 1, 00-001 Warszawa',email='kontakt@meble-kowalski.pl',phone='+48 600 100 200',logo='data:image/png;base64,AAAA'`);
 const pc=(await asRole('anon',null,`select * from public_company()`)).rows[0];ok(pc&&pc.legal_name==='Jan Kowalski Meble Kowalski'&&pc.nip==='123-456-78-90'&&!('logo' in pc),'bez logowania: public_company() zwraca dane formalne, bez logo');
 ok(/permission denied/.test(await err(()=>asRole('anon',null,`select * from company_settings`))),'bez logowania: brak dostępu do tabeli company_settings');
 ok(/permission denied/.test(await err(()=>asRole('anon',null,`select * from legal_consents`))),'bez logowania: brak dostępu do zgód');
 await asRole('authenticated',AN,`insert into legal_consents(user_id,doc,version) values ($1,'regulamin','test')`,[ST]);
 ok((await one(`select user_id from legal_consents where version='test'`))[0].user_id===AN,'wpis zawsze na zalogowanego (nie da się podpisać za kogoś)');
 ok(/permission denied/.test(await err(()=>asRole('authenticated',AN,`update legal_consents set accepted_at='2000-01-01'`))),'klient nie zmieni daty zgody');
 ok(/permission denied/.test(await err(()=>asRole('authenticated',AN,`delete from legal_consents`))),'klient nie usunie zgody');
 ok((await asRole('authenticated','33333333-3333-3333-3333-333333333333',`select * from legal_consents where user_id<>'33333333-3333-3333-3333-333333333333'`)).rowCount===0,'inny klient nie widzi cudzych zgód');
 ok((await asRole('authenticated',ST,`select * from legal_consents where user_id='${AN}'`)).rowCount===1,'stolarz widzi zgody klientów');
 await adm.query(`delete from legal_consents where user_id=$1`,[AN]);

 console.log('C. Dokumenty z danymi firmy');
 ({pg,ctx,errs}=await anonPage());await pg.goto('http://app.test/index.html#prywatnosc');await pg.waitForSelector('.legal h1');
 let t=await pg.locator('.legal').innerText();
 ok(/Administratorem danych jest Jan Kowalski Meble Kowalski, ul\. Leśna 1, 00-001 Warszawa, NIP 123-456-78-90/.test(t),'polityka: administrator z danych firmy');
 ok(/kontakt@meble-kowalski\.pl/.test(t)&&/Supabase/.test(t)&&/Cloudflare/.test(t)&&/jsDelivr/.test(t)&&/Prezesa Urzędu Ochrony Danych Osobowych/.test(t)&&/art\. 6 ust\. 1 lit\. b/.test(t),'polityka: kontakt, odbiorcy, podstawy prawne, UODO');
 ok(!/nie jest kompletny/.test(t)&&await pg.locator('.lph').count()===0,'komplet danych: bez ostrzeżeń');
 await pg.screenshot({path:OUT+'/C-polityka.png'});
 await pg.getByRole('link',{name:'Regulamin'}).first().click();await pg.waitForSelector('text=§ 7. Akceptacja Projektu');t=await pg.locator('.legal').innerText();
 ok(/Usługodawcą jest Jan Kowalski Meble Kowalski/.test(t)&&/art\. 8 ustawy z dnia 18 lipca 2002/.test(t)&&/treści o charakterze bezprawnym/.test(t)&&/14 dni/.test(t),'regulamin: usługodawca, podstawa, zakaz treści bezprawnych, reklamacje');
 await pg.screenshot({path:OUT+'/C-regulamin.png'});
 ok(errs.length===0,'brak błędów '+errs.join('|'));await ctx.close();

 console.log('D. Klient z kontem: akceptacja przy logowaniu');
 ({pg,ctx,errs}=await login('anna@test.pl',undefined,true));await pg.waitForSelector('.lchk');
 ok(await pg.locator('header').count()===0,'przed akceptacją nie ma panelu');
 await pg.screenshot({path:OUT+'/D-akceptacja.png'});
 await pg.getByRole('button',{name:'Przejdź do panelu'}).click();ok(/Zaznacz pole/.test(await pg.locator('.err').innerText()),'bez zaznaczenia: komunikat');
 await pg.locator('.lchk input').check();await pg.getByRole('button',{name:'Przejdź do panelu'}).click();await pg.waitForSelector('header',{timeout:10000});
 const lc=await one(`select doc,version,accepted_at from legal_consents where user_id=$1 order by doc`,[AN]);
 ok(lc.length===2&&lc[0].doc==='prywatnosc'&&lc[1].doc==='regulamin'&&lc.every(x=>/^\d{4}-\d\d-\d\d$/.test(x.version)&&Math.abs(Date.now()-new Date(x.accepted_at))<60000),'w bazie: 2 wpisy z wersją i datą serwera');
 ok(await pg.locator('.cfoot a[href="#regulamin"]').count()===1,'stopka panelu klienta: link do regulaminu');
 await ctx.close();
 ({pg,ctx,errs}=await login('anna@test.pl',undefined,true));await pg.waitForSelector('header, .lchk');ok(await pg.locator('header').count()===1,'kolejne logowanie: bez ponownej akceptacji');await ctx.close();
 await adm.query(`update legal_consents set version='2020-01-01' where user_id=$1`,[AN]);
 ({pg,ctx,errs}=await login('anna@test.pl',undefined,true));await pg.waitForSelector('header, .lchk');ok(await pg.locator('.lchk').count()===1,'nowa wersja dokumentów: ponowna akceptacja');
 await pg.getByRole('button',{name:'Wyloguj'}).click();await pg.waitForSelector('#lem');ok(true,'„Wyloguj” z ekranu akceptacji');await ctx.close();
 ({pg,ctx,errs}=await login('stolarz@test.pl',undefined,true));await pg.waitForSelector('header',{timeout:10000});ok(true,'stolarz: bez ekranu akceptacji');
 await pg.getByRole('button',{name:'Projekty'}).first().click();await pg.locator('.pcm',{hasText:'Kuchnia Zaściankowa'}).click();await pg.locator('.seg button',{hasText:'Klient'}).first().click();await pg.waitForTimeout(200);
 ok(/Regulamin zaakceptowany .*wersja 2020-01-01, starsza/.test(await pg.locator('.panel').first().innerText()),'stolarz widzi datę i wersję akceptacji regulaminu');
 ok(errs.length===0,'brak błędów '+errs.join('|'));await ctx.close();

 ({pg,ctx,errs}=await anonPage({width:390,height:844}));await pg.goto('http://app.test/index.html#regulamin');await pg.waitForSelector('.legal h1');
 ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'telefon: dokument bez przewijania w bok');await pg.screenshot({path:OUT+'/E-regulamin-telefon.png'});await ctx.close();
 console.log(fails?`\nNIEUDANE: ${fails}`:'\nWSZYSTKO OK');await b.close();await db.end();await adm.end();process.exit(fails?1:0)})().catch(e=>{console.error('PRZERWANO:',e.message);process.exit(2)});
