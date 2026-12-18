// Panel klienta: prosty widok jego projektu.
// Klient widzi wizualizacje z pinezkami, swoje i stolarza odpowiedzi, statusy uwag
// i inspiracje. Może dodać uwagę (jeśli stolarz nie zablokował), odpowiadać i dodawać inspiracje.
const CST={open:'Czeka na poprawkę',done:'Poprawione',closed:'Zamknięte'};
const CGR=[['open','Czekają na poprawkę'],['done','Poprawione'],['closed','Zamknięte']];

function ClientPanel({user,onOut,projects,setProjects,save,retry}){
 const act=projects.filter(p=>!p.archived),list=act.length?act:projects;
 const[pid,setPid]=useState(list[0]&&list[0].id),[ver,setVer]=useState(null),[shot,setShot]=useState(null),[sel,setSel]=useState(null),
  [adding,setAdding]=useState(null),[tab,setTab]=useState('uwagi'),[lu,setLu]=useState(''),[ln,setLn]=useState(''),[ierr,setIerr]=useState(''),
  [thm,setThm]=useState(()=>{try{return localStorage.getItem('ps-theme')==='dark'?'dark':'warm'}catch(e){return'warm'}});
 useEffect(()=>{document.documentElement.setAttribute('data-theme',thm);try{localStorage.setItem('ps-theme',thm)}catch(e){}},[thm]);
 useEffect(()=>{if(sel!=null&&innerWidth<900)setTimeout(()=>{const e=document.getElementById('cthread');e&&e.scrollIntoView({behavior:'smooth',block:'nearest'})},60)},[sel]);
 const P=projects.find(p=>p.id===pid)||list[0];
 const header=html`<header><span class="logo"><i class="lg">S</i>Panel klienta</span>
  <div class="who">${SaveBadge(save,retry)}<span class="meta" title=${user.email}>${user.email}</span><button class="thm" onClick=${()=>setThm(thm==='dark'?'warm':'dark')} aria-label=${thm==='dark'?'Przełącz na jasny motyw':'Przełącz na ciemny motyw'}><span class="ti">${thm==='dark'?'☀':'☾'}</span><span class="tl">${thm==='dark'?'Jasny':'Ciemny'}</span></button><button class="thm" onClick=${onOut}>Wyloguj</button></div></header>`;
 if(!P)return html`<div class="wrap">${header}<div class="panel cempty"><h1>Twój projekt jest w przygotowaniu</h1><p class="meta">Stolarz jeszcze nie dodał wizualizacji. Gdy to zrobi, zobaczysz ją tutaj.</p></div></div>`;

 const L=lat(P),vn=ver&&P.versions.some(v=>v.n===ver)?ver:L.n,V=P.versions.find(v=>v.n===vn),isL=vn===L.n,shots=shotsOf(V),sh=shots.includes(shot)?shot:shots[0];
 const notes=P.notes.filter(n=>n.kind!=='comment'&&n.from<=vn),cnt=k=>notes.filter(n=>st(n,vn)===k).length,cur=notes.find(n=>n.id===sel),locked=!!P.clientLock;
 const pins=notes.filter(n=>n.shot===sh&&V.pins[n.id]).map(n=>({id:n.id,status:st(n,vn),...V.pins[n.id]}));
 if(adding&&adding.x!=null&&adding.shot===sh&&isL)pins.push({id:-1,lab:'＋',status:'open',x:adding.x,y:adding.y});
 const setProj=fn=>setProjects(ps=>ps.map(p=>p.id===P.id?fn(p):p));
 const pick=p=>{setPid(p.id);setVer(null);setShot(null);setSel(null);setAdding(null);setTab('uwagi')};
 const addNote=()=>{const no=P.nid,now=new Date().toISOString(),tx=adding.text.trim();
  setProj(q=>({...q,nid:q.nid+1,notes:[...q.notes,{id:no,kind:'issue',parent:null,name:'',shot:adding.shot,from:L.n,addedIn:null,closedIn:null,filed:false,thread:[{t:'msg',a:'Klient',d:now,x:tx}]}],
   versions:q.versions.map(v=>v.n===L.n?{...v,pins:{...v.pins,[no]:{x:adding.x,y:adding.y}}}:v)}));setAdding(null);setSel(no)};
 const reply=(nid,x)=>setProj(q=>({...q,notes:q.notes.map(n=>n.id===nid?{...n,thread:[...n.thread,{t:'msg',a:'Klient',x,d:new Date().toISOString()}]}:n)}));
 const upI=fn=>setProj(q=>({...q,insp:fn({photos:[],links:[],...(q.insp||{})})}));
 const addPh=async fs=>{const all=[...fs],ok=all.filter(okT);setIerr(ok.length<all.length?'Pominięto pliki w niedozwolonym formacie (JPG, PNG, WebP).':'');
  for(const f of ok){try{const src=await prep(f);upI(i=>({...i,photos:[...i.photos,{id:uuid(),src,cap:'',by:'Klient',uid:user.id,d:new Date().toISOString()}]}))}catch(e){setIerr('Nie udało się wczytać pliku '+f.name)}}};
 const addLink=()=>{let u=lu.trim();if(!u)return;if(!/^https?:\/\//i.test(u))u='https://'+u;
  try{const x=new URL(u);if(x.hostname.indexOf('.')<0)throw 0}catch(e){setIerr('To nie wygląda na poprawny link.');return}
  setIerr('');upI(i=>({...i,links:[{id:uuid(),url:u,note:ln.trim(),by:'Klient',uid:user.id,d:new Date().toISOString()},...i.links]}));setLu('');setLn('')};
 const I={photos:[],links:[],...(P.insp||{})},nI=I.photos.length+I.links.length,who=x=>x.by==='Stolarz'?'Stolarz':x.uid===user.id?'Ty':(x.by||'Klient');

 const NoteList=()=>html`<div class="panel"><div class="cnh"><b>Twoje uwagi</b><span class="meta">${notes.length?notes.length+' '+(notes.length===1?'uwaga':notes.length<5?'uwagi':'uwag'):''}</span></div>
  ${!notes.length&&html`<p class="meta">Nie ma jeszcze uwag. ${!locked&&isL?'Kliknij „＋ Dodaj uwagę”, a potem miejsce na zdjęciu, którego dotyczy.':''}</p>`}
  ${CGR.map(([k,l])=>{const g=notes.filter(n=>st(n,vn)===k);return g.length>0&&html`<div class="cgr" key=${k}><div class="sh">${l} (${g.length})</div>
   ${g.map(n=>{const r=n.thread.filter(m=>m.t==='msg').length-1;return html`<button class="cnote" key=${n.id} onClick=${()=>{setSel(n.id);setShot(n.shot);setAdding(null)}}>
    <span class=${'dot '+k}>${n.id}</span><span><b>${lbl(n)}</b><span class="ctx">${n.thread[0].x}</span><small class="meta">Ujęcie ${n.shot}${k==='done'?' · poprawione w wersji '+n.addedIn:''}${r>0?' · '+r+' '+(r===1?'odpowiedź':r<5?'odpowiedzi':'odpowiedzi'):''}</small></span></button>`})}</div>`})}</div>`;
 const AddBox=()=>html`<div class="panel cadd"><b>Nowa uwaga</b>
  <p class="meta">${adding.x==null?'Kliknij na zdjęciu miejsce, którego dotyczy uwaga.':'Pinezka ustawiona. Kliknij w inne miejsce, aby ją przenieść.'}</p>
  <textarea placeholder="Opisz, co chcesz zmienić, np. „Proszę o jaśniejszy kolor frontów.”" value=${adding.text} onInput=${e=>setAdding({...adding,text:e.target.value})}></textarea>
  <div class="acts"><button class="btn" disabled=${adding.x==null||!adding.text.trim()} onClick=${addNote}>Wyślij uwagę do stolarza</button><button class="btn sec" onClick=${()=>setAdding(null)}>Anuluj</button></div></div>`;

 const Viz=()=>html`<div class="grid"><div>
   <${Stage} src=${V.images[sh]} pins=${pins} sel=${sel} onPin=${id=>{if(id>0){setSel(id);setAdding(null)}}} info=${id=>{const n=notes.find(x=>x.id===id);return n&&{t:lbl(n),x:n.thread[0].x}}}
    onAdd=${adding&&isL?(x,y)=>setAdding({...adding,x,y,shot:sh}):null}/>
   <div class="thumbs">${shots.length>1&&shots.map(s=>html`<button key=${s} class=${s===sh?'on':''} onClick=${()=>setShot(s)} aria-label=${'Ujęcie '+s}><img src=${V.images[s]} alt=${'Ujęcie '+s}/></button>`)}
    <div class="addb">${isL&&!locked&&!adding&&html`<button class="btn" onClick=${()=>{setSel(null);setAdding({text:'',shot:sh})}}>＋ Dodaj uwagę</button>`}</div></div>
   ${!isL&&html`<p class="meta">Oglądasz wersję ${vn}. Aktualna jest wersja ${L.n}${!locked?' i tam możesz dodać nową uwagę':''}.</p>`}
   ${locked&&html`<p class="cinfo">Stolarz wyłączył dodawanie nowych uwag w tym projekcie. Możesz dalej odpowiadać w istniejących wątkach.</p>`}</div>
  <div>${adding?AddBox():cur?html`<${Thread} key=${P.id+'-'+cur.id} tid="cthread" backLabel="← Wszystkie uwagi" note=${cur} s=${st(cur,vn)} cname="Ty"
    mine=${m=>m.a!=='Stolarz'} onBack=${()=>setSel(null)} onReply=${x=>reply(cur.id,x)}/>`:NoteList()}</div></div>`;

 const Insp=()=>html`<div><p class="meta" style=${{marginTop:0}}>Zdjęcia i linki, które pokazują, co Ci się podoba. Stolarz je widzi.</p>
  <div class="acts" style=${{marginBottom:14}}><label class="btn"><input type="file" multiple accept="image/jpeg,image/png,image/webp" style=${{display:'none'}} onChange=${e=>{addPh(e.target.files);e.target.value=''}}/>＋ Dodaj zdjęcie</label></div>
  <div class="acts" style=${{marginBottom:14}}><input class="txt" style=${{flex:2,minWidth:220,marginTop:0}} placeholder="Wklej link (Instagram, Pinterest, YouTube…)" value=${lu} onInput=${e=>setLu(e.target.value)}/>
   <input class="txt" style=${{flex:1,minWidth:160,marginTop:0}} placeholder="Krótki opis (opcjonalnie)" value=${ln} onInput=${e=>setLn(e.target.value)}/><button class="btn sec" disabled=${!lu.trim()} onClick=${addLink}>Dodaj link</button></div>
  ${ierr&&html`<p class="err">${ierr}</p>`}
  ${!nI&&html`<p class="empty">Nie ma jeszcze inspiracji.</p>`}
  <div class="cinsp">${I.photos.map(x=>html`<figure key=${x.id}><a href=${x.src} target="_blank" rel="noopener"><img src=${x.src} alt=${x.cap||'Inspiracja'}/></a>
   <figcaption>${x.cap&&html`<span>${x.cap}</span>`}<small class="meta">${who(x)} · ${fmt(x.d)}</small>${x.uid===user.id&&html`<button class="link" onClick=${()=>upI(i=>({...i,photos:i.photos.filter(y=>y.id!==x.id)}))}>Usuń</button>`}</figcaption></figure>`)}</div>
  ${I.links.length>0&&html`<div class="panel" style=${{marginTop:16}}><b>Linki</b>${I.links.map(x=>html`<div class="clink" key=${x.id}><a href=${x.url} target="_blank" rel="noopener">${x.url.replace(/^https?:\/\/(www\.)?/,'').slice(0,60)}</a>${x.note&&html`<span>${x.note}</span>`}
   <small class="meta">${who(x)} · ${fmt(x.d)}</small>${x.uid===user.id&&html`<button class="link" onClick=${()=>upI(i=>({...i,links:i.links.filter(y=>y.id!==x.id)}))}>Usuń</button>`}</div>`)}</div>`}</div>`;

 return html`<div class="wrap cview">${header}
  ${list.length>1&&html`<div class="seg cprojs" role="tablist" aria-label="Twoje projekty">${list.map(p=>html`<button key=${p.id} class=${p.id===P.id?'on':''} onClick=${()=>pick(p)}>${p.name}</button>`)}</div>`}
  <div class="chero"><div><span class="meta">Twój projekt</span><h1>${P.name}</h1>
    <p class="meta">Wersja ${L.n} z ${fmt(L.date).split(',')[0]} · ${shotsOf(L).length} ${shotsOf(L).length===1?'ujęcie':'ujęcia'}</p></div>
   <div class="cstats"><span class="chip open"><i></i>${cnt('open')} czeka na poprawkę</span><span class="chip done"><i></i>${cnt('done')} poprawione</span>${cnt('closed')>0&&html`<span class="chip closed"><i></i>${cnt('closed')} zamknięte</span>`}</div></div>
  ${P.versions.length>1&&tab==='uwagi'&&html`<div class="seg" role="group" aria-label="Wersja projektu" style=${{marginBottom:14}}>${P.versions.map(v=>html`<button key=${v.n} class=${v.n===vn?'on':''} onClick=${()=>{setVer(v.n);setAdding(null)}}>Wersja ${v.n}${v.n===L.n?' (aktualna)':''}</button>`)}</div>`}
  <div class="seg" style=${{marginBottom:18}}><button class=${tab==='uwagi'?'on':''} onClick=${()=>setTab('uwagi')}>Wizualizacje i uwagi</button><button class=${tab==='insp'?'on':''} onClick=${()=>{setTab('insp');setAdding(null)}}>Inspiracje${nI?' ('+nI+')':''}</button></div>
  ${tab==='uwagi'?Viz():Insp()}</div>`}
