// Test: projekt bez zdjęć i panel stolarza na telefonie. Uruchamiać po 01-zapis.js.
const {chromium}=require('playwright');const fs=require('fs');const {Client}=require('pg');const {install}=require('../lib/fakesb');
require('../lib/env');const {serveApp,ROOT}=require('../lib/serve');const OUT=require('path').join(__dirname,'../out/08-wygoda');fs.mkdirSync(OUT,{recursive:true});
const ST='11111111-1111-1111-1111-111111111111',AN='22222222-2222-2222-2222-222222222222';
const USERS={'stolarz@test.pl':{id:ST,password:'haslo'},'anna@test.pl':{id:AN,password:'haslo'}};
const IMG=ROOT+'/img/kuchnia-zasciankowa.jpg',NAME='Szafka bez zdjęcia';
const files=new Map();let fails=0;const ok=(c,m)=>{console.log((c?'  OK   ':'  BŁĄD ')+m);if(!c)fails++};
(async()=>{
 const db=new Client();await db.connect();const adm=new Client();await adm.connect();const one=async(q,p)=>(await adm.query(q,p)).rows;
 for(const r of await one(`select path from version_images union select path from inspirations where path is not null`))files.set(r.path,{buf:fs.readFileSync(IMG),type:'image/jpeg'});
 const b=await chromium.launch();
 async function login(email,vp){const ctx=await b.newContext({viewport:vp});const pg=await ctx.newPage();const errs=[],log=[];
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/status of 4\d\d/.test(m.text()))errs.push('console: '+m.text())});
  await serveApp(pg);await install(pg,{db,users:USERS,files,log});
  await pg.goto('http://app.test/index.html');await pg.fill('#lem',email);await pg.fill('#lpw','haslo');await pg.getByRole('button',{name:'Zaloguj się'}).click();
  await pg.waitForSelector('header, .lchk',{timeout:10000});
  if(await pg.locator('.lchk').count()){await pg.locator('.lchk input').check();await pg.getByRole('button',{name:'Przejdź do panelu'}).click();await pg.waitForSelector('header',{timeout:10000})}
  await pg.waitForTimeout(600);return{pg,ctx,errs,log}}
 const saved=async pg=>{await pg.waitForTimeout(700);await pg.waitForFunction(()=>{const s=document.querySelector('.sv');return s&&!/Zapisywanie/.test(s.textContent)},null,{timeout:15000});return pg.locator('.sv').innerText()};
 const PH={width:390,height:844},PC={width:1280,height:900};
 const noSide=pg=>pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);

 console.log('A. Stolarz na telefonie zakłada projekt bez zdjęcia');
 let {pg,ctx,errs}=await login('stolarz@test.pl',PH);
 await pg.getByRole('button',{name:/^Projekty/}).click();await pg.getByRole('button',{name:'＋ Nowy projekt'}).first().click();
 const go=pg.getByRole('button',{name:'Utwórz projekt'});
 ok(await go.isDisabled(),'bez nazwy nie da się utworzyć projektu');
 const box=await go.boundingBox();ok(box&&box.y+box.height<=PH.height,'przycisk „Utwórz projekt” widać bez przewijania');
 await pg.fill('input[placeholder^="np. Kuchnia"]',NAME);await go.click();
 await pg.waitForSelector('.noshots');ok(await saved(pg)==='Zapisano','projekt zapisany');
 await pg.screenshot({path:OUT+'/A-bez-zdjec.png'});
 const [pr]=await one(`select id from projects where name=$1`,[NAME]);
 const cnt=async()=>+(await one(`select count(*) c from version_images i join versions v on v.id=i.version_id where v.project_id=$1`,[pr.id]))[0].c;
 ok(!!pr&&(await one(`select n from versions where project_id=$1`,[pr.id])).length===1&&await cnt()===0,'w bazie: wersja 1 bez zdjęć');
 await pg.locator('.ptabs button',{hasText:'To-do'}).click();await pg.fill('input[placeholder="Dodaj zadanie…"]','Pomiar');await pg.getByRole('button',{name:'Dodaj',exact:true}).click();
 ok(await saved(pg)==='Zapisano'&&(await one(`select 1 from todos where project_id=$1`,[pr.id])).length===1,'zadania działają w projekcie bez zdjęć');
 await pg.locator('.link',{hasText:'← Projekty'}).click();
 ok(/Brak zdjęcia/.test(await pg.locator('.pcm',{hasText:NAME}).innerText())&&/Bez wizualizacji/.test(await pg.locator('.pcm',{hasText:NAME}).innerText()),'lista projektów: „Brak zdjęcia”');
 await pg.screenshot({path:OUT+'/A-lista.png'});
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('B. Klient widzi, że projekt jest w przygotowaniu');
 await adm.query(`delete from project_members where user_id=$1`,[AN]);await adm.query(`insert into project_members values ($1,$2)`,[pr.id,AN]);
 ({pg,ctx,errs}=await login('anna@test.pl',PH));let t=await pg.locator('body').innerText();
 ok(/Projekt jest w przygotowaniu/.test(t),'informacja zamiast pustego zdjęcia');
 ok(!/Akceptuję projekt|Dodaj uwagę/.test(t),'bez akceptacji i dodawania uwag');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();

 console.log('C. Dodanie zdjęć później');
 ({pg,ctx,errs}=await login('stolarz@test.pl',PC));
 await pg.getByRole('button',{name:/^Projekty/}).click();await pg.locator('.pcm',{hasText:NAME}).click();
 await pg.locator('.noshots input[type=file]').setInputFiles({name:'x.txt',mimeType:'text/plain',buffer:Buffer.from('x')});
 await pg.waitForSelector('.noshots .err');ok(/niedozwolonym formacie/.test(await pg.locator('.noshots').innerText()),'zły format: komunikat, projekt bez zmian');
 await pg.locator('.noshots input[type=file]').setInputFiles([IMG,IMG]);
 await pg.waitForSelector('.stage img');ok(await saved(pg)==='Zapisano'&&await cnt()===2,'dwa ujęcia zapisane w wersji 1');
 await pg.reload();await pg.waitForSelector('header');await pg.getByRole('button',{name:/^Projekty/}).click();await pg.locator('.pcm',{hasText:NAME}).click();await pg.waitForSelector('.stage img');
 ok(await pg.locator('.thumbs>button').count()===2,'po odświeżeniu widać dwa ujęcia');
 await pg.getByRole('button',{name:'＋ Dodaj uwagę'}).click();await pg.locator('.stage img').click({position:{x:200,y:200}});await pg.fill('textarea','Niżej');await pg.getByRole('button',{name:'Dodaj',exact:true}).click();
 ok(await saved(pg)==='Zapisano'&&(await one(`select 1 from pins p join versions v on v.id=p.version_id where v.project_id=$1`,[pr.id])).length===1,'uwaga z pinezką działa po dodaniu zdjęć');
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();
 ({pg,ctx,errs}=await login('anna@test.pl',PH));ok(await pg.locator('.stage img').count()===1&&/Akceptuję projekt/.test(await pg.locator('body').innerText()),'klient widzi teraz zwykły panel');await ctx.close();

 console.log('D. Panel stolarza na telefonie');
 ({pg,ctx,errs}=await login('stolarz@test.pl',PH));
 const small=()=>pg.evaluate(()=>[...document.querySelectorAll('.sview .seg button,.sview .btn,.sview .link,.sview .ico,.sview nav button,.sview .thm')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<39.5}).map(e=>e.innerText||e.className));
 const fields=()=>pg.evaluate(()=>[...document.querySelectorAll('.txt,textarea')].filter(e=>e.offsetWidth&&parseFloat(getComputedStyle(e).fontSize)<16).length);
 const check=async n=>{const s=await small();ok(await noSide(pg),n+': brak przewijania w bok');ok(!s.length,n+': przyciski mają co najmniej 40 px '+s.join(', '));ok(await fields()===0,n+': pola od 16 px');await pg.screenshot({path:OUT+'/D-'+n.replace(/\W+/g,'-')+'.png'})};
 await check('lista uwag');
 ok((await pg.locator('header').boundingBox()).height<=115,'nagłówek zajmuje najwyżej dwa rzędy');
 await pg.getByRole('button',{name:/^Projekty/}).click();await check('projekty');
 await pg.locator('.pcm',{hasText:'Kuchnia Zaściankowa'}).click();await pg.waitForSelector('.stage img');await check('projekt');
 ok((await pg.locator('.stage').boundingBox()).y<PH.height*.7,'wizualizację widać bez przewijania');
 for(const x of ['Klient','Inspiracje','Dla stolarza','To-do']){await pg.locator('.ptabs button',{hasText:x}).click();await pg.waitForTimeout(150);await check(x);
  const r=await pg.locator('.ptabs .on').boundingBox();ok(r.x>=0&&r.x+r.width<=PH.width,x+': aktywna zakładka jest na ekranie')}
 ok(errs.length===0,'brak błędów w konsoli '+errs.join(' | '));await ctx.close();
 await b.close();await db.end();await adm.end();console.log(fails?`\nBŁĘDY: ${fails}`:'\nWSZYSTKO OK');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
