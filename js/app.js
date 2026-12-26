// Główny panel: lista uwag, projekty, wersje, okna dialogowe.
function Panel({user,role,onOut,projects,setProjects,clients=[],onClient=()=>{},company=null,saveCompany,rd=RD0,save,retry}){const isClient=role==='klient';
 const[ib,setIb]=useState(null),[ac,setAc]=useState(null),[coOpen,setCoOpen]=useState(false);// okno z linkiem zaproszenia, formularz w „Konto klienta”
 const newNp=()=>({name:'',imgs:[],err:'',mode:'new'});
 // Podobni klienci w bazie do tego, co stolarz wpisuje jako nowego klienta (żeby nie dublować kont).
 const dupOf=(cn,ce)=>{const n=(cn||'').trim().toLowerCase(),e=(ce||'').trim().toLowerCase(),ep=e.split('@')[0];
  return clients.filter(c=>{const m=(c.email||'').toLowerCase(),k=(c.name||'').toLowerCase();return(e&&m===e)||(n.length>=3&&k.includes(n))||(ep.length>=3&&m.split('@')[0].startsWith(ep))}).slice(0,3)};
 const fromQ=q=>q.includes('@')?{name:'',email:q}:{name:q,email:''};
 const[tab,setTab]=useState('todo'),[lt,setLt]=useState('todo'),[pid,setPid]=useState(null),[ver,setVer]=useState(1),[shot,setShot]=useState(1),[sel,setSel]=useState(null),[d,setD]=useState(null),[np,setNp]=useState(null),[adding,setAdding]=useState(null),[del,setDel]=useState(false),[ptab,setPtab]=useState('viz'),[moving,setMoving]=useState(null),[tx,setTx]=useState(null),[flt,setFlt]=useState([]),[fo,setFo]=useState(false),[ti,setTi]=useState(''),[cshow,setCshow]=useState(false),[itab,setItab]=useState('photos'),[lb,setLb]=useState(null),[iby,setIby]=useState('Klient'),[lu,setLu]=useState(''),[ln,setLn]=useState(''),[ierr,setIerr]=useState(''),[hide,setHide]=useState(false),[thm,setThm]=useState(()=>{try{return localStorage.getItem('ps-theme')==='dark'?'dark':'warm'}catch(e){return'warm'}}),[pt,setPt]=useState('active');
 const P=projects.find(p=>p.id===pid),L=P&&lat(P),V=P&&P.versions.find(x=>x.n===ver)||L,isL=P&&ver===L.n;
 const all=projects.filter(p=>!p.archived).flatMap(p=>p.notes.filter(n=>n.kind!=='comment').map(n=>({p,n}))),stL=({p,n})=>st(n,lat(p).n);
 const inTodo=e=>stL(e)==='open'||e.n.filed===false;
 const todo=all.filter(inTodo),doneL=all.filter(e=>!inTodo(e)),ready=todo.filter(e=>stL(e)!=='open'),todoN=todo.length,doneN=doneL.length;
 const usedClients=new Set(projects.flatMap(p=>p.members||[]));
 const fileDone=()=>{const ks=new Set(ready.map(({p,n})=>p.id+'-'+n.id));setProjects(ps=>ps.map(p=>({...p,notes:p.notes.map(n=>ks.has(p.id+'-'+n.id)?{...n,filed:true}:n)})))};
 useEffect(()=>{const id=d?'mthread':'thread';if((d?d.sel:(sel||tx))&&innerWidth<900)setTimeout(()=>{const e=document.getElementById(id);e&&e.scrollIntoView({behavior:'smooth',block:'nearest'})},60)},[sel,tx,d&&d.sel]);
 useEffect(()=>{document.documentElement.setAttribute('data-theme',thm);try{localStorage.setItem('ps-theme',thm)}catch(e){}},[thm]);
 // Telefon: aktywna zakładka i wersja mają być widoczne w przewijanym rzędzie.
 useEffect(()=>{document.querySelectorAll('.ptabs .on,.vers .on').forEach(b=>{const r=b.parentElement;if(r.scrollWidth>r.clientWidth)r.scrollLeft=b.offsetLeft-r.offsetLeft-(r.clientWidth-b.offsetWidth)/2})},[pid,ver,ptab]);
 const addRef=useRef(null),nph=P&&P.insp?P.insp.photos.length:0;
 useEffect(()=>{const h=e=>{if(!(ptab==='insp'&&itab==='photos'&&pid))return;const fs=[...((e.clipboardData&&e.clipboardData.items)||[])].filter(i=>i.kind==='file'&&i.type.indexOf('image/')===0).map(i=>i.getAsFile()).filter(Boolean);if(fs.length){e.preventDefault();addRef.current(fs)}};window.addEventListener('paste',h);return()=>window.removeEventListener('paste',h)},[ptab,itab,pid]);
 useEffect(()=>{if(lb==null)return;const h=e=>{if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;const n=Math.max(nph,1);if(e.key==='Escape')setLb(null);if(e.key==='ArrowRight')setLb(x=>(x+1)%n);if(e.key==='ArrowLeft')setLb(x=>(x-1+n)%n)};window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[lb,nph]);
 const setProj=(id,fn)=>setProjects(ps=>ps.map(p=>p.id===id?fn(p):p));
 const upd=(id,nid,fn)=>setProj(id,p=>({...p,notes:p.notes.map(n=>n.id===nid?fn(n):n)}));
 const add=(id,nid,x)=>upd(id,nid,n=>({...n,thread:[...n.thread,{t:'msg',a:isClient?'Klient':'Stolarz',x,d:new Date().toISOString()}]}));
 const setStatus=(p,nid,k)=>{const nv=lat(p).n,now=new Date().toISOString();
  upd(p.id,nid,n=>{let a=n.addedIn,c=n.closedIn,x,kind='issue';
   if(k==='info'){kind='comment';x='Oznaczono jako komentarz'}
   else if(k==='open'){a=null;c=null;x='Przywrócono do poprawy'}
   else if(k==='done'){if(a==null)a=nv;x=n.closedIn!=null?'Temat otwarty ponownie':'Poprawiono w wersji '+a;c=null}
   else{if(a==null)a=nv;c=nv;x='Temat zamknięty'}
   return{...n,kind,addedIn:a,closedIn:c,filed:k==='open'||st(n,nv)==='open'?false:n.filed,thread:[...n.thread,{t:'ev',x,d:now}]}})};
 const movePin=(p,id,x,y)=>setProj(p.id,q=>({...q,versions:q.versions.map(v=>v.n===lat(p).n?{...v,pins:{...v.pins,[id]:{x,y}}}:v)}));
 const setKind=(p,nid,k)=>upd(p.id,nid,n=>({...n,kind:k,thread:[...n.thread,{t:'ev',x:k==='comment'?'Zmieniono typ na komentarz':'Zmieniono typ na uwagę do poprawy',d:new Date().toISOString()}]}));
 const setF=(g,k,v)=>setProj(P.id,p=>({...p,[g]:{...p[g],[k]:v}}));
 const fld=(g,k,l,t,ph)=>html`<div class="fld" key=${g+k}><label>${l}</label>${t==='ta'?html`<textarea value=${P[g][k]||''} readOnly=${isClient} onInput=${e=>setF(g,k,e.target.value)}></textarea>`:t==='chk'?html`<label class="chk"><input type="checkbox" checked=${!!P[g][k]} disabled=${isClient} onChange=${e=>setF(g,k,e.target.checked)}/>Tak</label>`:html`<input class="txt" type=${t||'text'} value=${P[g][k]||''} placeholder=${ph||''} readOnly=${isClient} onInput=${e=>setF(g,k,e.target.value)}/>`}</div>`;
 const openProj=(p,n)=>{setLb(null);setShErr('');setFlt([]);setPtab('viz');setMoving(null);setTab('projects');setPid(p.id);setVer(lat(p).n);setShot(n?n.shot:shotsOf(lat(p))[0]);setSel(n?n.id:null);setAdding(null);setDel(false)};
 const start=(p,n)=>setD({pid:p.id,shot:n?n.shot:(p.id===pid?shot:shotsOf(lat(p))[0]),files:{},names:{},pins:JSON.parse(JSON.stringify(lat(p).pins)),inc:{},conf:{},err:'',sel:n?n.id:null});
 const apply=async(s,src,name)=>{const Q=projects.find(p=>p.id===d.pid),QL=lat(Q);setD(p=>({...p,busy:1,err:''}));
  try{const[A,B]=await Promise.all([gray(QL.images[s]),gray(src)]),pins={},conf={};
   Q.notes.filter(n=>n.shot===s&&QL.pins[n.id]).forEach(n=>{const o=QL.pins[n.id],r=match(A,B,o.x/100*GW,o.y/100*GH);pins[n.id]={x:clamp(r.x/GW*100),y:clamp(r.y/GH*100)};conf[n.id]=r.sc});
   setD(p=>({...p,busy:0,shot:s,files:{...p.files,[s]:src},names:{...p.names,[s]:name},pins:{...p.pins,...pins},conf:{...p.conf,...conf}}))}
  catch(e){setD(p=>({...p,busy:0,err:'Nie udało się wczytać zdjęcia.'}))}};
 const pickFile=async(s,e)=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!okT(f)){setD(p=>({...p,err:'Dozwolone formaty: JPG, PNG, WebP.'}));return}
  try{apply(s,await prep(f),f.name)}catch(x){setD(p=>({...p,err:'Nie udało się wczytać zdjęcia.'}))}};
 const publish=()=>{const Q=projects.find(p=>p.id===d.pid),QL=lat(Q),nv=QL.n+1,now=new Date().toISOString(),images={};
  shotsOf(QL).forEach(s=>images[s]=d.files[s]||QL.images[s]);
  setProj(Q.id,p=>({...p,versions:[...p.versions,{n:nv,date:now,images,pins:d.pins}],
   notes:p.notes.map(n=>d.inc[n.id]&&n.addedIn==null?{...n,addedIn:nv,filed:false,thread:[...n.thread,{t:'ev',x:'Poprawiono w wersji '+nv,d:now}]}:n)}));
  if(Q.id===pid)setVer(nv);setD(null)};
 const addFiles=async fs=>{const ok=[...fs].filter(okT);if(ok.length<fs.length)setNp(p=>({...p,err:'Pominięto pliki w niedozwolonym formacie (JPG, PNG, WebP).'}));
  for(const f of ok){try{const src=await prep(f);setNp(p=>p.imgs.length<4?{...p,imgs:[...p.imgs,{src,name:f.name}]}:{...p,err:'Maksymalnie 4 ujęcia w projekcie.'})}catch(e){setNp(p=>({...p,err:'Nie udało się wczytać '+f.name}))}}};
 // Pierwsze zdjęcia w projekcie założonym bez zdjęć: trafiają do jego obecnej wersji.
 const[shErr,setShErr]=useState('');
 const addShots=async fs=>{const id=P.id,all=[...fs],ok=all.filter(okT).slice(0,4),srcs=[];
  setShErr(all.some(f=>!okT(f))?'Pominięto pliki w niedozwolonym formacie (JPG, PNG, WebP).':all.length>4?'Dodano pierwsze 4 zdjęcia. Więcej ujęć nie zmieści się w projekcie.':'');
  for(const f of ok){try{srcs.push(await prep(f))}catch(e){setShErr('Nie udało się wczytać '+f.name)}}
  if(!srcs.length)return;
  setProj(id,p=>hasShots(p)?p:{...p,versions:p.versions.map(v=>v===lat(p)?{...v,images:Object.fromEntries(srcs.map((s,i)=>[i+1,s]))}:v)});setShot(1)};
 // Nowy klient z e-mailem: najpierw konto i link zaproszenia (funkcja Supabase), potem projekt.
 const create=async()=>{let cid=np.mode==='pick'?np.cid:null,cn=(np.cn||'').trim(),ce=(np.ce||'').trim(),inv=null;const name=np.name.trim();
  if(np.mode==='new'&&ce){if(!EMAIL_OK(ce)){setNp({...np,err:'Wpisz poprawny adres e-mail klienta albo zostaw pole puste.'});return}
   setNp(p=>({...p,busy:true,err:''}));
   try{const r=await inviteClient({email:ce,name:cn});cid=r.client.id;ce=r.client.email;cn=cn||r.client.name;onClient(r.client);
    inv={name:cn,email:ce,project:name,url:r.link?inviteUrl(r.link):null,existing:r.existing}}
   catch(e){setNp(p=>({...p,busy:false,err:e.message}));return}}
  const id=uuid(),images={};np.imgs.forEach((m,i)=>images[i+1]=m.src);
  const p={id,name,nid:1,notes:[],todos:[],members:cid?[cid]:[],client:{name:cn,email:ce,phone:np.cp||'',address:np.ca||''},work:{},versions:[{n:1,date:new Date().toISOString(),images,pins:{}}]};
  setProjects(ps=>[...ps,p]);setNp(null);openProj(p);if(inv)setIb(inv)};
 const addNote=()=>{const p=projects.find(x=>x.id===adding.pid),Lp=lat(p),id=p.nid,now=new Date().toISOString(),cm=adding.kind==='comment',tx=adding.text.trim();
  setProj(p.id,q=>({...q,nid:q.nid+1,notes:[...q.notes.map(n=>adding.parent&&n.id===adding.parent?{...n,thread:[...n.thread,{t:'ev',k:'c',x:'Dodano niebieski komentarz (nr '+id+'): '+tx,d:now}]}:n),
   {id,kind:cm?'comment':'issue',parent:adding.parent||null,name:'',shot:adding.shot,from:Lp.n,addedIn:null,closedIn:null,thread:[{t:'msg',a:cm?'Stolarz':'Klient',d:now,x:tx}]}],
   versions:q.versions.map(v=>v.n===Lp.n?{...v,pins:{...v.pins,[id]:{x:adding.x,y:adding.y}}}:v)}));setAdding(null);if(tab==='projects')setSel(id)};
 const delNote=(p,nid)=>{setProj(p.id,q=>({...q,notes:q.notes.filter(x=>x.id!==nid),versions:q.versions.map(v=>{const pn={...v.pins};delete pn[nid];return{...v,pins:pn}})}));setSel(null);setMoving(null)};
 const info=(p,id)=>{const n=p.notes.find(x=>x.id===id);return n&&{t:lbl(n),x:n.thread[0].x}};
 const SegBtns=(s,fn,dis,two)=>(two?[['open','Do poprawy'],['done','Poprawiono w tej wersji']]:[['open','Do poprawy'],['done','Poprawiono'],['closed','Zamknięty']]).map(([k,l])=>html`<button key=${k} class=${(s===k?'on ':'')+k} disabled=${dis} onClick=${()=>fn(k)}>${l}</button>`);
 const cur=P&&P.notes.find(n=>n.id===sel);
 // Otwarty wątek (w projekcie albo rozwinięty na liście uwag) zostaje oznaczony jako przeczytany.
 // „seen” pamięta poprzednie odczytanie, żeby w otwartym wątku wyróżnić nowe wiadomości.
 const[seen,setSeen]=useState(null);
 const openT=cur?{p:P,n:cur}:tx?all.find(e=>e.p.id+'-'+e.n.id===tx)||null:null,openK=openT?openT.p.id+':'+openT.n.id:'';
 useEffect(()=>{if(!openT)return;setSeen({k:openK,at:rd.readAt(openT.p,openT.n)});rd.markRead(openT.p,openT.n)},[openK]);
 const seenFor=(p,n)=>seen&&seen.k===p.id+':'+n.id?rd.isNewFor(seen.at):()=>false;
 const nU=p=>p.notes.filter(n=>rd.unread(p,n)).length,totU=projects.filter(p=>!p.archived).reduce((a,p)=>a+nU(p),0);
 const accL=p=>(p.acc||[]).slice(-1)[0];
 // Wersja zaakceptowana przez klienta jest zamrożona (pilnuje tego też baza).
 const frozenV=(p,vn)=>(p.acc||[]).some(a=>a.n===vn);

 const pinsOf=(p,sh,vn,useF)=>{const vv=p.versions.find(x=>x.n===vn),isLp=vn===lat(p).n;return p.notes.filter(n=>n.shot===sh&&vv.pins[n.id]&&n.from<=vn&&(!useF||!flt.length||flt.includes(st(n,vn))||n.id===sel)).map(n=>({id:n.id,status:st(n,vn),drag:moving===n.id&&isLp,unread:rd.unread(p,n),...vv.pins[n.id]}))};
 const ThreadFor=(p,n,vn,onBack,bl,openLink)=>{const Lp=lat(p),isLp=vn===Lp.n,mv=moving===n.id&&isLp,s=st(n,vn),cm=n.kind==='comment',fz=isLp&&!cm&&frozenV(p,vn);
  return html`<${Thread} key=${p.id+'-'+n.id} tid="thread" cname=${(p.client.name||'').trim()} backLabel=${bl} note=${n} s=${s} openLink=${openLink} isNew=${seenFor(p,n)}
   links=${cm?[]:p.notes.filter(c=>c.kind==='comment'&&c.parent===n.id)} parent=${cm&&n.parent?p.notes.find(x=>x.id===n.parent):null}
   sub=${'Ujęcie '+n.shot+' · wersja '+vn+(isLp?'':' (starsza)')} ph=${isClient?'Napisz do stolarza…':'Napisz do klienta…'}
   onStatus=${!isClient&&!cm?k=>setStatus(p,n.id,k):null} statusDis=${!isLp||fz}
   ctl=${(mv||!isLp||fz)&&!isClient&&html`<div class="ctl">${fz&&html`<p class="meta" style=${{margin:0}}>Klient zaakceptował wersję ${vn}, więc jest zamrożona. Zmiany wprowadzisz w nowej wersji (przycisk „⬆ Nowa wersja” pod zdjęciem).</p>`}${mv&&html`<p class="ok" style=${{margin:0}}>Przeciągnij pinezkę albo kliknij nowe miejsce na zdjęciu, potem „Gotowe”.</p>`}${!isLp&&html`<p class="meta" style=${{margin:0}}>To starsza wersja. Status zmienisz w najnowszej wersji (${Lp.n}).</p>`}</div>`}
   hdr=${!isClient&&isLp&&!fz&&html`<button class=${'btn sm '+(mv?'':'sec')} onClick=${()=>{setShot(n.shot);setMoving(mv?null:n.id)}}>${mv?'✓ Gotowe':'✥ Przesuń pinezkę'}</button>`}
   acts=${!isClient&&isLp&&html`${!cm&&s==='open'&&!fz&&html`<button class="btn sm sec" onClick=${()=>start(p,n)}>⬆ Wgraj poprawkę</button>`}${s==='done'&&!fz&&html`<button class="btn sm sec" onClick=${()=>setStatus(p,n.id,'closed')}>Zamknij temat</button>`}
    ${!cm&&html`<button class="btn sm sec cm" onClick=${()=>{setMoving(null);setShot(n.shot);setAdding({pid:p.id,parent:n.id,kind:'comment',text:'',shot:n.shot})}}>＋ Niebieski komentarz</button>`}
    ${cm&&html`<button class="btn sm sec" onClick=${()=>delNote(p,n.id)}>Usuń komentarz</button>`}`}
   onBack=${onBack} onReply=${x=>add(p.id,n.id,x)} onRename=${isClient?null:x=>upd(p.id,n.id,m=>({...m,name:x}))}/>`};
 const Exp=(p,n)=>{const Lp=lat(p),mv=moving===n.id,ad=adding&&adding.parent===n.id&&adding.pid===p.id,pins=pinsOf(p,n.shot,Lp.n);
  if(ad&&adding.x!=null)pins.push({id:-1,lab:'＋',status:'info',x:adding.x,y:adding.y});
  return html`<div class="exp"><div class="grid"><div><${Stage} src=${Lp.images[n.shot]} sel=${n.id} hide=${hide&&!mv&&!ad} onHide=${()=>setHide(!hide)} cshow=${cshow} onCom=${()=>setCshow(!cshow)} info=${id=>info(p,id)} pins=${pins}
   onMove=${mv?(id,x,y)=>movePin(p,id,x,y):null} onAdd=${ad?(x,y)=>setAdding({...adding,x,y}):mv?(x,y)=>movePin(p,n.id,x,y):null}/><p class="meta">Ujęcie ${n.shot} · wersja ${Lp.n}</p></div>
   <div>${ad?AddPanel():ThreadFor(p,n,Lp.n,()=>{setTx(null);setMoving(null)},'← Zwiń')}</div></div></div>`};
 const Item=({p,n})=>{const s=st(n,lat(p).n),pn=lat(p).pins[n.id],key=p.id+'-'+n.id,ex=tx===key,u=rd.unread(p,n);return html`<div class="item" key=${key}><div class=${'card'+(u?' unread':'')}>
  ${isClient?html`<span class=${'dot '+(s==='open'?'open':s)} aria-hidden="true"></span>`:s!=='open'?html`<button class="undo" title="Cofnij do „Do zrobienia”" aria-label="Cofnij do „Do zrobienia”" onClick=${()=>setStatus(p,n.id,'open')}>↩</button>`:html`<input class="tick" type="checkbox" aria-label="Oznacz jako zrobione" checked=${false} onChange=${()=>setStatus(p,n.id,'done')}/>`}
  <button class="main" onClick=${()=>{setTx(ex?null:key);setMoving(null)}}><div class="thumb"><img src=${lat(p).images[n.shot]} alt=""/>${pn&&html`<i class=${s} style=${{left:pn.x+'%',top:pn.y+'%'}}></i>`}</div>
   <div><b>${lbl(n)}</b>${u&&html` <span class="nw">Nowe</span>`} <span class="bd">${s==='open'?'Do poprawy':s==='done'?'Poprawiono w wersji '+n.addedIn:'Zamknięte'}</span><p>${n.thread[0].x}</p><span class="meta">${p.name} · Nr ${n.id} · Ujęcie ${n.shot} · Wersja ${n.from} · ${n.thread.filter(m=>m.t==='msg').length-1} odp.</span></div></button>
  <div class="side"><button class="ico" title="Otwórz w projekcie" aria-label="Otwórz w projekcie" onClick=${()=>openProj(p,n)}>↗</button></div></div>${ex&&Exp(p,n)}</div>`};
 const Todo=()=>{const Ls=lt==='todo'?todo:doneL;return html`<div><div class="bar"><h1>Lista uwag</h1><div class="seg">
  <button class=${lt==='todo'?'on':''} onClick=${()=>setLt('todo')}>Do zrobienia (${todoN})</button><button class=${lt==='done'?'on':''} onClick=${()=>setLt('done')}>Zrobione (${doneN})</button></div></div>
  ${Ls.length?html`<div class="list">${Ls.map(e=>Item(e))}</div>${lt==='todo'&&ready.length>0&&!isClient&&html`<div style=${{display:'flex',justifyContent:'flex-end',marginTop:16}}><button class="btn" onClick=${fileDone}>Przenieś poprawione do „Zrobione” (${ready.length})</button></div>`}`:html`<div class="empty">${!projects.length?isClient?'Nie masz jeszcze dostępu do żadnego projektu. Poproś stolarza o dostęp.':'Brak projektów. Utwórz pierwszy w zakładce „Projekty”.':lt==='todo'?'Brak uwag do poprawy.':'Nic jeszcze nie zrobiono.'}</div>`}</div>`};
 const seedDemo=()=>setProjects(ps=>[...ps,...[demo,kuchnia,lazienka].map(p0=>{const p=JSON.parse(JSON.stringify(p0));
  return{...p,id:uuid(),todos:(p.todos||[]).map(t=>({...t,id:uuid()})),insp:{photos:((p.insp&&p.insp.photos)||[]).map(x=>({...x,id:uuid()})),links:((p.insp&&p.insp.links)||[]).map(x=>({...x,id:uuid()}))}}})]);
 const List=()=>{const act=projects.filter(p=>!p.archived),arc=projects.filter(p=>p.archived),Ls=pt==='active'?act:arc;
  return html`<div><div class="bar"><h1>Projekty</h1><div class="acts"><div class="seg"><button class=${pt==='active'?'on':''} onClick=${()=>setPt('active')}>Aktywne (${act.length})</button><button class=${pt==='arch'?'on':''} onClick=${()=>setPt('arch')}>Zarchiwizowane (${arc.length})</button></div>
   ${!isClient&&html`<button class="btn" onClick=${()=>setNp(newNp())}>＋ Nowy projekt</button>`}</div></div>
  <div class="pgrid">${Ls.map(p=>html`<div class="pc" key=${p.id}><button class="pcm" onClick=${()=>openProj(p)}>${hasShots(p)?html`<div class="thumb"><img src=${lat(p).images[shotsOf(lat(p))[0]]} alt=""/></div>`:html`<div class="thumb none">Brak zdjęcia</div>`}
   <div><b>${p.name}</b>${nU(p)>0&&html` <span class="nw">${nU(p)} ${nowe(nU(p))}</span>`}<p class="meta" style=${{margin:0}}>${hasShots(p)?`Wersja ${lat(p).n} · ${shotsOf(lat(p)).length} ${shotsOf(lat(p)).length===1?'ujęcie':'ujęcia'} · do zrobienia: ${p.notes.filter(n=>st(n,lat(p).n)==='open').length}`:'Bez wizualizacji'}${p.clientLock?' · uwagi klienta wyłączone':''}${accL(p)?(accL(p).n===lat(p).n?' · ✓ zaakceptowany przez klienta':' · zaakceptowana wersja '+accL(p).n):''}</p></div></button>
   ${p.archived&&html`<button class="btn sm sec" onClick=${()=>setProj(p.id,q=>({...q,archived:false}))}>Przywróć z archiwum</button>`}</div>`)}
   ${pt==='active'&&!isClient&&!projects.length&&html`<button class="pc newp" onClick=${seedDemo}><span>Dodaj przykładowe projekty<br/><small>Trzy projekty ze zdjęciami do wypróbowania panelu</small></span></button>`}
   ${pt==='active'&&!isClient&&html`<button class="pc newp" onClick=${()=>setNp(newNp())}><span>＋ Nowy projekt<br/><small>Wystarczy nazwa, zdjęcia możesz dodać później</small></span></button>`}</div>
  ${pt==='arch'&&!arc.length&&html`<div class="empty">Brak zarchiwizowanych projektów.</div>`}</div>`};
 const FOPT=[['open','Aktywne'],['done','Poprawione'],['closed','Zakończone'],['info','Komentarze']];
 const AddPanel=()=>{const cm=adding.kind==='comment',par=adding.parent&&projects.find(x=>x.id===adding.pid).notes.find(n=>n.id===adding.parent);
  return html`<div class="panel"><b>${cm?'Nowy komentarz stolarza':'Nowa uwaga klienta'}</b>
   ${par&&html`<p class="meta" style=${{margin:'4px 0 0'}}>Powiązany z: ${lbl(par)}</p>`}
   ${!adding.parent&&html`<div class="seg" style=${{margin:'8px 0'}}>${[['issue','Uwaga klienta','open'],['comment','Komentarz stolarza','info']].map(([k,l,c])=>html`<button key=${k} class=${(adding.kind===k?'on ':'')+c} onClick=${()=>setAdding({...adding,kind:k})}>${l}</button>`)}</div>`}
   <p class="meta">${adding.x==null?'Kliknij na zdjęciu miejsce, w którym ma stanąć pinezka.':'Pinezka ustawiona. Kliknij w inne miejsce, aby ją przenieść.'}</p>
   <textarea placeholder=${cm?'np. Tutaj będzie kolizja, jeśli zmienimy front po drugiej stronie.':'Treść uwagi klienta…'} value=${adding.text} onInput=${e=>setAdding({...adding,text:e.target.value})}></textarea>
   <div class="acts"><button class="btn" disabled=${adding.x==null||!adding.text.trim()} onClick=${addNote}>Dodaj</button><button class="btn sec" onClick=${()=>setAdding(null)}>Anuluj</button></div></div>`};
 const NoShots=()=>html`<div class="panel noshots"><b>Projekt nie ma jeszcze wizualizacji</b>
  <p class="meta">Dane klienta, materiały i zadania możesz uzupełniać już teraz. Klient zobaczy projekt, gdy dodasz pierwsze zdjęcie.</p>
  <label class="file drop" onDragOver=${e=>e.preventDefault()} onDrop=${e=>{e.preventDefault();addShots(e.dataTransfer.files)}}><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange=${e=>{addShots(e.target.files);e.target.value=''}}/>
   <b>Dodaj zdjęcia ujęć (do 4)</b><br/><span class="meta">JPG, PNG lub WebP. Każde zdjęcie to osobne ujęcie.</span></label>${shErr&&html`<div class="err">${shErr}</div>`}</div>`;
 const Viz=()=>{if(!shotsOf(V).length)return NoShots();const shots=shotsOf(V),pins=pinsOf(P,shot,ver,1),mv=cur&&moving===cur.id&&isL;
  if(adding&&adding.pid===P.id&&adding.x!=null&&shot===adding.shot)pins.push({id:-1,lab:'＋',status:adding.kind==='comment'?'info':'open',x:adding.x,y:adding.y});
  const vis=P.notes.filter(n=>n.from<=ver),cnt=k=>vis.filter(n=>st(n,ver)===k).length,list=vis.filter(n=>!flt.length||flt.includes(st(n,ver)));
  const begin=kind=>()=>{setSel(null);setMoving(null);setAdding({pid:P.id,text:'',shot,kind})};
  return html`<div>${shErr&&html`<div class="err" style=${{marginBottom:10}}>${shErr}</div>`}<div class="seg vers" role="group" aria-label="Wersja projektu" style=${{marginBottom:16}}>${P.versions.map(x=>html`<button key=${x.n} class=${x.n===ver?'on':''} onClick=${()=>{setVer(x.n);setAdding(null);setMoving(null)}}>Wersja ${x.n}</button>`)}</div>
  <div class="grid"><div><${Stage} src=${V.images[shot]} sel=${sel} hide=${hide&&!mv&&!adding} onHide=${()=>setHide(!hide)} cshow=${cshow} onCom=${()=>setCshow(!cshow)} info=${id=>info(P,id)} pins=${pins} onPin=${id=>{if(id>0){setSel(id);if(moving&&moving!==id)setMoving(null)}}}
    onMove=${mv?(id,x,y)=>movePin(P,id,x,y):null} onAdd=${adding?(x,y)=>setAdding({...adding,x,y,shot}):mv?(x,y)=>movePin(P,cur.id,x,y):null}/>
   <div class="thumbs">${shots.map(s=>html`<button key=${s} class=${s===shot?'on':''} onClick=${()=>setShot(s)} aria-label=${'Ujęcie '+s}><img src=${V.images[s]} alt=${'Ujęcie '+s}/></button>`)}
    <div class="addb">${!(isClient&&P.clientLock)&&html`<button class="btn sm sec" disabled=${!isL||frozenV(P,ver)} onClick=${begin('issue')}>＋ Dodaj uwagę</button>`}${!isClient&&html`<button class="btn sm sec cm" disabled=${!isL} onClick=${begin('comment')}>＋ Dodaj komentarz</button>`}${!isClient&&isL&&html`<button class="btn sm sec" onClick=${()=>start(P,null)}>⬆ Nowa wersja</button>`}</div></div>
   ${!isClient&&isL&&frozenV(P,ver)&&html`<p class="meta">Klient zaakceptował wersję ${ver}. Jest zamrożona: zdjęć i pinezek uwag nie da się w niej zmienić. Kolejne zmiany wgraj jako nową wersję.</p>`}
   ${!isL&&html`<p class="meta">Podgląd starszej wersji ${ver}. Aktualna to wersja ${L.n}.</p>`}
   ${isClient?P.clientLock&&html`<p class="meta">Stolarz wyłączył dodawanie uwag w tym projekcie.</p>`:html`<label class="chk lock"><input type="checkbox" checked=${!P.clientLock} onChange=${e=>setProj(P.id,q=>({...q,clientLock:!e.target.checked}))}/>Klient może dodawać uwagi i odpowiadać</label>`}</div>
  <div>${adding&&adding.pid===P.id?AddPanel():cur?ThreadFor(P,cur,ver,()=>{setSel(null);setMoving(null)},'← Wszystkie wątki',c=>{setSel(c.id);setShot(c.shot)}):
   html`<div class="panel"><div class="bar" style=${{marginBottom:10}}><b>Wątki w projekcie</b><button class=${'btn sm sec'+(flt.length?' act':'')} aria-expanded=${fo} onClick=${()=>setFo(!fo)}>Filtruj${flt.length?' ('+flt.length+')':''} ${fo?'▴':'▾'}</button></div>
    ${fo&&html`<div class="fopts">${FOPT.map(([k,l])=>html`<label class="chk" key=${k}><input type="checkbox" checked=${flt.includes(k)} onChange=${()=>setFlt(flt.includes(k)?flt.filter(x=>x!==k):[...flt,k])}/>${l} <span class="meta">${cnt(k)}</span></label>`)}${flt.length>0&&html`<button class="link" onClick=${()=>setFlt([])}>Wyczyść filtr</button>`}</div>`}
    ${!vis.length&&html`<p class="meta">Brak uwag. Kliknij „＋ Dodaj uwagę” albo „＋ Dodaj komentarz”, a potem zaznacz miejsce na zdjęciu.</p>`}${vis.length>0&&!list.length&&html`<p class="meta">Brak wpisów w tym filtrze.</p>`}
    ${list.map(n=>{const s=st(n,ver),u=rd.unread(P,n);return html`<button class=${'row'+(u?' unread':'')} key=${n.id} onClick=${()=>{setSel(n.id);setShot(n.shot)}}>
    <span class=${'dot '+s}>${n.id}</span><span><b>${lbl(n)}</b>${u&&html` <span class="nw">Nowe</span>`}<br/><span class="meta">Ujęcie ${n.shot} · ${s==='done'?'Poprawiono w wersji '+n.addedIn:s==='info'?'Komentarz stolarza':LBL[s]}</span></span></button>`})}</div>`}</div></div></div>`};
 const telOf=P=>P.client.phone?'tel:'+P.client.phone.replace(/[^+\d]/g,''):null;
 const acc=P&&clients.find(c=>(P.members||[]).includes(c.id));
 const setAcc=c=>setProj(P.id,p=>({...p,members:c?[c.id]:[],client:c?{...p.client,name:p.client.name||c.name||c.email,email:p.client.email||c.email}:p.client}));
 // Nowy link dla przypisanego konta: zaproszenie, a gdy konto jest aktywne, link do nowego hasła.
 const relink=async c=>{setAc({pid:P.id,busy:1});
  try{const r=await inviteClient({email:c.email,name:c.name,reset:true});onClient(r.client);setAc(null);
   setIb({name:c.name||r.client.name,email:r.client.email,project:P.name,url:r.link?inviteUrl(r.link):null,existing:true,reset:!!(r.link&&r.link.type==='recovery')})}
  catch(e){setAc({pid:P.id,err:e.message})}};
 const invNew=async A=>{const em=(A.email||'').trim(),nm=(A.name||'').trim();if(!EMAIL_OK(em)){setAc({...A,err:'Wpisz poprawny adres e-mail klienta.'});return}
  setAc({...A,busy:1,err:''});
  try{const r=await inviteClient({email:em,name:nm});onClient(r.client);setAcc(r.client);setAc(null);
   setIb({name:nm||r.client.name,email:r.client.email,project:P.name,url:r.link?inviteUrl(r.link):null,existing:r.existing})}
  catch(e){setAc({...A,busy:0,err:e.message})}};
 const Account=()=>{const A=ac&&ac.pid===P.id?ac:null;return html`<div class="panel"><b>Konto klienta</b>
  <p class="meta" style=${{margin:'6px 0 10px'}}>${acc?html`Klient loguje się jako <b>${acc.email}</b>. ${acc.joined===false?'Zaproszenie czeka: klient nie ustawił jeszcze hasła.':'Konto jest aktywne, klient widzi ten projekt w swoim panelu.'} ${acc.legal?html`<br/>Regulamin zaakceptowany ${fmt(acc.legal.accepted_at)} (wersja ${acc.legal.version}${acc.legal.version!==LEGAL_V?', starsza: klient zaakceptuje nową przy logowaniu':''}).`:html`<br/>Regulamin: klient zaakceptuje go przy pierwszym logowaniu.`}`:'Projekt nie jest jeszcze przypisany do konta klienta. Klient go nie zobaczy.'}</p>
  ${acc&&html`<div class="acts" style=${{marginBottom:12}}><button class="btn sm sec" disabled=${!!(A&&A.busy)} onClick=${()=>relink(acc)}>${A&&A.busy&&!A.open?'Tworzę link…':acc.joined===false?'Nowy link zaproszenia':'Link do ustawienia nowego hasła'}</button></div>`}
  ${!(A&&A.open)&&html`<${ClientSearch} clients=${clients} used=${usedClients} value=${acc?acc.id:null} onChange=${setAcc} onClear=${()=>setAcc(null)} onNew=${q=>setAc({pid:P.id,open:1,...fromQ(q)})}/>`}
  ${A&&A.open?html`<div class="cnew"><b>Nowy klient</b>
    <div class="fgrid two"><div><label class="meta">Imię i nazwisko</label><input class="txt" placeholder="np. Anna Kowalska" value=${A.name||''} onInput=${e=>setAc({...A,name:e.target.value})}/></div>
    <div><label class="meta">E-mail klienta</label><input class="txt" type="email" placeholder="anna@example.com" value=${A.email||''} onInput=${e=>setAc({...A,email:e.target.value,err:''})}/></div></div>
    <div class="acts"><button class="btn sm" disabled=${!!A.busy} onClick=${()=>invNew(A)}>${A.busy?'Tworzę konto…':'Utwórz konto i link'}</button><button class="btn sm sec" onClick=${()=>setAc(null)}>Anuluj</button></div></div>`
   :html`<button class="btn sm sec" style=${{marginTop:10}} onClick=${()=>setAc({pid:P.id,open:1,name:'',email:''})}>＋ Nowy klient (spoza bazy)</button>`}
  ${A&&A.err&&html`<div class="err">${A.err}</div>`}</div>`};
 const ClientTab=()=>{const c=P.client,tel=telOf(P);return html`<div class="fgrid">${!isClient&&Account()}${AccList(P)}<div class="panel"><b>Dane klienta</b>
  <div class="acts" style=${{margin:'10px 0 14px'}}>${tel?html`<a class="btn" href=${tel} target="_top">📞 Zadzwoń ${c.phone}</a>`:html`<span class="btn dis">📞 Zadzwoń</span>`}
   ${c.email?html`<a class="btn sec" href=${'mailto:'+c.email} target="_top">✉ E-mail</a>`:html`<span class="btn sec dis">✉ E-mail</span>`}
   ${c.address?html`<a class="btn sec" href=${'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.address)} target="_blank" rel="noopener">📍 Mapa</a>`:html`<span class="btn sec dis">📍 Mapa</span>`}</div>
  ${fld('client','name','Imię i nazwisko')}${fld('client','phone','Telefon','tel','+48 …')}${fld('client','email','E-mail','email')}${fld('client','address','Adres realizacji')}${fld('client','cnote','Informacje dodatkowe (dojazd, domofon, godziny)','ta')}</div></div>`};
 const WorkTab=()=>{const w=P.work,q=+w.quote||0,dp=+w.deposit||0,rest=q-(w.depPaid?dp:0);return html`<div class="fgrid two">
  <div class="panel"><b>Materiały i wykończenie</b><div style=${{height:10}}></div>${fld('work','fronts','Fronty','ta')}${fld('work','carcass','Korpusy','ta')}${fld('work','top','Blat','ta')}${fld('work','hardware','Uchwyty i okucia','ta')}${fld('work','appliances','AGD i zabudowa','ta')}</div>
  <div><div class="panel"><b>Wycena i płatności</b><div style=${{height:10}}></div>
   <div class="sum"><div><span>Wycena</span><b>${money(q)}</b></div><div><span>Zaliczka ${q?'('+Math.round(dp/q*100)+'%)':''}</span><b>${money(dp)} ${w.depPaid?'✓ wpłacona':'· oczekuje'}</b></div><div><span>Pozostało do zapłaty</span><b>${money(rest)}</b></div></div>
   ${fld('work','quote','Wycena całkowita (zł)','number')}${fld('work','deposit','Zaliczka (zł)','number')}${fld('work','depPaid','Zaliczka wpłacona','chk')}${fld('work','deadline','Termin realizacji','date')}</div>
  </div></div>`};
 const upI=fn=>setProj(P.id,p=>({...p,insp:fn({photos:[],links:[],...(p.insp||{})})}));
 const bys=b=>b==='Klient'?((P.client.name||'').trim()||'Klient'):b;
 const plat=u=>{try{const h=new URL(u).hostname.replace(/^www\./,'');if(/instagram\.com$/.test(h))return'Instagram';if(/tiktok\.com$/.test(h))return'TikTok';if(/youtube\.com$|youtu\.be$/.test(h))return'YouTube';if(/pinterest\./.test(h))return'Pinterest';if(/facebook\.com$|fb\.watch$/.test(h))return'Facebook';return h}catch(e){return'Link'}};
 const addPh=async fs=>{const all=[...fs],ok=all.filter(okT);setIerr(ok.length<all.length?'Pominięto pliki w niedozwolonym formacie (JPG, PNG, WebP).':'');
  for(const f of ok){try{const src=await prep(f);upI(i=>({...i,photos:[...i.photos,{id:uuid(),src,cap:'',by:iby,d:new Date().toISOString()}]}))}catch(e){setIerr('Nie udało się wczytać pliku '+(f.name||'ze schowka'))}}};
 addRef.current=addPh;
 const addLink=()=>{let u=lu.trim();if(!u)return;if(!/^https?:\/\//i.test(u))u='https://'+u;
  try{const x=new URL(u);if(x.hostname.indexOf('.')<0)throw 0}catch(e){setIerr('To nie wygląda na poprawny link.');return}
  setIerr('');upI(i=>({...i,links:[{id:uuid(),url:u,note:ln.trim(),by:iby,d:new Date().toISOString()},...i.links]}));setLu('');setLn('')};
 const InspTab=()=>{const I={photos:[],links:[],...(P.insp||{})};
  return html`<div><div class="bar" style=${{marginBottom:14}}>
   <div class="seg" role="group" aria-label="Rodzaj inspiracji"><button class=${itab==='photos'?'on':''} onClick=${()=>{setItab('photos');setIerr('')}}>Zdjęcia (${I.photos.length})</button><button class=${itab==='links'?'on':''} onClick=${()=>{setItab('links');setIerr('')}}>Linki (${I.links.length})</button></div>
   <div class="seg" role="group" aria-label="Kto dodaje"><span class="meta" style=${{alignSelf:'center',marginRight:4}}>Dodaje:</span>${['Klient','Stolarz'].map(b=>html`<button key=${b} class=${iby===b?'on':''} onClick=${()=>setIby(b)}>${bys(b)}</button>`)}</div></div>
   ${ierr&&html`<div class="err" style=${{marginBottom:10}}>${ierr}</div>`}
   ${itab==='photos'?html`<div>
    <label class="file drop" onDragOver=${e=>e.preventDefault()} onDrop=${e=>{e.preventDefault();addPh(e.dataTransfer.files)}}><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange=${e=>{addPh(e.target.files);e.target.value=''}}/>
     <b>Dodaj zdjęcia lub zrzuty ekranu</b><br/><span class="meta">Kliknij, przeciągnij pliki albo wklej zrzut ekranu (Ctrl+V). JPG, PNG, WebP.</span></label>
    ${I.photos.length?html`<div class="gal">${I.photos.map((p,i)=>html`<button class="gi" key=${p.id} onClick=${()=>setLb(i)} aria-label=${'Otwórz zdjęcie '+(i+1)}><img src=${p.src} alt=${p.cap||'Inspiracja'}/>${p.cap&&html`<span>${p.cap}</span>`}</button>`)}</div>`:html`<p class="meta">Brak zdjęć. Dodaj inspiracje: kolory frontów, uchwyty, blat, oświetlenie.</p>`}</div>`:
   html`<div class="panel"><div class="fld"><label>Link do filmu lub posta (Instagram, TikTok, YouTube, Pinterest…)</label><input class="txt" placeholder="https://www.instagram.com/reel/…" value=${lu} onInput=${e=>setLu(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')addLink()}}/></div>
    <div class="fld"><label>Co Ci się podoba? (opcjonalnie)</label><input class="txt" placeholder="np. taki układ szafek i oświetlenie" value=${ln} onInput=${e=>setLn(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')addLink()}}/></div>
    <button class="btn" disabled=${!lu.trim()} onClick=${addLink}>Dodaj link</button>
    <p class="meta">Linki otwierają się w nowej karcie. Podglądu filmów z Instagrama czy TikToka nie osadzamy w panelu.</p>
    ${!I.links.length&&html`<p class="meta">Brak linków.</p>`}
    ${I.links.map(l=>html`<div class="ln" key=${l.id}><span class="bd">${plat(l.url)}</span><div style=${{flex:1,minWidth:0}}>${l.note&&html`<div>${l.note}</div>`}<div class="meta" style=${{overflowWrap:'anywhere'}}>${l.url}</div><div class="meta">Dodał(a): ${bys(l.by)} · ${fmt(l.d)}</div></div>
     <a class="btn sm" href=${l.url} target="_blank" rel="noopener noreferrer">Otwórz ↗</a><button class="ico" title="Usuń link" aria-label="Usuń link" onClick=${()=>upI(i=>({...i,links:i.links.filter(x=>x.id!==l.id)}))}>✕</button></div>`)}</div>`}</div>`};
 const Lightbox=()=>{const I={photos:[],links:[],...(P.insp||{})},ph=I.photos[lb];if(!ph)return null;const n=I.photos.length,go=k=>setLb((lb+k+n)%n);
  return html`<div class="ov" onClick=${e=>{if(e.target===e.currentTarget)setLb(null)}}><div class="modal" style=${{maxWidth:860}}>
   <div class="bar" style=${{marginBottom:10}}><span class="meta">${lb+1} / ${n}</span><button class="btn sm sec" onClick=${()=>setLb(null)}>Zamknij ✕</button></div>
   <div class="lbs"><img class="lbimg" src=${ph.src} alt=${ph.cap||'Inspiracja'}/>${n>1&&html`<button class="lbn l" aria-label="Poprzednie zdjęcie" onClick=${()=>go(-1)}>‹</button><button class="lbn r" aria-label="Następne zdjęcie" onClick=${()=>go(1)}>›</button>`}</div>
   <input class="txt" style=${{marginTop:12}} placeholder="Dodaj opis, np. co Ci się podoba na zdjęciu" value=${ph.cap} onInput=${e=>upI(i=>({...i,photos:i.photos.map(x=>x.id===ph.id?{...x,cap:e.target.value}:x)}))}/>
   <p class="meta">Dodał(a): ${bys(ph.by)} · ${fmt(ph.d)}</p>
   ${n>1&&html`<div class="lbt">${I.photos.map((p,i)=>html`<button key=${p.id} class=${i===lb?'on':''} onClick=${()=>setLb(i)} aria-label=${'Zdjęcie '+(i+1)}><img src=${p.src} alt=""/></button>`)}</div>`}
   <div class="acts" style=${{marginTop:12}}><button class="btn sec" onClick=${()=>{upI(i=>({...i,photos:i.photos.filter(x=>x.id!==ph.id)}));if(n<=1)setLb(null);else setLb(Math.min(lb,n-2))}}>Usuń zdjęcie</button></div></div></div>`};
 const addT=()=>{if(!ti.trim())return;setProj(P.id,p=>({...p,todos:[...(p.todos||[]),{id:uuid(),text:ti.trim(),done:false}]}));setTi('')};
 const TodoTab=()=>{const t=P.todos||[],dn=t.filter(x=>x.done).length,tg=id=>setProj(P.id,p=>({...p,todos:p.todos.map(y=>y.id===id?{...y,done:!y.done}:y)}));
  return html`<div class="fgrid"><div class="panel"><div class="bar" style=${{marginBottom:10}}><b>To-do projektu</b><span class="meta">${dn}/${t.length} zrobione</span></div>
   <div class="prog"><i style=${{width:(t.length?dn/t.length*100:0)+'%'}}></i></div>
   <div class="acts" style=${{margin:'12px 0'}}><input class="txt" style=${{flex:1,minWidth:200,marginTop:0}} placeholder="Dodaj zadanie…" value=${ti} onInput=${e=>setTi(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')addT()}}/><button class="btn" disabled=${!ti.trim()} onClick=${addT}>Dodaj</button></div>
   ${!t.length&&html`<p class="meta">Brak zadań. Dodaj np. pomiary, zamówienie materiałów lub montaż.</p>`}
   ${t.map(x=>html`<div class="trow" key=${x.id}><input class="tick" type="checkbox" checked=${x.done} onChange=${()=>tg(x.id)} aria-label="Zrobione"/><span class=${x.done?'dn':''}>${x.text}</span><button class="ico" title="Usuń zadanie" aria-label="Usuń zadanie" onClick=${()=>setProj(P.id,p=>({...p,todos:p.todos.filter(y=>y.id!==x.id)}))}>✕</button></div>`)}</div></div>`};
 // Akceptacja klienta: dowód, która wersja została zatwierdzona.
 const AccBar=p=>{const a=accL(p),Lp=lat(p);if(!a)return'';return html`<div class=${'accb'+(a.n===Lp.n?'':' old')}><b>✓ Klient zaakceptował wersję ${a.n}</b> <span>${fmt(a.at)} · ${a.name?a.name+' ('+a.email+')':a.email}</span>
  ${a.n!==Lp.n&&html`<span class="meta">Aktualna jest wersja ${Lp.n}: czeka na akceptację.</span>`}<button class="link" onClick=${()=>setPtab('client')}>Szczegóły</button></div>`};
 const AccList=p=>(p.acc||[]).length>0&&html`<div class="panel"><b>Akceptacje projektu</b><p class="meta" style=${{margin:'6px 0 8px'}}>Wpisy zapisuje baza z datą serwera. Z aplikacji nie da się ich zmienić ani usunąć.</p>
  ${p.acc.slice().reverse().map((a,i)=>html`<div class="accrow" key=${i}><b>Wersja ${a.n}</b> · ${fmt(a.at)} · ${a.name?a.name+' ('+a.email+')':a.email}<p>„${a.text}”</p></div>`)}</div>`;
 const Detail=()=>{const tel=telOf(P);return html`<div><div class="bar dhead"><div><button class="link" onClick=${()=>{setPid(null);setAdding(null);setMoving(null)}}>← Projekty</button><br/>${isClient?html`<h1 style=${{margin:'4px 0 0'}}>${P.name}</h1>`:html`<${Edit} big=${1} key=${P.id} value=${P.name} onSave=${x=>setProj(P.id,p=>({...p,name:x}))}/>`}</div>
  ${tel&&!isClient&&html`<a class="btn" href=${tel} target="_top">📞 Zadzwoń<span class="lg"> do klienta</span></a>`}</div>
  ${P.archived&&html`<div class="panel acts" style=${{alignItems:'center'}}><b>Projekt jest zarchiwizowany.</b><button class="btn sm" onClick=${()=>setProj(P.id,p=>({...p,archived:false}))}>Przywróć z archiwum</button></div>`}
  ${AccBar(P)}<div class="seg ptabs" style=${{marginBottom:18}}>${[['viz','Wizualizacje'+(nU(P)?' · '+nU(P)+' '+nowe(nU(P)):'')],['client','Klient'],['insp','Inspiracje'+(P.insp&&(P.insp.photos.length+P.insp.links.length)?' ('+(P.insp.photos.length+P.insp.links.length)+')':'')],['work','Dla stolarza'],['todo','To-do'+((P.todos||[]).some(x=>!x.done)?' ('+P.todos.filter(x=>!x.done).length+')':'')]].filter(([k])=>!isClient||!['work','todo'].includes(k)).map(([k,l])=>html`<button key=${k} class=${ptab===k?'on':''} onClick=${()=>setPtab(k)}>${l}</button>`)}</div>
  ${ptab==='viz'?Viz():ptab==='client'?ClientTab():ptab==='insp'?InspTab():ptab==='work'?WorkTab():TodoTab()}
  ${!P.archived&&!isClient&&html`<div class="acts" style=${{marginTop:20}}><button class="link" onClick=${()=>{setProj(P.id,p=>({...p,archived:true}));setPid(null);setAdding(null);setMoving(null)}}>Zarchiwizuj projekt</button></div>`}</div>`};

 const NewProj=()=>html`<div class="ov"><div class="modal" style=${{maxWidth:640}}><h1 style=${{marginBottom:16}}>Nowy projekt</h1>
  <label class="meta">Nazwa projektu</label><input class="txt" placeholder="np. Kuchnia – rodzina Kowalskich" value=${np.name} autofocus onInput=${e=>setNp({...np,name:e.target.value})}/>
  <label class="meta" style=${{display:'block',marginTop:14}}>Klient</label>
  <div class="seg" style=${{margin:'6px 0 10px'}}><button class=${np.mode==='new'?'on':''} onClick=${()=>setNp({...np,mode:'new',cid:null,cn:'',ce:'',err:''})}>Nowy klient</button><button class=${np.mode==='pick'?'on':''} onClick=${()=>setNp({...np,mode:'pick',cid:null,cn:'',ce:'',err:''})}>Klient z bazy${clients.length?' ('+clients.length+')':''}</button></div>
  ${np.mode==='pick'?html`<${ClientSearch} clients=${clients} used=${usedClients} value=${np.cid||null} autoFocus=${1} onChange=${c=>setNp({...np,cid:c?c.id:null,cn:c?c.name||c.email:'',ce:c?c.email:''})} onNew=${q=>{const v=fromQ(q);setNp({...np,mode:'new',cid:null,cn:v.name,ce:v.email,err:''})}}/>`
  :(()=>{const dup=dupOf(np.cn,np.ce),same=dup.find(c=>c.email.toLowerCase()===(np.ce||'').trim().toLowerCase());return html`<div class="cnew"><div class="fgrid two"><div><label class="meta">Imię i nazwisko</label><input class="txt" placeholder="np. Anna Kowalska" value=${np.cn||''} disabled=${np.busy} onInput=${e=>setNp({...np,cn:e.target.value})}/></div>
   <div><label class="meta">E-mail klienta</label><input class="txt" type="email" placeholder="anna@example.com" value=${np.ce||''} disabled=${np.busy} onInput=${e=>setNp({...np,ce:e.target.value,err:''})}/></div></div>
   ${dup.length>0&&html`<div class="cdup"><small class="meta">${same?'Ten e-mail jest już w bazie. Wybierz tego klienta:':'Podobni klienci są już w bazie. To ktoś z nich?'}</small>
    ${dup.map(c=>html`<${CRow} key=${c.id} c=${c} used=${usedClients} tag="Wybierz" onClick=${()=>setNp({...np,mode:'pick',cid:c.id,cn:c.name||c.email,ce:c.email,err:''})}/>`)}</div>`}
   <p class="meta small">${(np.ce||'').trim()?'Po utworzeniu projektu dostaniesz link zaproszenia. Wyślesz go klientowi SMS-em, WhatsAppem albo e-mailem, a klient ustawi przez niego hasło i zobaczy projekt.':'Bez e-maila projekt zostanie bez konta klienta. Zaprosić klienta możesz też później w zakładce „Klient”.'}</p></div>`})()}
  <div class="fgrid two" style=${{marginTop:12}}><div><label class="meta">Telefon (opcjonalnie)</label><input class="txt" type="tel" placeholder="+48 …" value=${np.cp||''} onInput=${e=>setNp({...np,cp:e.target.value})}/></div><div><label class="meta">Adres realizacji (opcjonalnie)</label><input class="txt" value=${np.ca||''} onInput=${e=>setNp({...np,ca:e.target.value})}/></div></div>
  <label class="meta" style=${{display:'block',marginTop:16}}>Zdjęcia ujęć (opcjonalnie, do 4)</label>
  <label class="file drop" onDragOver=${e=>e.preventDefault()} onDrop=${e=>{e.preventDefault();addFiles(e.dataTransfer.files)}}><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange=${e=>{addFiles(e.target.files);e.target.value=''}}/>
   <b>Kliknij lub przeciągnij tutaj zdjęcia</b><br/><span class="meta">JPG, PNG lub WebP. Każde zdjęcie to osobne ujęcie wersji 1.</span></label>
  <div class="pimgs">${np.imgs.map((m,i)=>html`<div class="thumb" key=${i}><img src=${m.src} alt=${m.name}/><button class="x" aria-label="Usuń zdjęcie" onClick=${()=>setNp({...np,imgs:np.imgs.filter((_,j)=>j!==i)})}>✕</button><span class="tag">Ujęcie ${i+1}</span></div>`)}</div>
  ${np.err&&html`<div class="err">${np.err}</div>`}
  <div class="foot"><button class="btn sec" onClick=${()=>setNp(null)}>Anuluj</button><button class="btn" disabled=${!np.name.trim()||np.busy} onClick=${create}>${np.busy?'Tworzę konto klienta…':'Utwórz projekt'}</button></div></div></div>`;

 const Modal=()=>{const Q=projects.find(p=>p.id===d.pid),QL=lat(Q),nv=QL.n+1,shots=shotsOf(QL),imgs={};shots.forEach(s=>imgs[s]=d.files[s]||QL.images[s]);
  const sn=d.sel&&Q.notes.find(n=>n.id===d.sel),inShot=Q.notes.filter(n=>n.shot===d.shot&&d.pins[n.id]);
  const pins=inShot.map(n=>({id:n.id,status:d.inc[n.id]?'done':st(n,QL.n),drag:!!d.files[d.shot],...d.pins[n.id]}));
  return html`<div class="ov"><div class="modal"><div class="bar"><h1>Wgraj poprawioną wizualizację · ${Q.name}</h1>
   <div class="seg">${shots.map(s=>html`<button key=${s} class=${s===d.shot?'on':''} onClick=${()=>setD({...d,shot:s})}>Ujęcie ${s}${d.files[s]?' ●':''}</button>`)}</div></div>
   <div class="grid"><div><${Stage} src=${imgs[d.shot]} hide=${hide} onHide=${()=>setHide(!hide)} cshow=${cshow} onCom=${()=>setCshow(!cshow)} sel=${d.sel} info=${id=>info(Q,id)} pins=${pins} onPin=${id=>setD(p=>({...p,sel:id}))} onMove=${(id,x,y)=>setD(p=>({...p,pins:{...p.pins,[id]:{x,y}}}))}/>
    ${d.busy?html`<p class="ok">Dopasowuję pinezki do nowego kadru…</p>`:d.files[d.shot]?html`<div>${inShot.map(n=>{const c=d.conf[n.id];return html`<p class="ok" key=${n.id}>Pinezka nr ${n.id}: ${c>=.5?'dopasowana automatycznie (pewność '+Math.round(c*100)+'%)':'niska pewność dopasowania — sprawdź i w razie potrzeby przeciągnij pinezkę'}</p>`})}<p class="ok">Pinezkę możesz przeciągnąć. Zmiana dotyczy tylko nowej wersji.</p></div>`:
     html`<p class="ok">To ujęcie zostaje bez zmian. Wgraj nowe zdjęcie, aby pinezki dopasowały się do kadru.</p>`}</div>
   <div><div class="panel"><b>Zdjęcia w wersji ${nv}</b>
    ${shots.map(s=>html`<label class="file" key=${s}><input type="file" accept="image/jpeg,image/png,image/webp" onChange=${e=>pickFile(s,e)}/><b>Ujęcie ${s}:</b> ${d.names[s]||'wybierz plik JPG, PNG lub WebP (opcjonalnie)'}</label>`)}
    <button class="btn sm sec" style=${{marginTop:8}} disabled=${d.busy} onClick=${async()=>apply(d.shot,await sample(QL.images[d.shot]),'przyklad-inna-perspektywa.jpg')}>Przykład: ujęcie ${d.shot} z innej perspektywy</button>
    ${d.err&&html`<div class="err">${d.err}</div>`}</div>
   <div class="panel"><b>Uwagi</b><div style=${{height:6}}></div>${!Q.notes.length&&html`<p class="meta">Ten projekt nie ma jeszcze uwag.</p>`}${Q.notes.map(n=>{const s=st(n,QL.n);return html`<div key=${n.id} style=${{borderTop:'1px solid var(--line)',padding:'6px 0'}}>
    <button class="link" style=${{color:'var(--fg)'}} onClick=${()=>setD({...d,sel:n.id,shot:n.shot})}><b>${n.id}. ${lbl(n)}</b> <span class="meta">· ujęcie ${n.shot}</span></button>
    ${s==='open'?html`<label class="chk"><input type="checkbox" checked=${!!d.inc[n.id]} onChange=${e=>setD({...d,sel:n.id,shot:n.shot,inc:{...d.inc,[n.id]:e.target.checked}})}/>Poprawiono w tej wersji</label>`:html`<div class="meta">${LBL[s]}</div>`}</div>`})}</div>
   ${sn&&html`<${Thread} key=${sn.id} tid="mthread" cname=${(Q.client.name||'').trim()} backLabel="← Zamknij wątek" note=${sn} s=${d.inc[sn.id]?'done':st(sn,QL.n)} sub=${'Ujęcie '+sn.shot} ph="Napisz do klienta…"
    ctl=${html`<div class="ctl"><span class="meta">Kolor pinezki w wersji ${nv}</span><div class="seg" style=${{marginTop:6}}>${sn.kind==='comment'?html`<span class="meta">Komentarz, bez statusu</span>`:sn.addedIn==null?SegBtns(d.inc[sn.id]?'done':'open',k=>setD({...d,inc:{...d.inc,[sn.id]:k==='done'}}),false,1):html`<span class="meta">${LBL[st(sn,QL.n)]}</span>`}</div></div>`}
    onBack=${()=>setD({...d,sel:null})} onReply=${x=>add(Q.id,sn.id,x)} onRename=${x=>upd(Q.id,sn.id,n=>({...n,name:x}))}/>`}</div></div>
   <div class="foot"><button class="btn sec" onClick=${()=>setD(null)}>Anuluj</button><button class="btn" disabled=${!d.files[shots[0]]&&!shots.some(s=>d.files[s])||d.busy} onClick=${publish}>Opublikuj wersję ${nv}</button></div></div></div>`};

 const target=P||(projects.length===1?projects[0]:null);
 return html`<div class="wrap sview"><header><span class="logo"><${Av} big=${1} title=${user&&user.email}/>Panel stolarza</span>
  <nav><button class=${tab==='todo'?'on':''} onClick=${()=>setTab('todo')}>Do zrobienia${todoN?' ('+todoN+')':''}</button><button class=${tab==='projects'?'on':''} onClick=${()=>setTab('projects')}>Projekty${totU?html` <span class="nw">${totU}</span>`:''}</button></nav>
  <div class="who">${SaveBadge(save,retry)}${user&&html`<span class="meta" title=${user.email}>${user.email}</span>`}${saveCompany&&html`<button class="thm" onClick=${()=>setCoOpen(true)} title="Nazwa, logo i dane firmy"><span class="ti">⚙</span><span class="tl">Dane firmy</span></button>`}<button class="thm" onClick=${()=>setThm(thm==='dark'?'warm':'dark')} aria-label=${thm==='dark'?'Przełącz na jasny, drewniany motyw':'Przełącz na ciemny motyw'} title=${thm==='dark'?'Motyw jasny, drewniany':'Motyw ciemny, miedziany'}><span class="ti">${thm==='dark'?'☀':'☾'}</span><span class="tl">${thm==='dark'?'Jasny':'Ciemny'}</span></button>${user&&html`<button class="thm" onClick=${onOut}>Wyloguj</button>`}</div>
  </header>
  ${tab==='todo'?Todo():P?Detail():List()}${d&&Modal()}${np&&NewProj()}${lb!=null&&P&&Lightbox()}${ib&&html`<${InviteBox} inv=${ib} sig=${coName(company)} onClose=${()=>setIb(null)}/>`}${coOpen&&html`<${CompanyBox} co=${company} onSave=${saveCompany} onClose=${()=>setCoOpen(false)}/>`}</div>`}

// Stan zapisu w nagłówku.
const SaveBadge=(s,retry)=>s.status==='error'?html`<span class="sv err" title=${s.error||''}>Błąd zapisu <button class="link" onClick=${retry}>Spróbuj ponownie</button></span>`
 :html`<span class=${'sv '+s.status} role="status">${s.status==='saving'?'Zapisywanie…':'Zapisano'}</span>`;

// Wczytuje projekty z Supabase, potem pokazuje panel. Każda zmiana w panelu zapisuje się sama.
function App({user,name,role,onOut}){const S=useStore(user,role);
 if(S.loadErr)return html`<div class="login"><div class="lbox"><span class="logo">Meble na wymiar</span><h1>Nie udało się wczytać projektów</h1>
  <p class="err">${S.loadErr}</p><button class="btn" onClick=${S.reload}>Spróbuj ponownie</button><button class="btn sec" style=${{marginTop:8}} onClick=${onOut}>Wyloguj</button></div></div>`;
 if(!S.projects)return html`<div class="login"><p class="meta">Wczytywanie projektów…</p></div>`;
 return role==='klient'?html`<${ClientPanel} user=${user} name=${name} company=${S.company} onOut=${onOut} projects=${S.projects} setProjects=${S.setProjects} rd=${S.rd} accept=${S.accept} save=${S.save} retry=${S.retry}/>`
  :html`<${Panel} user=${user} role=${role} onOut=${onOut} projects=${S.projects} setProjects=${S.setProjects} clients=${S.clients} onClient=${S.addClient} company=${S.company} saveCompany=${S.saveCompany} rd=${S.rd} save=${S.save} retry=${S.retry}/>`}
