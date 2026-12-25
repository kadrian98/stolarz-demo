// Test: Etap 1 (bezpieczeństwo). Uruchamiać po 01-zapis.js.
// Biblioteki z repozytorium i nagłówki CSP, odnawianie linków do zdjęć, zamrożenie
// zaakceptowanej wersji w panelu stolarza, brak odpowiedzi klienta po akceptacji
// i przy blokadzie, usuwanie pliku inspiracji przez klienta.
const {chromium}=require('playwright');const fs=require('fs');const {Client}=require('pg');const {install}=require('../lib/fakesb');
require('../lib/env');const {serveApp,ROOT}=require('../lib/serve');const OUT=require('path').join(__dirname,'../out/07-etap1');fs.mkdirSync(OUT,{recursive:true});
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
 async function login(email,{vp={width:1280,height:900},clock=false}={}){const ctx=await b.newContext({viewport:vp});const pg=await ctx.newPage();const errs=[],log=[],hosts=new Set();
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/status of 4\d\d/.test(m.text()))errs.push('console: '+m.text())});
  pg.on('request',r=>hosts.add(new URL(r.url()).host));
  if(clock)await pg.clock.install();
  await serveApp(pg);
  await install(pg,{db,users:USERS,files,log});
  await pg.goto('http://app.test/index.html');await pg.fill('#lem',email);await pg.fill('#lpw','haslo');await pg.getByRole('button',{name:'Zaloguj się'}).click();await acceptLegal(pg);
  await pg.waitForSelector('header',{timeout:10000});await pg.waitForTimeout(700);return{pg,ctx,errs,log,hosts}}
 const saved=async pg=>{await pg.waitForTimeout(700);await pg.waitForFunction(()=>{const s=document.querySelector('.sv');return s&&!/Zapisywanie/.test(s.textContent)},null,{timeout:15000});return pg.locator('.sv').innerText()};
 const openProj=async pg=>{await pg.getByRole('button',{name:/^Projekty/}).click();await pg.locator('.pcm',{hasText:'Kuchnia Zaściankowa'}).click();await pg.waitForTimeout(300)};
 const clientProj=async pg=>{await pg.locator('.cprojs button',{hasText:'Kuchnia Zaściankowa'}).click().catch(()=>{});await pg.waitForTimeout(300)};

 console.log('A. Biblioteki z repozytorium i nagłówki bezpieczeństwa');
 let {pg,ctx,errs,log,hosts}=await login('stolarz@test.pl',{clock:true});
 ok([...hosts].every(h=>h==='app.test'||h==='ssgarqbxrtzqtydadutu.supabase.co'),'strona łączy się tylko ze sobą i z Supabase: '+[...hosts].join(', '));
 const hdr=await pg.evaluate(async()=>{const r=await fetch('/index.html');return{csp:r.headers.get('content-security-policy')||'',xfo:r.headers.get('x-frame-options')}});
 ok(/script-src 'self'/.test(hdr.csp)&&/frame-ancestors 'none'/.test(hdr.csp)&&hdr.xfo==='DENY','nagłówki CSP i X-Frame-Options');
 ok(await pg.evaluate(()=>!!window.React&&!!window.supabase&&!!window.htm),'React, htm i supabase-js wczytane z vendor/');

 console.log('B. Linki do zdjęć: ważne godzinę, odnawiane przed wygaśnięciem');
 await openProj(pg);
 const sig0=log.filter(l=>l.startsWith('SIGN'));ok(sig0.length>=1&&sig0.every(l=>/expiresIn=3600$/.test(l)),'podpisane linki ważne 3600 s: '+sig0.join(' | '));
 const src0=await pg.locator('.stage img, .stg img').first().getAttribute('src').catch(()=>null)||await pg.locator('img[src*="token="]').first().getAttribute('src');
 const up0=log.filter(l=>l.startsWith('UPLOAD')).length;
 await pg.clock.fastForward('46:00');await pg.waitForTimeout(1500);
 const sig1=log.filter(l=>l.startsWith('SIGN'));ok(sig1.length>sig0.length,'po 46 minutach panel pobrał nowe linki');
 const src1=await pg.locator('img[src*="token="]').first().getAttribute('src');
 ok(src0&&src1&&src0!==src1&&src0.split('?')[0]===src1.split('?')[0],'zdjęcie ma nowy adres tego samego pliku');
 await pg.waitForFunction(()=>[...document.querySelectorAll('img[src*="token="]')].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:8000}).catch(()=>{});
 ok(await pg.evaluate(()=>[...document.querySelectorAll('img[src*="token="]')].every(i=>i.naturalWidth>0)),'zdjęcia wyświetlają się po odnowieniu');
 ok(await saved(pg)==='Zapisano'&&log.filter(l=>l.startsWith('UPLOAD')).length===up0,'odnowienie niczego nie wgrywa ponownie ani nie psuje zapisu');
 ok(!log.some(l=>/BŁĄD/.test(l)),'brak błędów zapisu: '+log.filter(l=>/BŁĄD/.test(l)).join(' | '));
 ok(/Klient może dodawać uwagi i odpowiadać/.test(await pg.locator('body').innerText()),'przełącznik: „Klient może dodawać uwagi i odpowiadać”');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('C. Zaakceptowana wersja jest zamrożona w panelu stolarza');
 await adm.query(`update notes set closed_in=(select max(n) from versions where project_id=$1) where project_id=$1 and kind='issue' and added_in is null and closed_in is null`,[PID]);
 const L=(await one(`select id,n from versions where project_id=$1 order by n desc limit 1`,[PID]))[0];
 await adm.query('begin');await adm.query('set local role authenticated');await adm.query(`select set_config('request.jwt.claim.sub',$1,true)`,[AN]);
 await adm.query(`insert into project_acceptances(project_id,version_id,statement) values($1,$2,'x')`,[PID,L.id]);await adm.query('commit');
 ({pg,ctx,errs,log}=await login('stolarz@test.pl'));await openProj(pg);
 ok(/Klient zaakceptował wersję \d+\. Jest zamrożona/.test(await pg.locator('body').innerText()),'informacja o zamrożonej wersji');
 ok(await pg.getByRole('button',{name:'＋ Dodaj uwagę'}).isDisabled(),'„＋ Dodaj uwagę” nieaktywne');
 ok(await pg.getByRole('button',{name:'⬆ Nowa wersja'}).count()===1,'jest „⬆ Nowa wersja”');
 const issue=(await one(`select no from notes where project_id=$1 and kind='issue' order by no limit 1`,[PID]))[0].no;
 const comment=(await one(`select no from notes where project_id=$1 and kind='comment' order by no limit 1`,[PID]))[0];
 await pg.locator('.row',{hasText:'#'+issue}).first().click().catch(async()=>{await pg.locator('.row').first().click()});await pg.waitForTimeout(400);
 ok(await pg.locator('#thread').count()===1,'otwarty wątek uwagi');
 ok(await pg.getByRole('button',{name:'✥ Przesuń pinezkę'}).count()===0,'uwaga klienta: brak „Przesuń pinezkę”');
 ok(/jest zamrożona/.test(await pg.locator('#thread').innerText()),'w wątku: wersja zamrożona');
 ok(await pg.locator('#thread textarea').count()===1,'stolarz nadal może odpowiedzieć klientowi');
 await pg.screenshot({path:OUT+'/C-stolarz-zamrozona.png'});
 const apiPin=await pg.evaluate(async([vid,no])=>{const r=await sb.from('pins').update({x:1}).eq('version_id',vid).eq('note_no',no);return r.error?r.error.message:'ok'},[L.id,issue]);
 ok(/zaakceptowana/.test(apiPin),'przez API pinezki też nie da się przesunąć: '+apiPin);
 if(comment){await pg.getByRole('button',{name:'← Wszystkie wątki'}).click();await pg.waitForTimeout(200);}
 await pg.getByRole('button',{name:'⬆ Nowa wersja'}).click();await pg.waitForTimeout(300);
 ok(/Wgraj poprawioną wizualizację/.test(await pg.locator('.modal').innerText()),'„⬆ Nowa wersja” otwiera okno nowej wersji');
 await pg.screenshot({path:OUT+'/C-nowa-wersja.png'});
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('D. Klient po akceptacji: brak odpowiedzi w wątkach');
 ({pg,ctx,errs,log}=await login('anna@test.pl'));await clientProj(pg);
 ok(/Ta wersja jest zamknięta/.test(await pg.locator('.accb').innerText()),'pasek: wersja zamknięta');
 await pg.locator('.cnote').first().click();await pg.waitForTimeout(300);
 ok(await pg.locator('#cthread textarea').count()===0&&/odpowiedzi są wyłączone/.test(await pg.locator('#cthread .tc-off').innerText()),'wątek bez pola odpowiedzi, z informacją');
 await pg.screenshot({path:OUT+'/D-klient-po-akceptacji.png'});
 const apiMsg=await pg.evaluate(async([pid])=>{const n=await sb.from('notes').select('id').eq('project_id',pid).limit(1);const r=await sb.from('note_messages').insert({note_id:n.data[0].id,type:'msg',body:'obejście'});return r.error?r.error.message:'ok'},[PID]);
 ok(apiMsg!=='ok','przez API też nie można odpowiedzieć: '+apiMsg);
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('E. Nowa wersja: klient znów pisze; blokada wyłącza odpowiedzi');
 const v3=(await one(`insert into versions(project_id,n) values($1,(select max(n)+1 from versions where project_id=$1)) returning id,n`,[PID]))[0];
 await adm.query(`insert into version_images select $1,vi.shot,vi.path from version_images vi join versions v on v.id=vi.version_id where v.project_id=$2 and v.n=$3`,[v3.id,PID,v3.n-1]);
 ({pg,ctx,errs,log}=await login('anna@test.pl'));await clientProj(pg);
 await pg.locator('.cnote').first().click();await pg.waitForTimeout(300);
 ok(await pg.locator('#cthread textarea').count()===1,'w nowej wersji klient może odpowiedzieć');
 await pg.locator('#cthread textarea').fill('Jeszcze jedno pytanie.');await pg.getByRole('button',{name:'Wyślij'}).click();
 ok(await saved(pg)==='Zapisano','odpowiedź zapisana');await ctx.close();
 await adm.query(`update projects set client_notes_locked=true where id=$1`,[PID]);
 ({pg,ctx,errs,log}=await login('anna@test.pl',{vp:{width:390,height:844}}));await clientProj(pg);
 ok(/wyłączył dodawanie uwag i odpowiedzi/.test(await pg.locator('.cinfo').innerText()),'blokada: informacja o wyłączonych uwagach i odpowiedziach');
 await pg.locator('.cnote').first().click();await pg.waitForTimeout(300);
 ok(await pg.locator('#cthread textarea').count()===0&&/wyłączył odpowiedzi/.test(await pg.locator('#cthread .tc-off').innerText()),'blokada: wątek bez pola odpowiedzi');
 await pg.screenshot({path:OUT+'/E-blokada-telefon.png',fullPage:true});
 ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'telefon: brak przewijania w bok');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();
 await adm.query(`update projects set client_notes_locked=false where id=$1`,[PID]);

 console.log('F. Klient usuwa swoją inspirację razem z plikiem');
 ({pg,ctx,errs,log}=await login('anna@test.pl'));await clientProj(pg);
 await pg.locator('.seg button',{hasText:'Inspiracje'}).click();await pg.waitForTimeout(200);
 await pg.locator('.cview input[type=file]').setInputFiles(ROOT+'/img/kuchnia-zasciankowa.jpg');
 ok(await saved(pg)==='Zapisano','inspiracja zapisana');
 const ip=(await one(`select path from inspirations where project_id=$1 and author_id=$2 and type='photo'`,[PID,AN]))[0];
 ok(ip&&log.some(l=>l==='UPLOAD '+ip.path),'plik wgrany do Storage');
 await pg.locator('.cinsp figure',{has:pg.locator('button',{hasText:'Usuń'})}).first().getByRole('button',{name:'Usuń'}).click();
 ok(await saved(pg)==='Zapisano','usunięcie zapisane');
 ok((await one(`select count(*)::int c from inspirations where project_id=$1 and author_id=$2 and type='photo'`,[PID,AN]))[0].c===0,'wpis inspiracji usunięty z bazy');
 ok(ip&&log.some(l=>l==='REMOVE '+ip.path),'plik usunięty ze Storage');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('G. Stolarz publikuje nową wersję po akceptacji');
 const L3=(await one(`select id,n from versions where project_id=$1 order by n desc limit 1`,[PID]))[0];
 await adm.query('begin');await adm.query('set local role authenticated');await adm.query(`select set_config('request.jwt.claim.sub',$1,true)`,[AN]);
 await adm.query(`insert into project_acceptances(project_id,version_id,statement) values($1,$2,'x')`,[PID,L3.id]);await adm.query('commit');
 const pinsBefore=JSON.stringify(await one(`select note_no,x,y from pins where version_id=$1 order by note_no`,[L3.id]));
 ({pg,ctx,errs,log}=await login('stolarz@test.pl'));await openProj(pg);
 await pg.getByRole('button',{name:'⬆ Nowa wersja'}).click();await pg.waitForTimeout(300);
 await pg.locator('.modal input[type=file]').first().setInputFiles(ROOT+'/img/kuchnia-zasciankowa.jpg');await pg.waitForTimeout(800);
 await pg.getByRole('button',{name:'Opublikuj wersję '+(L3.n+1)}).click();
 ok(await saved(pg)==='Zapisano','nowa wersja zapisana bez błędów '+log.filter(l=>/BŁĄD/.test(l)).join(' | '));
 ok((await one(`select max(n) n from versions where project_id=$1`,[PID]))[0].n===L3.n+1,'w bazie wersja '+(L3.n+1));
 ok(JSON.stringify(await one(`select note_no,x,y from pins where version_id=$1 order by note_no`,[L3.id]))===pinsBefore,'pinezki zaakceptowanej wersji bez zmian');
 ok(await pg.getByRole('button',{name:'＋ Dodaj uwagę'}).isEnabled(),'w nowej wersji znów można dodawać uwagi');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log(fails?`\nNIEUDANE: ${fails}`:'\nWSZYSTKO OK');await b.close();await db.end();await adm.end();process.exit(fails?1:0)})().catch(e=>{console.error('PRZERWANO:',e.message);process.exit(2)});
