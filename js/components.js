// Komponenty wielokrotnego użytku: edycja nazwy, pinezka, zdjęcie z pinezkami, wątek uwagi.
function Edit({value,onSave,big}){
 const[e,setE]=useState(false),[v,setV]=useState(value),save=()=>{onSave(v.trim()||value);setE(false)};
 return e?html`<span class="ed"><input value=${v} autofocus onInput=${x=>setV(x.target.value)} onKeyDown=${k=>{if(k.key==='Enter')save();if(k.key==='Escape')setE(false)}}/><button class="btn sm" onClick=${save}>Zapisz</button><button class="btn sm sec" onClick=${()=>setE(false)}>Anuluj</button></span>`:
 html`<span class="ed"><b class=${big?'big':''}>${value}</b><button class="ico" title="Zmień nazwę" aria-label="Zmień nazwę" onClick=${()=>{setV(value);setE(true)}}>✎</button></span>`}

function Pin({n,status,x,y,active,onClick,onDown,drag,onEnter,onLeave,unread}){
 return html`<button class=${'pin '+status+(active?' active':'')+(drag?' drag':'')+(unread?' unread':'')} style=${{left:x+'%',top:y+'%'}} onClick=${onClick} onPointerDown=${onDown} onPointerEnter=${onEnter} onPointerLeave=${onLeave} aria-label=${'Uwaga '+n+': '+LBL[status]+(unread?', nowa wiadomość':'')}><i><b>${n}${status==='done'?'✓':''}</b></i></button>`}

function Stage({src,pins,sel,onPin,onMove,info,onAdd,hide,onHide,cshow,onCom}){
 const ref=useRef(),dr=useRef(null),[hov,setHov]=useState(null),vis=pins.filter(p=>!hide||p.id<0);
 const rel=e=>{const r=ref.current.getBoundingClientRect();return[clamp((e.clientX-r.left)/r.width*100),clamp((e.clientY-r.top)/r.height*100)]};
 const mv=e=>{if(dr.current==null)return;const[x,y]=rel(e);onMove(dr.current,x,y)};
 const bub=vis.filter(p=>p.id>0&&((p.id===hov&&dr.current==null)||(cshow&&p.status==='info'))).map(p=>{const i=info&&info(p.id);return i&&html`<div class=${'bub'+(p.status==='info'?' cbub':'')} key=${'b'+p.id} style=${{left:clamp(p.x,18,82)+'%',top:p.y+'%',zIndex:p.id===hov?5:3,transform:p.y>38?'translate(-50%,calc(-100% - 54px))':'translate(-50%,10px)'}}><b>${i.t}</b><br/>${i.x.length>130?i.x.slice(0,130)+'…':i.x}</div>`});
 return html`<div class=${'stage'+(onAdd?' adding':'')} ref=${ref} onPointerMove=${mv} onPointerUp=${()=>dr.current=null}>
  <img src=${src} alt="Wizualizacja" draggable="false" onClick=${e=>{if(onAdd){const[x,y]=rel(e);onAdd(x,y)}}}/>
  <div class="vtools">${onCom&&html`<button class=${'vis'+(cshow?' on':'')} title=${cshow?'Komentarze zawsze widoczne (kliknij, aby pokazywać po najechaniu)':'Komentarze tylko po najechaniu (kliknij, aby pokazywać zawsze)'} aria-label="Komentarze zawsze widoczne" aria-pressed=${!!cshow} onClick=${onCom}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke=${cshow?'#2f6fdb':'#2b2d31'} strokeWidth="1.8" strokeLinejoin="round"><path d="M4 5h16v11H10l-4 4v-4H4z"/></svg></button>`}
   ${onHide&&html`<button class="vis" title=${hide?'Pokaż znaczniki':'Ukryj znaczniki'} aria-label=${hide?'Pokaż znaczniki':'Ukryj znaczniki'} aria-pressed=${!hide} onClick=${onHide}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2b2d31" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>${hide&&html`<path d="M4 4l16 16"/>`}</svg></button>`}</div>
  ${bub}
  ${vis.map(p=>html`<${Pin} key=${p.id} n=${p.lab||p.id} status=${p.status} x=${p.x} y=${p.y} active=${sel===p.id} drag=${!!onMove&&p.drag} unread=${!!p.unread}
   onEnter=${()=>setHov(p.id)} onLeave=${()=>setHov(null)}
   onClick=${()=>onPin&&onPin(p.id)} onDown=${e=>{if(onMove&&p.drag){e.preventDefault();dr.current=p.id;setHov(null);e.currentTarget.setPointerCapture(e.pointerId)}}}/>`)}
 </div>`}

// Status uwagi jako etykieta z menu (stolarz zmienia, klient tylko widzi).
const ST_OPTS=[['open','Do poprawy','Czeka na zmianę w projekcie'],['done','Poprawiono','Zmiana jest już w projekcie'],['closed','Zamknięte','Temat zakończony']];
const chipTxt=(s,n)=>s==='done'?'Poprawiono'+(n&&n.addedIn?' w wersji '+n.addedIn:''):s==='closed'?'Zamknięte':s==='info'?'Komentarz':'Do poprawy';
function StatusMenu({s,note,onPick,dis}){const[o,setO]=useState(false),ref=useRef(null);
 useEffect(()=>{if(!o)return;const f=e=>{if(ref.current&&!ref.current.contains(e.target))setO(false)},k=e=>{if(e.key==='Escape')setO(false)};
  document.addEventListener('pointerdown',f);document.addEventListener('keydown',k);return()=>{document.removeEventListener('pointerdown',f);document.removeEventListener('keydown',k)}},[o]);
 const chip=html`<span class=${'tc-chip '+s}><i></i>${chipTxt(s,note)}${onPick&&!dis?' ▾':''}</span>`;
 if(!onPick)return chip;
 return html`<span class="tc-sm" ref=${ref}><button type="button" class="tc-smb" title="Zmień status uwagi" aria-haspopup="menu" aria-expanded=${o} disabled=${dis} onClick=${()=>setO(!o)}>${chip}</button>
  ${o&&html`<div class="tc-sml" role="menu">${ST_OPTS.map(([k,l,h])=>html`<button type="button" key=${k} role="menuitemradio" aria-checked=${k===s} class=${k===s?'on':''} onClick=${()=>{setO(false);if(k!==s)onPick(k)}}>
   <i class=${'tc-d '+k}></i><span><b>${l}</b><small>${h}</small></span>${k===s&&html`<em>✓</em>`}</button>`)}</div>`}</span>`}

// Wątek uwagi jako czat: zgłoszenie to pierwszy dymek, odpowiedzi w dymkach (moje po prawej),
// zdarzenia (nowa wersja, zmiana statusu) jako szare wpisy pośrodku, narzędzia nad polem pisania.
// Bez onReply (np. projekt zaakceptowany) zamiast pola wiadomości jest informacja offMsg.
function Thread({note,s,ctl,hdr,acts,tid,backLabel,cname,links,parent,openLink,onBack,onReply,offMsg='Odpowiedzi są wyłączone.',onRename,onStatus,statusDis,sub,sname='Stolarz',ctag='Komentarz stolarza',ph='Napisz wiadomość…',mine=m=>m.a==='Stolarz',isNew=()=>false}){
 const[v,setV]=useState(''),first=note.thread[0],rest=note.thread.slice(1),fn=rest.findIndex(m=>m.t==='msg'&&isNew(m)),who=m=>mine(m)?'Ty':m.a==='Klient'?(cname||'Klient'):m.a==='Stolarz'?sname:m.a,cm=note.kind==='comment';
 const send=()=>{const x=v.trim();if(!x||!onReply)return;onReply(x);setV('')};
 const bub=(m,cls,tag,k)=>html`<div class=${'msg tc-b'+(mine(m)?' me':'')+(isNew(m)?' new':'')+cls} key=${k}>${tag&&html`<span class="tc-tg">${tag}</span>`}<small>${who(m)} · ${fmt(m.d)}${isNew(m)&&html` <span class="nw">Nowe</span>`}</small><p>${m.x}</p></div>`;
 return html`<div class="panel tc" id=${tid}>
  <div class="tc-top"><button class="link" onClick=${onBack}>${backLabel}</button>${cm?html`<span class="tc-chip info"><i></i>${ctag}</span>`:html`<${StatusMenu} s=${s} note=${note} onPick=${onStatus} dis=${statusDis}/>`}</div>
  <div class="tc-h"><span class=${'dot '+s}>${note.id}</span><div>${onRename?html`<${Edit} value=${lbl(note)} onSave=${onRename}/>`:html`<b>${lbl(note)}</b>`}${sub&&html`<small class="meta">${sub}</small>`}</div></div>
  ${ctl}
  ${parent&&html`<p class="meta" style=${{margin:'0 0 10px'}}>Dotyczy uwagi: ${openLink?html`<button class="link" style=${{padding:0,textDecoration:'underline'}} onClick=${()=>openLink(parent)}>${lbl(parent)}</button>`:lbl(parent)}</p>`}
  ${links&&links.length>0&&html`<div class="links"><div class="sh">Niebieskie komentarze przy tej uwadze</div>${links.map(c=>{const tx=c.thread[0].x.length>70?c.thread[0].x.slice(0,70)+'…':c.thread[0].x;return openLink?html`<button class="lk" key=${c.id} onClick=${()=>openLink(c)}><span class="dot info">${c.id}</span><span>${tx}</span></button>`:html`<div class="lk" key=${c.id}><span class="dot info">${c.id}</span><span>${tx}</span></div>`})}</div>`}
  <div class="tc-chat">${bub(first,' first'+(cm?' c':''),cm?ctag:'Uwaga klienta','f')}
   ${rest.map((m,i)=>m.t==='ev'?html`<div class=${'tc-ev'+(m.k==='c'?' c':'')} key=${i}>${m.x} · ${fmt(m.d)}</div>`:
   html`${i===fn&&html`<div class="newsep" key=${'n'+i}><span>Nowe</span></div>`}${bub(m,'','',i)}`)}
   ${!rest.some(m=>m.t==='msg')&&html`<p class="meta tc-none">${onReply?'Brak odpowiedzi. Napisz, jeśli masz pytanie.':'Brak odpowiedzi.'}</p>`}</div>
  ${(hdr||acts)&&html`<div class="tc-tools">${hdr}${acts}</div>`}
  ${!onReply?html`<p class="tc-off" role="status">${offMsg}</p>`:html`<div class="tc-comp"><textarea rows="1" placeholder=${ph} aria-label="Treść wiadomości" value=${v} onInput=${e=>{setV(e.target.value);e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,160)+'px'}}
    onKeyDown=${e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}}}></textarea>
   <button type="button" class="tc-send" aria-label="Wyślij" title="Wyślij (Enter)" disabled=${!v.trim()} onClick=${send}>➤</button></div>`}</div>`}


// Awatar: inicjały z imienia i nazwiska (np. „Anna Kowalska” → „AK”).
// Bez imienia (albo dla stolarza) szara sylwetka, jak profil bez zdjęcia.
const initials=n=>(n||'').trim().split(/\s+/).filter(w=>/^\p{L}/u.test(w)).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('');
function Av({name,big,title}){const i=initials(name);
 return i?html`<span class=${'av'+(big?' big':'')} title=${title}>${i}</span>`
  :html`<span class=${'av blank'+(big?' big':'')} title=${title}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15.5" r="7.5"/><path d="M5.5 36c1.6-7.6 7.4-12 14.5-12s12.9 4.4 14.5 12z"/></svg></span>`}

// Klient z bazy: wyszukiwarka z podpowiedziami (imię, nazwisko lub e-mail).
// Bez wpisanego tekstu pokazuje ostatnio dodanych klientów. Brak wyniku: propozycja dodania nowego klienta.
const cNm=c=>c.name||c.email,cHit=(c,f)=>f.split(/\s+/).every(w=>(c.name+' '+c.email).toLowerCase().includes(w));
function CRow({c,used,tag,on,onClick}){const m=[c.joined===false&&'zaproszony',used&&used.has(c.id)&&'ma już projekt'].filter(Boolean).join(' · ');
 return html`<button type="button" class=${'cpick'+(on?' on':'')} onClick=${onClick}>
  <${Av} name=${c.name}/><span class="cnm"><b>${cNm(c)}</b>${c.name&&html`<small>${c.email}</small>`}</span>
  ${m&&html`<small class="meta">${m}</small>`}${tag&&html`<span class="ctag">${tag}</span>`}</button>`}
function ClientSearch({clients,used,value,onChange,onNew,onClear,autoFocus}){
 const[q,setQ]=useState(''),[edit,setEdit]=useState(false),f=q.trim().toLowerCase(),cur=value&&clients.find(c=>c.id===value);
 const pick=c=>{setQ('');setEdit(false);onChange(c)};
 if(cur&&!edit)return html`<div class="csel"><${CRow} c=${cur} used=${used} on=${1} onClick=${()=>setEdit(true)}/>
  <div class="acts"><button type="button" class="btn sm sec" onClick=${()=>setEdit(true)}>Zmień klienta</button>${onClear&&html`<button type="button" class="link" onClick=${onClear}>Odłącz konto</button>`}</div></div>`;
 if(!clients.length)return html`<p class="meta">W bazie nie ma jeszcze klientów.${onNew&&html` <button type="button" class="link" onClick=${()=>onNew('')}>Dodaj nowego klienta</button>`}</p>`;
 const hits=f?clients.filter(c=>cHit(c,f)):clients.slice(0,6);
 return html`<div class="csearch"><input class="txt" type="search" placeholder="Wpisz imię, nazwisko lub e-mail klienta" value=${q} autofocus=${autoFocus}
   onInput=${e=>setQ(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'&&f&&hits.length){e.preventDefault();pick(hits[0])}}}/>
  <small class="meta">${f?(hits.length?'Pasujący klienci':''):'Ostatnio dodani klienci'}</small>
  <div class="cplist">${hits.map(c=>html`<${CRow} key=${c.id} c=${c} used=${used} onClick=${()=>pick(c)}/>`)}</div>
  ${f&&!hits.length&&html`<div class="cnone"><span>Nie ma klienta „${q.trim()}” w bazie.</span>${onNew&&html`<button type="button" class="btn sm" onClick=${()=>onNew(q.trim())}>＋ Dodaj jako nowego klienta</button>`}</div>`}
  ${cur&&html`<button type="button" class="link" onClick=${()=>{setQ('');setEdit(false)}}>Anuluj zmianę</button>`}</div>`}
