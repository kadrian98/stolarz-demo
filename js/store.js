// Zapis i odczyt danych panelu w Supabase (baza + zdjęcia w Storage).
//
// Panel pracuje na zwykłych obiektach projektów (jak wcześniej). Ten plik:
//  - po zalogowaniu wczytuje projekty z bazy i zamienia je na te obiekty,
//  - po każdej zmianie porównuje projekt z ostatnio zapisaną wersją
//    i wysyła do bazy tylko różnice (dodane, zmienione, usunięte wiersze),
//  - nowe zdjęcia wysyła do Storage, a w bazie zapisuje ścieżkę pliku.

// Podpisane linki do zdjęć są ważne godzinę (URL_TTL, w sekundach). Panel odnawia je co 45 minut
// i po powrocie do karty przeglądarki (URL_REFRESH, w milisekundach), więc zdjęcia nie znikają.
const BUCKET='projekty',URL_TTL=60*60,URL_REFRESH=45*60*1000;
const uuid=()=>crypto.randomUUID?crypto.randomUUID():([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
const iso=d=>d?new Date(d).toISOString():new Date().toISOString();
const num=v=>v===''||v==null||isNaN(+v)?null:+v;
const r3=v=>Math.round(v*1000)/1000;

const by0=(arr,k)=>{const m=new Map();arr.forEach(x=>{const a=m.get(x[k])||[];a.push(x);m.set(x[k],a)});return m};
const accOf=a=>(a||[]).slice().sort((x,y)=>x.accepted_at<y.accepted_at?-1:1).map(x=>({n:x.version_n,at:x.accepted_at,email:x.user_email,name:x.user_name,uid:x.user_id,text:x.statement}));
// Wiadomość od kogoś innego (nie ode mnie, nie zdarzenie). Nowe wiadomości z tej sesji nie mają autora: są moje.
const fromOther=(m,me)=>m.t==='msg'&&!!m.u&&m.u!==me&&!!(m.x||'').trim();
const lastOther=(n,me)=>n.thread.reduce((t,m)=>fromOther(m,me)?Math.max(t,+new Date(m.d)||0):t,0);
function createStore(sb,{isClient}){
 const ids=new Map();            // klucz modelu → uuid wiersza (wersje, uwagi, wiadomości)
 const pathOf=new Map();         // projekt + adres zdjęcia w przeglądarce → ścieżka pliku w Storage
 const pk=(p,src)=>p.id+'|'+src;
 const saved=new Map();          // id projektu → ostatnio zapisany obiekt projektu
 let clients=[],company=null;     // company: dane firmy (company_settings), null gdy brak migracji
 let clients_=null;                 // konta klientów (profile z rolą „klient”)
 let reads=new Map();            // uuid uwagi → kiedy ten użytkownik ostatnio otworzył wątek
 const idOf=k=>{let v=ids.get(k);if(!v){v=uuid();ids.set(k,v)}return v};
 const vid=(p,n)=>idOf('v:'+p.id+':'+n),nid=(p,no)=>idOf('n:'+p.id+':'+no),mid=(p,no,i)=>idOf('m:'+p.id+':'+no+':'+i);

 // ---------- model → wiersze tabel -----------------------------------
 // Każda tabela: lista [klucz, wiersz]. Klucz musi być stały dla tego samego wiersza.
 const TABLES=[
  {t:'projects',pk:['id'],rows:p=>[[p.id,{id:p.id,name:p.name||'',archived:!!p.archived,
    client_name:p.client.name||'',client_phone:p.client.phone||'',client_email:p.client.email||'',client_address:p.client.address||'',client_note:p.client.cnote||'',
    next_note_no:p.nid||1,client_notes_locked:!!p.clientLock}]]},
  // przypisane konta klientów (tylko dodawanie i usuwanie)
  {t:'project_members',pk:['project_id','user_id'],insertOnly:1,rows:p=>(p.members||[]).map(u=>[u,{project_id:p.id,user_id:u}])},
  {t:'project_work',pk:['project_id'],rows:p=>{const w=p.work||{};return[[p.id,{project_id:p.id,fronts:w.fronts||'',carcass:w.carcass||'',top:w.top||'',hardware:w.hardware||'',appliances:w.appliances||'',
    quote:num(w.quote),deposit:num(w.deposit),deposit_paid:!!w.depPaid,deadline:w.deadline||null,note:w.wnote||''}]]}},
  {t:'versions',pk:['id'],insertOnly:1,rows:p=>p.versions.map(v=>[v.n,{id:vid(p,v.n),project_id:p.id,n:v.n,created_at:iso(v.date)}])},
  {t:'version_images',pk:['version_id','shot'],rows:p=>p.versions.flatMap(v=>shotsOf(v).map(s=>[v.n+':'+s,{version_id:vid(p,v.n),shot:s,path:pathOf.get(pk(p,v.images[s]))}]))},
  {t:'notes',pk:['id'],rows:p=>p.notes.map(n=>[n.id,{id:nid(p,n.id),project_id:p.id,no:n.id,kind:n.kind,parent_no:n.parent||null,name:n.name||'',shot:n.shot,
    from_version:n.from,added_in:n.addedIn==null?null:n.addedIn,closed_in:n.closedIn==null?null:n.closedIn,filed:!!n.filed}])},
  {t:'pins',pk:['version_id','note_no'],rows:p=>p.versions.flatMap(v=>Object.entries(v.pins||{}).map(([no,q])=>[v.n+':'+no,{version_id:vid(p,v.n),note_no:+no,x:r3(q.x),y:r3(q.y)}]))},
  {t:'note_messages',pk:['id'],insertOnly:1,rows:p=>p.notes.flatMap(n=>n.thread.map((m,i)=>[n.id+':'+i,{id:mid(p,n.id,i),note_id:nid(p,n.id),type:m.t,author_name:m.a||'',body:m.x,created_at:iso(m.d),tag:m.k||null}]))},
  {t:'todos',pk:['id'],rows:p=>(p.todos||[]).map((x,i)=>[x.id,{id:x.id,project_id:p.id,text:x.text,done:!!x.done,position:i}])},
  {t:'inspirations',pk:['id'],rows:p=>{const I=p.insp||{};return[
    ...(I.photos||[]).map(x=>[x.id,{id:x.id,project_id:p.id,type:'photo',path:pathOf.get(pk(p,x.src)),url:null,caption:x.cap||'',author_name:x.by||'',created_at:iso(x.d)}]),
    ...(I.links||[]).map(x=>[x.id,{id:x.id,project_id:p.id,type:'link',path:null,url:x.url,caption:x.note||'',author_name:x.by||'',created_at:iso(x.d)}])]}},
 ];
 // Co może zapisać klient (reszta jest odrzucana przez reguły bazy, więc jej nie wysyłamy).
 const CLIENT_OK={notes:['insert'],pins:['insert'],note_messages:['insert'],inspirations:['insert','delete']};
 const allowed=(t,op)=>!isClient||(CLIENT_OK[t]||[]).includes(op);

 // ---------- zdjęcia -----------------------------------------------------
 const imagesOf=p=>[...p.versions.flatMap(v=>shotsOf(v).map(s=>({src:v.images[s],path:()=>`${p.id}/v${v.n}/ujecie-${s}-${uuid().slice(0,8)}.jpg`,t:'version_images'}))),
  ...((p.insp&&p.insp.photos)||[]).map(x=>({src:x.src,path:()=>`${p.id}/inspiracje/${x.id}.jpg`,t:'inspirations'}))];
 async function upload(p,src,path){const blob=await (await fetch(src)).blob();
  const{error}=await sb.storage.from(BUCKET).upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:false});if(error)throw error;pathOf.set(pk(p,src),path)}

 // ---------- zapis różnic jednego projektu ------------------------------
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const byPk=(q,pk,row)=>{pk.forEach(k=>q=q.eq(k,row[k]));return q};
 const chk=({error})=>{if(error)throw error};
 async function syncProject(prev,cur){
  for(const im of imagesOf(cur))if(!pathOf.has(pk(cur,im.src))&&allowed(im.t,'insert'))await upload(cur,im.src,im.path());
  const before=new Map(TABLES.map(T=>[T.t,new Map(prev?T.rows(prev):[])])),after=new Map(TABLES.map(T=>[T.t,new Map(T.rows(cur))]));
  // usuwanie: od tabel podrzędnych do nadrzędnych
  for(const T of [...TABLES].reverse()){if(!allowed(T.t,'delete'))continue;const A=after.get(T.t);
   for(const[k,row]of before.get(T.t))if(!A.has(k)){chk(await byPk(sb.from(T.t).delete(),T.pk,row));
    if(T.t==='inspirations'&&row.path)await sb.storage.from(BUCKET).remove([row.path])}}
  // dodawanie i zmiany: od tabel nadrzędnych do podrzędnych
  for(const T of TABLES){const B=before.get(T.t),ins=[];
   for(const[k,row]of after.get(T.t)){const old=B.get(k);
    if(!old){if(allowed(T.t,'insert')&&!(isClient&&T.t==='note_messages'&&row.type!=='msg'))ins.push(row)}
    else if(!T.insertOnly&&!same(old,row)&&allowed(T.t,'update'))chk(await byPk(sb.from(T.t).update(row),T.pk,row))}
   if(ins.length)chk(await sb.from(T.t).upsert(ins,{onConflict:T.pk.join(','),ignoreDuplicates:true}))}
 }

 // ---------- kolejka zapisów -------------------------------------------
 let chain=Promise.resolve(),pending=0;const subs=new Set();let state={status:'saved',error:null};
 const emit=s=>{state={...state,...s};subs.forEach(f=>f(state))};
 function save(projects){
  const todo=projects.filter(p=>saved.get(p.id)!==p);if(!todo.length){if(!pending&&state.status!=='error')emit({status:'saved'});return chain}
  pending++;emit({status:'saving',error:null});
  chain=chain.then(async()=>{for(const p of todo){if(saved.get(p.id)===p)continue;await syncProject(saved.get(p.id)||null,p);saved.set(p.id,p)}})
   .then(()=>{if(--pending===0)emit({status:'saved'})},e=>{pending--;console.error('Błąd zapisu',e);emit({status:'error',error:e&&e.message||String(e)})});
  return chain}

 // ---------- wczytanie wszystkiego z bazy ------------------------------
 async function load(){
  // porcjami po 1000 wierszy (tyle Supabase oddaje najwyżej w jednym zapytaniu)
  const OPT=['note_reads','project_acceptances','legal_consents'];// nowe tabele: gdy migracji jeszcze nie ma, panel działa bez nich
  const q=async t=>{if(isClient&&(t==='project_work'||t==='todos'))return[];/* dane tylko dla stolarza */const out=[];for(let i=0;;i+=1000){const{data,error}=await sb.from(t).select('*').range(i,i+999);if(error){if(OPT.includes(t))return[];throw error}out.push(...(data||[]));if(!data||data.length<1000)return out}};
  const[P,W,V,VI,N,PI,M,TD,I,PM,PR,RD,AC,LC]=await Promise.all(['projects','project_work','versions','version_images','notes','pins','note_messages','todos','inspirations','project_members','profiles','note_reads','project_acceptances','legal_consents'].map(q));
  {const{data:co}=await sb.from('company_settings').select('*').maybeSingle();company=co||null}
  reads=new Map(RD.map(x=>[x.note_id,x.read_at]));const acBy=by0(AC,'project_id');
  // konta klientów do wyboru przy projekcie (stolarz widzi wszystkie, klient tylko siebie), najnowsze na górze
  clients=PR.filter(x=>x.role==='klient').sort((a,b)=>a.created_at<b.created_at?1:-1).map(x=>({id:x.id,name:x.full_name||'',email:x.email||'',created:x.created_at,joined:!!x.joined_at,legal:LC.filter(c=>c.user_id===x.id&&c.doc==='regulamin').sort((a,b)=>a.accepted_at<b.accepted_at?1:-1)[0]||null}));
  const urlOf=await sign([...VI.map(x=>x.path),...I.filter(x=>x.path).map(x=>x.path)]);
  const by=by0;
  const pmBy=by(PM,'project_id'),vBy=by(V,'project_id'),viBy=by(VI,'version_id'),nBy=by(N,'project_id'),piBy=by(PI,'version_id'),mBy=by(M,'note_id'),tBy=by(TD,'project_id'),iBy=by(I,'project_id'),wOf=new Map(W.map(w=>[w.project_id,w]));
  const projects=P.sort((a,b)=>a.created_at<b.created_at?-1:1).map(r=>{const p={id:r.id};const w=wOf.get(r.id);
   const reg=path=>{const u=urlOf.get(path)||'';if(u)pathOf.set(pk(p,u),path);return u};
   const versions=(vBy.get(r.id)||[]).sort((a,b)=>a.n-b.n).map(v=>{ids.set('v:'+r.id+':'+v.n,v.id);const images={},pins={};
    (viBy.get(v.id)||[]).forEach(x=>images[x.shot]=reg(x.path));(piBy.get(v.id)||[]).forEach(x=>pins[x.note_no]={x:+x.x,y:+x.y});
    return{n:v.n,date:v.created_at,images,pins}});
   const notes=(nBy.get(r.id)||[]).sort((a,b)=>a.no-b.no).map(n=>{ids.set('n:'+r.id+':'+n.no,n.id);
    const thread=(mBy.get(n.id)||[]).sort((a,b)=>a.created_at<b.created_at?-1:a.created_at>b.created_at?1:0).map((m,i)=>{ids.set('m:'+r.id+':'+n.no+':'+i,m.id);
     const o={t:m.type,a:m.author_name,d:m.created_at,x:m.body};if(m.tag)o.k=m.tag;if(m.author_id)o.u=m.author_id;return o});
    if(!thread.length)thread.push({t:'msg',a:'',d:n.created_at,x:''});
    return{id:n.no,kind:n.kind,parent:n.parent_no,name:n.name,shot:n.shot,from:n.from_version,addedIn:n.added_in,closedIn:n.closed_in,filed:n.filed,thread}});
   const ins=(iBy.get(r.id)||[]).sort((a,b)=>a.created_at<b.created_at?-1:1);
   Object.assign(p,{name:r.name,archived:r.archived,nid:r.next_note_no,clientLock:r.client_notes_locked,
    client:{name:r.client_name,phone:r.client_phone,email:r.client_email,address:r.client_address,cnote:r.client_note},
    work:w?{fronts:w.fronts,carcass:w.carcass,top:w.top,hardware:w.hardware,appliances:w.appliances,quote:w.quote==null?'':String(w.quote),deposit:w.deposit==null?'':String(w.deposit),depPaid:w.deposit_paid,deadline:w.deadline||'',wnote:w.note}:{},
    todos:(tBy.get(r.id)||[]).sort((a,b)=>a.position-b.position).map(x=>({id:x.id,text:x.text,done:x.done})),
    insp:{photos:ins.filter(x=>x.type==='photo').map(x=>({id:x.id,src:reg(x.path),cap:x.caption,by:x.author_name,uid:x.author_id,d:x.created_at})),
          links:ins.filter(x=>x.type==='link').reverse().map(x=>({id:x.id,url:x.url,note:x.caption,by:x.author_name,uid:x.author_id,d:x.created_at}))},
    members:(pmBy.get(r.id)||[]).map(x=>x.user_id),versions,notes,acc:accOf(acBy.get(r.id))});
   return p}).filter(p=>p.versions.length);
  projects.forEach(p=>saved.set(p.id,p));
  return projects}

 // Podpisane linki (porcjami po 100): ścieżka pliku → adres.
 async function sign(paths){const urlOf=new Map();
  for(let i=0;i<paths.length;i+=100){const{data,error}=await sb.storage.from(BUCKET).createSignedUrls(paths.slice(i,i+100),URL_TTL);if(error)throw error;
   (data||[]).forEach(x=>{if(x.signedUrl)urlOf.set(x.path,x.signedUrl)})}
  return urlOf}
 // Nowe linki do wszystkich znanych zdjęć. Zwraca: „id projektu|stary adres” → nowy adres.
 // Stary adres zostaje w pathOf, bo ostatnio zapisany projekt jeszcze go używa.
 async function resign(){const all=[...pathOf.entries()],urlOf=await sign([...new Set(all.map(e=>e[1]))]),swap=new Map();
  for(const[k,path]of all){const i=k.indexOf('|'),pid=k.slice(0,i),u=urlOf.get(path);if(u&&u!==k.slice(i+1)){pathOf.set(pid+'|'+u,path);swap.set(k,u)}}
  return swap}
 // Odczytanie wątku: zapis od razu, poza kolejką zmian projektu.
 async function markRead(noteUuid,at,uid){const{error}=await sb.from('note_reads').upsert({note_id:noteUuid,user_id:uid,read_at:at},{onConflict:'note_id,user_id'});if(error)console.warn('note_reads',error.message)}
 // Akceptacja wersji przez klienta: wpis tworzy baza (data, autor), potem odczyt akceptacji projektu.
 async function accept(p,n,statement){const version_id=ids.get('v:'+p.id+':'+n);if(!version_id)throw new Error('Ta wersja nie jest jeszcze zapisana. Odśwież stronę.');
  const{error}=await sb.from('project_acceptances').insert({project_id:p.id,version_id,statement});if(error)throw error;
  const{data,error:e2}=await sb.from('project_acceptances').select('*').eq('project_id',p.id);if(e2)throw e2;return accOf(data)}
 // Dane firmy: zapis od razu (tylko stolarz, pilnuje tego RLS).
 async function saveCompany(c){const{data,error}=await sb.from('company_settings').update(c).eq('id',true).select().maybeSingle();if(error)throw error;
  if(!data)throw new Error('Nie udało się zapisać: brak uprawnień albo tabeli company_settings (migracja).');company=data;return data}
 return{load,save,resign,markRead,accept,saveCompany,get company(){return company},noteId:(pid,no)=>ids.get('n:'+pid+':'+no),get reads(){return reads},get clients(){return clients},subscribe:f=>{subs.add(f);f(state);return()=>subs.delete(f)},get busy(){return pending>0}}}

// Podmiana adresów zdjęć w projekcie (sw: „id projektu|stary adres” → nowy adres).
function swapUrls(p,sw){let ch=false;const g=src=>{const u=sw.get(p.id+'|'+src);if(u){ch=true;return u}return src};
 const versions=p.versions.map(v=>{const images={};for(const k in v.images)images[k]=g(v.images[k]);return{...v,images}});
 const insp=p.insp?{...p.insp,photos:(p.insp.photos||[]).map(x=>({...x,src:g(x.src)}))}:p.insp;
 return ch?{...p,versions,insp}:p}

// Hook dla panelu: wczytuje projekty i zapisuje każdą zmianę.
function useStore(user,role){
 const isClient=role==='klient';
 const store=React.useMemo(()=>sb&&user?createStore(sb,{isClient}):null,[user&&user.id,isClient]);
 const[projects,setProjects]=useState(null),[clients,setClients]=useState([]),[company,setCompany]=useState(null),[reads,setReads]=useState(()=>new Map()),[loadErr,setLoadErr]=useState(''),[save,setSave]=useState({status:'saved',error:null}),[tick,setTick]=useState(0);
 useEffect(()=>{if(!store)return;setProjects(null);setLoadErr('');let live=true;
  store.load().then(ps=>{if(live){setClients(store.clients);setCompany(store.company);setReads(store.reads);setProjects(ps)}},e=>{if(live)setLoadErr(e&&e.message||String(e))});
  const off=store.subscribe(setSave);return()=>{live=false;off()}},[store,tick]);
 // Odnawianie linków do zdjęć, zanim wygasną (zmienia tylko adresy zdjęć, nie dane projektu).
 useEffect(()=>{if(!store)return;let last=Date.now(),busy=false;
  const run=async()=>{if(busy)return;busy=true;try{const sw=await store.resign();last=Date.now();if(sw.size)setProjects(ps=>ps&&ps.map(p=>swapUrls(p,sw)))}catch(e){console.warn('Nie udało się odnowić linków do zdjęć',e)}finally{busy=false}};
  const iv=setInterval(run,URL_REFRESH),vis=()=>{if(document.visibilityState==='visible'&&Date.now()-last>URL_REFRESH)run()};
  document.addEventListener('visibilitychange',vis);return()=>{clearInterval(iv);document.removeEventListener('visibilitychange',vis)}},[store,tick]);
 const timer=useRef(null);
 useEffect(()=>{if(!store||!projects)return;clearTimeout(timer.current);setSave(x=>x.status==='error'||x.status==='saving'?x:{...x,status:'saving'});timer.current=setTimeout(()=>{timer.current=null;store.save(projects)},600);
  return()=>{}},[store,projects]);
 useEffect(()=>{const h=e=>{if(store&&(store.busy||timer.current)){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',h);return()=>window.removeEventListener('beforeunload',h)},[store]);
 // nowe lub zmienione konto klienta (po zaproszeniu) trafia na górę listy
 const addClient=c=>setClients(cs=>[c,...cs.filter(x=>x.id!==c.id)]);
 // Nieprzeczytane: wiadomość od drugiej strony nowsza niż ostatnie otwarcie wątku.
 const me=user&&user.id,readAt=(p,n)=>{const id=store&&store.noteId(p.id,n.id);return id?reads.get(id):undefined};
 const unread=(p,n)=>{const l=lastOther(n,me);if(!l)return false;const r=readAt(p,n);return !r||l>+new Date(r)};
 const markRead=(p,n)=>{const id=store&&store.noteId(p.id,n.id),l=lastOther(n,me);if(!id||!l||!unread(p,n))return;
  const at=new Date(Math.max(Date.now(),l+1)).toISOString();setReads(m=>new Map(m).set(id,at));store.markRead(id,at,me)};
 const isNewFor=(since)=>m=>fromOther(m,me)&&(!since||+new Date(m.d)>+new Date(since));
 const accept=async(p,n,text)=>{const acc=await store.accept(p,n,text);setProjects(ps=>ps.map(q=>q.id===p.id?{...q,acc}:q));return acc};
 const saveCompany=async c=>{const d=await store.saveCompany(c);setCompany(d);return d};
 const rd={unread,markRead,readAt,isNewFor};
 return{projects,setProjects,clients,addClient,company,saveCompany,rd,accept,loadErr,reload:()=>setTick(t=>t+1),save,retry:()=>store&&projects&&store.save(projects)}}
