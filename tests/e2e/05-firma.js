// Test: dane firmy i słowo „wykonawca” w panelu klienta. Uruchamiać po e2e.js.
const {chromium}=require('playwright');const fs=require('fs');const {Client}=require('pg');const {install}=require('../lib/fakesb');
require('../lib/env');const {serveApp,ROOT}=require('../lib/serve');const OUT=require('path').join(__dirname,'../out/05-firma');fs.mkdirSync(OUT,{recursive:true});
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
 async function login(email,vp={width:1280,height:900}){const ctx=await b.newContext({viewport:vp});const pg=await ctx.newPage();const errs=[],log=[];
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/status of 4\d\d/.test(m.text()))errs.push('console: '+m.text())});
    await serveApp(pg);
  await install(pg,{db,users:USERS,files,log});
  await pg.goto('http://app.test/index.html');await pg.fill('#lem',email);await pg.fill('#lpw','haslo');await pg.getByRole('button',{name:'Zaloguj się'}).click();await acceptLegal(pg);
  await pg.waitForSelector('header',{timeout:10000});await pg.waitForTimeout(700);return{pg,ctx,errs,log}}
 const saved=async pg=>{await pg.waitForTimeout(700);await pg.waitForFunction(()=>{const s=document.querySelector('.sv');return s&&!/Zapisywanie/.test(s.textContent)},null,{timeout:15000});return pg.locator('.sv').innerText()};

 const asUser=async(uid,sql,p)=>{await adm.query('begin');try{await adm.query('set local role authenticated');await adm.query(`select set_config('request.jwt.claim.sub',$1,true)`,[uid]);const r=await adm.query(sql,p);await adm.query('commit');return r}catch(e){await adm.query('rollback');throw e}};
 console.log('A. Baza: dane firmy');
 ok((await one(`select count(*) c from company_settings`))[0].c==='1','jeden wiersz company_settings');
 const r1=await asUser(AN,`update company_settings set name='Hacker' returning id`);ok(r1.rowCount===0,'klient nie zmieni danych firmy (RLS)');
 ok((await asUser(AN,`select name from company_settings`)).rowCount===1,'klient czyta dane firmy');
 let bad='';try{await adm.query(`update company_settings set logo='javascript:alert(1)'`)}catch(e){bad=e.message}ok(/check/i.test(bad),'logo musi być obrazkiem data:image');

 console.log('B. Stolarz: okno „Dane firmy”');
 let {pg,ctx,errs}=await login('stolarz@test.pl');
 await pg.getByRole('button',{name:/Dane firmy/}).click();ok(await pg.locator('.modal.cobox').count()===1,'okno „Dane firmy”');
 await pg.locator('#co-email').fill('zly@');await pg.getByRole('button',{name:'Zapisz'}).click();ok(/poprawny e-mail/.test(await pg.locator('.cobox .err').innerText()),'zły e-mail: komunikat');
 await pg.locator('#co-name').fill('Meble Kowalski');await pg.locator('#co-phone').fill('+48 600 100 200');await pg.locator('#co-email').fill('kontakt@meble-kowalski.pl');
 await pg.locator('#co-legal_name').fill('Jan Kowalski Meble Kowalski');await pg.locator('#co-nip').fill('123-456-78-90');await pg.locator('#co-address').fill('ul. Leśna 1, 00-001 Warszawa');
 await pg.locator('.cobox input[type=file]').setInputFiles(ROOT+'/img/kuchnia-pustulki.jpg');await pg.waitForSelector('.colo-p img');
 await pg.screenshot({path:OUT+'/B-dane-firmy.png'});
 await pg.getByRole('button',{name:'Zapisz'}).click();await pg.waitForSelector('.modal.cobox',{state:'detached',timeout:10000});
 const co=(await one(`select * from company_settings`))[0];
 ok(co.name==='Meble Kowalski'&&co.legal_name==='Jan Kowalski Meble Kowalski'&&co.nip==='123-456-78-90'&&co.phone==='+48 600 100 200'&&co.email==='kontakt@meble-kowalski.pl'&&/^data:image\/(png|webp)/.test(co.logo)&&co.logo.length<300000,'zapisane w bazie: nazwa, dane, logo ('+(co.logo||'').length+' znaków)');
 await pg.getByRole('button',{name:/Dane firmy/}).click();ok((await pg.locator('#co-name').inputValue())==='Meble Kowalski','po ponownym otwarciu dane są w formularzu');await pg.getByRole('button',{name:'Anuluj'}).click();
 // podpis w wiadomości z zaproszeniem
 await pg.getByRole('button',{name:'Projekty'}).first().click();await pg.locator('.pcm',{hasText:'Kuchnia Pustułki'}).click();await pg.locator('.seg button',{hasText:'Klient'}).first().click();await pg.waitForTimeout(200);
 await pg.getByRole('button',{name:/Nowy klient \(spoza bazy\)|Zaproś nowego/}).click();await pg.locator('.cnew input[type=email]').fill('ewa@test.pl');await pg.getByRole('button',{name:'Utwórz konto i link'}).click();await pg.waitForSelector('.modal.inv',{timeout:10000});
 const mail=decodeURIComponent(await pg.getByRole('link',{name:'Napisz e-mail'}).getAttribute('href'));
 ok(/firmy Meble Kowalski/.test(mail)&&/Pozdrawiam\nMeble Kowalski/.test(mail),'wiadomość z zaproszeniem: nazwa firmy i podpis');
 await pg.getByRole('button',{name:'Gotowe'}).click();await saved(pg);
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('C. Klient: firma zamiast „stolarza”');
 ({pg,ctx,errs}=await login('anna@test.pl'));await pg.locator('.cprojs button',{hasText:'Kuchnia Zaściankowa'}).click().catch(()=>{});await pg.waitForTimeout(300);
 ok(await pg.locator('header img.clogo').count()===1&&/Meble Kowalski/.test(await pg.locator('header .cbrand').innerText())&&/Panel klienta/.test(await pg.locator('header .cbrand').innerText()),'nagłówek: logo, nazwa firmy, „Panel klienta”');
 const foot=await pg.locator('.cfoot').innerText();ok(/Meble Kowalski/.test(foot)&&/600 100 200/.test(foot)&&/kontakt@meble-kowalski\.pl/.test(foot),'stopka z kontaktem');
 ok((await pg.locator('.cfoot a').first().getAttribute('href'))==='tel:+48600100200','telefon jako link tel:');
 const noSt=async w=>{const t=await pg.locator('body').innerText();const m=t.match(/[^\n]{0,30}stolarz[^\n]{0,30}/i);ok(!m,'brak słowa „stolarz”: '+w+(m?' >> '+m[0]:''))};
 await noSt('widok uwag');await pg.screenshot({path:OUT+'/C-klient.png'});
 await pg.locator('.cnote').first().click();await pg.waitForTimeout(300);await noSt('wątek uwagi');ok(/Napisz do wykonawcy/.test(await pg.locator('#cthread textarea').getAttribute('placeholder')),'pole: „Napisz do wykonawcy…”');
 await pg.getByRole('button',{name:'← Wszystkie uwagi'}).click();
 // akceptacja wymaga poprawionych albo zamkniętych uwag (Etap 1)
 await adm.query(`update notes set closed_in=(select max(n) from versions where project_id=notes.project_id) where kind='issue' and added_in is null and closed_in is null`);
 await pg.reload();await pg.waitForSelector('header');await pg.waitForTimeout(700);
 await pg.getByRole('button',{name:'✓ Akceptuję projekt'}).click();await noSt('okno akceptacji');ok(/wykonawca \(Meble Kowalski\) sprawdzi/.test(await pg.locator('.modal.cam blockquote').innerText()),'oświadczenie: „wykonawca (Meble Kowalski) sprawdzi…”');
 await pg.getByRole('button',{name:'Anuluj'}).click();
 await pg.locator('.seg button',{hasText:'Inspiracje'}).click();await pg.waitForTimeout(200);await noSt('inspiracje');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();
 // telefon
 ({pg,ctx,errs}=await login('anna@test.pl',{width:390,height:844}));await pg.screenshot({path:OUT+'/C-klient-telefon.png'});
 ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'telefon: brak przewijania w bok');await ctx.close();
 console.log(fails?`\nNIEUDANE: ${fails}`:'\nWSZYSTKO OK');await b.close();await db.end();await adm.end();process.exit(fails?1:0)})().catch(e=>{console.error('PRZERWANO:',e.message);process.exit(2)});
