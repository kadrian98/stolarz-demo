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

function Thread({note,s,ctl,hdr,acts,tid,backLabel,cname,links,parent,openLink,onBack,onReply,onRename,mine=m=>m.a==='Stolarz',isNew=()=>false}){
 const[v,setV]=useState(''),first=note.thread[0],rest=note.thread.slice(1),fn=rest.findIndex(m=>m.t==='msg'&&isNew(m)),who=m=>m.a==='Klient'?(cname||'Klient'):m.a,cm=note.kind==='comment';
 return html`<div class="panel" id=${tid}><button class="link" onClick=${onBack}>${backLabel}</button>
  <div class="th-h"><span class=${'dot '+s}>${note.id}</span>${onRename?html`<${Edit} value=${lbl(note)} onSave=${onRename}/>`:html`<b>${lbl(note)}</b>`}${hdr}<span class="bd">${s==='done'?'Poprawiono w wersji '+note.addedIn:LBL[s]}</span></div>
  ${ctl}
  ${parent&&html`<p class="meta" style=${{margin:'0 0 10px'}}>Dotyczy uwagi: ${openLink?html`<button class="link" style=${{padding:0,textDecoration:'underline'}} onClick=${()=>openLink(parent)}>${lbl(parent)}</button>`:lbl(parent)}</p>`}
  ${links&&links.length>0&&html`<div class="links"><div class="sh">Niebieskie komentarze przy tej uwadze</div>${links.map(c=>{const tx=c.thread[0].x.length>70?c.thread[0].x.slice(0,70)+'…':c.thread[0].x;return openLink?html`<button class="lk" key=${c.id} onClick=${()=>openLink(c)}><span class="dot info">${c.id}</span><span>${tx}</span></button>`:html`<div class="lk" key=${c.id}><span class="dot info">${c.id}</span><span>${tx}</span></div>`})}</div>`}
  <div class="sh">Rozmowa</div>
  <div class="msgs"><div class=${'clientbox'+(cm?' c':'')+(isNew(first)?' new':'')}><div class="sh">${cm?'Komentarz stolarza':'Zgłoszenie klienta'}${isNew(first)&&html` <span class="nw">Nowe</span>`}</div><small class="meta">${who(first)} · ${fmt(first.d)}</small><p>${first.x}</p></div>
   ${rest.map((m,i)=>m.t==='ev'?html`<div class=${'ev'+(m.k==='c'?' c':'')} key=${i}>${m.x} · ${fmt(m.d)}</div>`:
   html`${i===fn&&html`<div class="newsep" key=${'n'+i}><span>Nowe</span></div>`}<div class=${'msg'+(mine(m)?' me':'')+(isNew(m)?' new':'')} key=${i}><small>${who(m)} · ${fmt(m.d)}</small><p>${m.x}</p></div>`)}</div>
  <textarea placeholder="Napisz odpowiedź…" value=${v} onInput=${e=>setV(e.target.value)}></textarea>
  <div class="acts"><button class="btn" disabled=${!v.trim()} onClick=${()=>{onReply(v.trim());setV('')}}>Dodaj odpowiedź</button>${acts}</div></div>`}


// Wybór konta klienta (konta zakłada administrator w Supabase).
// Na górze propozycja: najnowsze konto, które nie ma jeszcze żadnego projektu.
function ClientPick({clients,used,value,onChange}){
 const[q,setQ]=useState(''),nm=c=>c.name||c.email,sug=clients.find(c=>!used.has(c.id));
 const f=q.trim().toLowerCase(),list=clients.filter(c=>c!==sug&&(!f||(c.name+' '+c.email).toLowerCase().includes(f)));
 const row=(c,tag)=>html`<button type="button" key=${c.id} class=${'cpick'+(value===c.id?' on':'')+(tag?' sug':'')} aria-pressed=${value===c.id} onClick=${()=>onChange(value===c.id?null:c)}>
  <span class="cav">${nm(c).trim().charAt(0).toUpperCase()||'?'}</span><span class="cnm"><b>${nm(c)}</b>${c.name&&html`<small>${c.email}</small>`}</span>
  ${tag&&html`<span class="ctag">${tag}</span>`}${!tag&&(used.has(c.id)||c.joined===false)&&html`<small class="meta">${[c.joined===false&&'zaproszony',used.has(c.id)&&'ma już projekt'].filter(Boolean).join(' · ')}</small>`}</button>`;
 if(!clients.length)return html`<p class="meta">Nie ma jeszcze kont klientów.</p>`;
 return html`<div class="cpicks">${sug&&(!f||(sug.name+' '+sug.email).toLowerCase().includes(f))&&row(sug,'Propozycja · nowy klient')}
  ${clients.length>4&&html`<input class="txt" placeholder="Szukaj klienta po imieniu lub e-mailu" value=${q} onInput=${e=>setQ(e.target.value)}/>`}
  <div class="cplist">${list.map(c=>row(c))}${f&&!list.length&&html`<p class="meta">Brak klienta „${q}”.</p>`}</div></div>`}
