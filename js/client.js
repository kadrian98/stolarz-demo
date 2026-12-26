// Panel klienta: prosty widok jego projektu.
// Klient widzi wizualizacje z pinezkami, swoje i stolarza odpowiedzi, statusy uwag
// i inspiracje. Może dodać uwagę (jeśli stolarz nie zablokował), odpowiadać, dodawać inspiracje
// i zaakceptować najnowszą wersję projektu.
const CST={open:'Czeka na poprawkę',done:'Poprawione',closed:'Zamknięte'};
const CGR=[['open','Czekają na poprawkę'],['done','Poprawione'],['closed','Zamknięte']];

function ClientPanel({user,name,company=null,onOut,projects,setProjects,rd=RD0,accept,save,retry}){
 const act=projects.filter(p=>!p.archived),list=act.length?act:projects;
 const[pid,setPid]=useState(()=>{const p=list.find(hasShots)||list[0];return p&&p.id}),[ver,setVer]=useState(null),[shot,setShot]=useState(null),[sel,setSel]=useState(null),
  [adding,setAdding]=useState(null),[tab,setTab]=useState('uwagi'),[seen,setSeen]=useState(null),[am,setAm]=useState(null),[lu,setLu]=useState(''),[ln,setLn]=useState(''),[ierr,setIerr]=useState(''),
  [thm,setThm]=useState(()=>{try{return localStorage.getItem('ps-theme')==='dark'?'dark':'warm'}catch(e){return'warm'}});
 useEffect(()=>{document.documentElement.setAttribute('data-theme',thm);try{localStorage.setItem('ps-theme',thm)}catch(e){}},[thm]);
 useEffect(()=>{if(sel!=null&&innerWidth<900)setTimeout(()=>{const e=document.getElementById('cthread');e&&e.scrollIntoView({behavior:'smooth',block:'nearest'})},60)},[sel]);
 const P=projects.find(p=>p.id===pid)||list[0];
 // Otwarcie wątku = przeczytany; „seen” pamięta poprzedni odczyt, żeby wyróżnić nowe wiadomości.
 const openN=P&&sel!=null&&P.notes.find(n=>n.id===sel),openK=openN?P.id+':'+openN.id:'';
 useEffect(()=>{if(!openN)return;setSeen({k:openK,at:rd.readAt(P,openN)});rd.markRead(P,openN)},[openK]);
 const nU=p=>p.notes.filter(n=>n.kind!=='comment'&&rd.unread(p,n)).length;
 const cn=coName(company),wyk=cn||'Wykonawca',co=company||{};
 // kontakt z wykonawcą na dole panelu (gdy uzupełnił dane firmy)
 const foot=html`<footer class="cfoot">${(co.phone||co.email)&&html`<span>Kontakt${cn?' · '+cn:' z wykonawcą'}</span>`}${co.phone&&html`<a href=${'tel:'+co.phone.replace(/[^\d+]/g,'')}>📞 ${co.phone}</a>`}${co.email&&html`<a href=${'mailto:'+co.email}>✉ ${co.email}</a>`}<${LegalLinks}/></footer>`;
 const header=html`<header><span class="logo cbrand">${co.logo&&html`<img class="clogo" src=${co.logo} alt=""/>`}<span><b>${cn||'Panel klienta'}</b>${cn&&html`<small>Panel klienta</small>`}</span></span>
  <div class="who">${SaveBadge(save,retry)}<${Av} name=${name} title=${user.email}/><span class="meta" title=${user.email}>${user.email}</span><button class="thm" onClick=${()=>setThm(thm==='dark'?'warm':'dark')} aria-label=${thm==='dark'?'Przełącz na jasny motyw':'Przełącz na ciemny motyw'}><span class="ti">${thm==='dark'?'☀':'☾'}</span><span class="tl">${thm==='dark'?'Jasny':'Ciemny'}</span></button><button class="thm" onClick=${onOut}>Wyloguj</button></div></header>`;
 if(!P)return html`<div class="wrap">${header}<div class="panel cempty"><h1>Twój projekt jest w przygotowaniu</h1><p class="meta">Wykonawca jeszcze nie dodał wizualizacji. Gdy to zrobi, zobaczysz ją tutaj.</p></div>${foot}</div>`;

 // Projekt założony bez zdjęć: klient widzi tylko informację, bez uwag i akceptacji.
 if(!hasShots(P))return html`<div class="wrap cview">${header}
  ${list.length>1&&html`<div class="seg cprojs" role="tablist" aria-label="Twoje projekty">${list.map(p=>html`<button key=${p.id} class=${p.id===P.id?'on':''} onClick=${()=>{setPid(p.id);setVer(null);setShot(null);setSel(null);setAdding(null);setTab('uwagi')}}>${p.name}</button>`)}</div>`}
  <div class="panel cempty"><h1>${P.name}</h1><p class="meta">Projekt jest w przygotowaniu. Gdy wykonawca doda wizualizacje, zobaczysz je tutaj.</p></div>${foot}</div>`;
 const L=lat(P),vn=ver&&P.versions.some(v=>v.n===ver)?ver:L.n,V=P.versions.find(v=>v.n===vn),isL=vn===L.n,shots=shotsOf(V),sh=shots.includes(shot)?shot:shots[0];
 const notes=P.notes.filter(n=>n.kind!=='comment'&&n.from<=vn),cnt=k=>notes.filter(n=>st(n,vn)===k).length,cur=notes.find(n=>n.id===sel),locked=!!P.clientLock;
 const pins=notes.filter(n=>n.shot===sh&&V.pins[n.id]).map(n=>({id:n.id,status:st(n,vn),unread:rd.unread(P,n),...V.pins[n.id]}));
 // Akceptacja: ostatnia akceptacja i czy dotyczy najnowszej wersji (wtedy nowych uwag już nie ma).
 const accs=P.acc||[],accLast=accs[accs.length-1],accL=accs.find(a=>a.n===L.n),openL=P.notes.filter(n=>n.kind!=='comment'&&st(n,L.n)==='open').length;
 // Po akceptacji najnowszej wersji i przy blokadzie klient nie dodaje uwag ani odpowiedzi (pilnuje tego też baza).
 const canWrite=!locked&&!accL,canAdd=isL&&canWrite;
 // Podgląd oświadczenia. Zapisaną treść tworzy baza (funkcja acceptance_statement), tym samym tekstem.
 const statement=`Akceptuję projekt „${P.name}” w wersji ${L.n} z ${fmt(L.date).split(',')[0]}. Potwierdzam, że wizualizacje w tej wersji przedstawiają to, co ma zostać wykonane. Akceptacja nie oznacza jeszcze skierowania do produkcji: wykonawca${cn?` (${cn})`:''} sprawdzi projekt technicznie przed rozpoczęciem prac. Dalsze zmiany wymagają osobnego uzgodnienia z wykonawcą.`;
 const doAccept=async()=>{setAm({...am,busy:true,err:''});
  try{await accept(P,L.n,statement);setAm(null)}
  catch(e){const m=(e&&e.message)||'';setAm({...am,busy:false,err:/najnowsz/i.test(m)?'Wykonawca dodał w międzyczasie nową wersję. Odśwież stronę i obejrzyj ją przed akceptacją.'
   :/czeka jeszcze na poprawk/i.test(m)?'Nie wszystkie uwagi są jeszcze poprawione. Odśwież stronę i sprawdź uwagi.'
   :/duplicate|unique/i.test(m)?'Ta wersja jest już zaakceptowana. Odśwież stronę.':/fetch|network/i.test(m)?'Brak połączenia z serwerem. Spróbuj ponownie.':'Nie udało się zapisać akceptacji. Spróbuj ponownie.'})}};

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
 const I={photos:[],links:[],...(P.insp||{})},nI=I.photos.length+I.links.length,who=x=>x.by==='Stolarz'?wyk:x.uid===user.id?'Ty':(x.by||'Klient');

 const NoteList=()=>html`<div class="panel"><div class="cnh"><b>Twoje uwagi</b><span class="meta">${notes.length?notes.length+' '+(notes.length===1?'uwaga':notes.length<5?'uwagi':'uwag'):''}</span></div>
  ${!notes.length&&html`<p class="meta">Nie ma jeszcze uwag. ${canAdd?'Kliknij „＋ Dodaj uwagę”, a potem miejsce na zdjęciu, którego dotyczy.':''}</p>`}
  ${CGR.map(([k,l])=>{const g=notes.filter(n=>st(n,vn)===k);return g.length>0&&html`<div class="cgr" key=${k}><div class="sh">${l} (${g.length})</div>
   ${g.map(n=>{const r=n.thread.filter(m=>m.t==='msg').length-1,u=rd.unread(P,n);return html`<button class=${'cnote'+(u?' unread':'')} key=${n.id} onClick=${()=>{setSel(n.id);setShot(n.shot);setAdding(null)}}>
    <span class=${'dot '+k}>${n.id}</span><span><b>${lbl(n)}</b>${u&&html` <span class="nw">Nowe</span>`}<span class="ctx">${n.thread[0].x}</span><small class="meta">Ujęcie ${n.shot}${k==='done'?' · poprawione w wersji '+n.addedIn:''}${r>0?' · '+r+' '+(r===1?'odpowiedź':r<5?'odpowiedzi':'odpowiedzi'):''}</small></span></button>`})}</div>`})}</div>`;
 const AddBox=()=>html`<div class="panel cadd"><b>Nowa uwaga</b>
  <p class="meta">${adding.x==null?'Kliknij na zdjęciu miejsce, którego dotyczy uwaga.':'Pinezka ustawiona. Kliknij w inne miejsce, aby ją przenieść.'}</p>
  <textarea placeholder="Opisz, co chcesz zmienić, np. „Proszę o jaśniejszy kolor frontów.”" value=${adding.text} onInput=${e=>setAdding({...adding,text:e.target.value})}></textarea>
  <div class="acts"><button class="btn" disabled=${adding.x==null||!adding.text.trim()} onClick=${addNote}>Wyślij uwagę do wykonawcy</button><button class="btn sec" onClick=${()=>setAdding(null)}>Anuluj</button></div></div>`;

 const Viz=()=>html`<div class="grid"><div>
   <${Stage} src=${V.images[sh]} pins=${pins} sel=${sel} onPin=${id=>{if(id>0){setSel(id);setAdding(null)}}} info=${id=>{const n=notes.find(x=>x.id===id);return n&&{t:lbl(n),x:n.thread[0].x}}}
    onAdd=${adding&&isL?(x,y)=>setAdding({...adding,x,y,shot:sh}):null}/>
   <div class="thumbs">${shots.length>1&&shots.map(s=>html`<button key=${s} class=${s===sh?'on':''} onClick=${()=>setShot(s)} aria-label=${'Ujęcie '+s}><img src=${V.images[s]} alt=${'Ujęcie '+s}/></button>`)}
    <div class="addb">${canAdd&&!adding&&html`<button class="btn" onClick=${()=>{setSel(null);setAdding({text:'',shot:sh})}}>＋ Dodaj uwagę</button>`}</div></div>
   ${!isL&&html`<p class="meta">Oglądasz wersję ${vn}. Aktualna jest wersja ${L.n}${!locked&&!accL?' i tam możesz dodać nową uwagę':''}.</p>`}
   ${locked&&!accL&&html`<p class="cinfo">Wykonawca wyłączył dodawanie uwag i odpowiedzi w tym projekcie. W razie pytań skontaktuj się z wykonawcą.</p>`}</div>
  <div>${adding?AddBox():cur?html`<${Thread} key=${P.id+'-'+cur.id} tid="cthread" backLabel="← Wszystkie uwagi" note=${cur} s=${st(cur,vn)} cname="Ty" sub=${'Ujęcie '+cur.shot+' · wersja '+vn} ph="Napisz do wykonawcy…" sname=${wyk} ctag="Komentarz wykonawcy"
    mine=${m=>m.a!=='Stolarz'} isNew=${seen&&seen.k===P.id+':'+cur.id?rd.isNewFor(seen.at):()=>false} onBack=${()=>setSel(null)} onReply=${canWrite?x=>reply(cur.id,x):null} offMsg=${accL?'Projekt jest zaakceptowany, więc odpowiedzi są wyłączone. W razie pytań skontaktuj się z wykonawcą.':'Wykonawca wyłączył odpowiedzi w tym projekcie. W razie pytań skontaktuj się z wykonawcą.'}/>`:NoteList()}</div></div>`;

 const Insp=()=>html`<div><p class="meta" style=${{marginTop:0}}>Zdjęcia i linki, które pokazują, co Ci się podoba. Wykonawca je widzi.</p>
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
  ${list.length>1&&html`<div class="seg cprojs" role="tablist" aria-label="Twoje projekty">${list.map(p=>html`<button key=${p.id} class=${p.id===P.id?'on':''} onClick=${()=>pick(p)}>${p.name}${nU(p)>0&&html` <span class="nw">${nU(p)}</span>`}</button>`)}</div>`}
  <div class="chero"><div><span class="meta">Twój projekt</span><h1>${P.name}</h1>
    <p class="meta">Wersja ${L.n} z ${fmt(L.date).split(',')[0]} · ${shotsOf(L).length} ${shotsOf(L).length===1?'ujęcie':'ujęcia'}</p></div>
   <div class="cstats"><span class="chip open"><i></i>${cnt('open')} czeka na poprawkę</span><span class="chip done"><i></i>${cnt('done')} poprawione</span>${cnt('closed')>0&&html`<span class="chip closed"><i></i>${cnt('closed')} zamknięte</span>`}</div></div>
  ${accL?html`<div class="accb"><b>✓ Projekt zaakceptowany</b> <span>Wersja ${accL.n} · ${fmt(accL.at)}</span><span class="meta">Ta wersja jest zamknięta: nie można już dodać uwag ani odpowiedzi. Wykonawca sprawdzi projekt technicznie i przygotuje go do produkcji. Jeśli chcesz coś zmienić, skontaktuj się z wykonawcą.</span></div>`
   :html`<div class="cacc"><div><b>${accLast?`Zaakceptowano wersję ${accLast.n}. Wykonawca dodał nową wersję ${L.n}.`:'Projekt Ci odpowiada?'}</b>
    <span class="meta">${openL>0?`Akceptacja będzie możliwa, gdy wszystkie uwagi zostaną poprawione albo zamknięte. Na poprawkę ${openL===1?'czeka jeszcze 1 uwaga':`czekają jeszcze ${openL} ${openL<5?'uwagi':'uwag'}`}.`:`Gdy wszystko się zgadza, zaakceptuj aktualną wersję (${L.n}). Wykonawca dostanie potwierdzenie i sprawdzi projekt technicznie przed produkcją.`}</span></div>
    <button class="btn" disabled=${openL>0} onClick=${()=>{setAdding(null);setAm({step:1,chk:false,busy:false,err:''})}}>✓ Akceptuję projekt</button></div>`}
  ${am&&am.step===2&&html`<div class="ov"><div class="modal cam cconf" role="alertdialog" aria-modal="true" aria-labelledby="cam2h" aria-describedby="cam2d"><div class="cico" aria-hidden="true">⚠️</div>
   <h1 id="cam2h">Na pewno akceptujesz projekt?</h1>
   <div id="cam2d"><p>Po akceptacji <b>tej wersji nie da się już zmienić</b>: projekt „${P.name}” w wersji ${L.n} zostaje zapisany i zamknięty, a uwagi i odpowiedzi zostaną wyłączone. Wykonawca sprawdzi projekt technicznie (wymiary, materiały, okucia) i dopiero potem skieruje go do produkcji.</p>
   <p class="meta">Późniejsze zmiany trzeba będzie osobno uzgodnić z wykonawcą i mogą oznaczać dodatkowy koszt oraz dłuższy termin.</p></div>
   ${am.err&&html`<p class="err" role="alert">${am.err}</p>`}
   <div class="foot"><button class="btn sec" onClick=${()=>setAm({...am,step:1,err:''})} disabled=${am.busy}>Wróć</button><button class="btn" autofocus disabled=${am.busy} onClick=${doAccept}>${am.busy?'Zapisywanie…':'Tak, akceptuję'}</button></div></div></div>`}
  ${am&&am.step===1&&html`<div class="ov"><div class="modal cam" role="dialog" aria-modal="true" aria-labelledby="camh"><h1 id="camh">Akceptacja projektu</h1>
   ${openL>0&&html`<p class="cwarn">Nie wszystkie uwagi są poprawione. Akceptacja będzie możliwa, gdy wykonawca je poprawi albo zamknie.</p>`}
   <blockquote>${statement}</blockquote>
   <label class="chk"><input type="checkbox" checked=${am.chk} onChange=${e=>setAm({...am,chk:e.target.checked})}/>Potwierdzam powyższe oświadczenie</label>
   <p class="meta small">Akceptacja zapisze się z datą i Twoim adresem e-mail (${user.email}). Nie da się jej cofnąć w aplikacji.</p>
   ${am.err&&html`<p class="err" role="alert">${am.err}</p>`}
   <div class="foot"><button class="btn sec" onClick=${()=>setAm(null)}>Anuluj</button><button class="btn" disabled=${!am.chk||openL>0} onClick=${()=>setAm({...am,step:2})}>Akceptuję projekt</button></div></div></div>`}
  ${P.versions.length>1&&tab==='uwagi'&&html`<div class="seg" role="group" aria-label="Wersja projektu" style=${{marginBottom:14}}>${P.versions.map(v=>html`<button key=${v.n} class=${v.n===vn?'on':''} onClick=${()=>{setVer(v.n);setAdding(null)}}>Wersja ${v.n}${v.n===L.n?' (aktualna)':''}</button>`)}</div>`}
  <div class="seg" style=${{marginBottom:18}}><button class=${tab==='uwagi'?'on':''} onClick=${()=>setTab('uwagi')}>Wizualizacje i uwagi${nU(P)>0&&html` <span class="nw">${nU(P)} ${nowe(nU(P))}</span>`}</button><button class=${tab==='insp'?'on':''} onClick=${()=>{setTab('insp');setAdding(null)}}>Inspiracje${nI?' ('+nI+')':''}</button></div>
  ${tab==='uwagi'?Viz():Insp()}${foot}</div>`}
