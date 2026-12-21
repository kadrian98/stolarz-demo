// Zaproszenia klientów: wywołanie funkcji Supabase „invite-client”,
// okno z linkiem dla stolarza i ekran ustawiania hasła dla klienta.

// Stolarz zakłada konto klienta albo prosi o nowy link (reset: link do zmiany hasła).
async function inviteClient({email,name,reset}){
 if(!sb)throw new Error('Brak połączenia z Supabase.');
 let res;
 try{res=await sb.functions.invoke('invite-client',{body:{email,name:name||'',reset:!!reset}})}
 catch(e){throw new Error('Brak połączenia z serwerem. Spróbuj ponownie.')}
 const{data,error}=res;
 if(error){let m='',st=error.context&&error.context.status;
  try{const b=await error.context.json();m=b&&b.error||''}catch(e){}
  if(!m)m=st===404?'Funkcja zaproszeń (invite-client) nie jest jeszcze wdrożona w Supabase.'
   :error.name==='FunctionsFetchError'?'Nie udało się połączyć z funkcją zaproszeń. Sprawdź, czy funkcja invite-client jest wdrożona w Supabase.'
   :'Nie udało się utworzyć zaproszenia. Spróbuj ponownie.';
  throw new Error(m)}
 if(!data||!data.client)throw new Error('Nieoczekiwana odpowiedź funkcji zaproszeń.');
 return data}

const EMAIL_OK=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((e||'').trim());
const siteUrl=()=>location.origin+location.pathname.replace(/index\.html$/,'');
// Link prowadzi na tę stronę. Zaproszenie zużywa się dopiero po kliknięciu „Ustaw hasło”,
// więc podgląd linku w WhatsAppie czy Messengerze go nie spali.
const inviteUrl=l=>siteUrl()+'#zaproszenie='+encodeURIComponent(l.token_hash)+'&typ='+(l.type==='recovery'?'haslo':'konto');
const readInvite=()=>{const h=new URLSearchParams((location.hash||'').replace(/^#/,''));const t=h.get('zaproszenie');
 return t?{token:t,type:h.get('typ')==='haslo'?'recovery':'invite'}:null};

async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){
 const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();
 let ok=false;try{ok=document.execCommand('copy')}catch(x){}a.remove();return ok}}

// Okno po utworzeniu konta lub linku. inv: {name,email,project,url,existing,joined,reset}
function InviteBox({inv,sig='',onClose}){const[done,setDone]=useState('');
 const who=inv.name||inv.email;
 const msg=inv.url&&(inv.reset
  ?`Dzień dobry,\n\npod tym linkiem można ustawić nowe hasło do panelu klienta:\n${inv.url}\n\nLogowanie: ${siteUrl()} (e-mail: ${inv.email}).${sig?`\n\nPozdrawiam\n${sig}`:''}`
  :`Dzień dobry,\n\nzapraszam do panelu klienta${sig?` firmy ${sig}`:''}${inv.project?`, w którym jest projekt „${inv.project}”`:''}. Można w nim oglądać wizualizacje i zgłaszać uwagi.\n\nAby wejść, proszę otworzyć link i ustawić hasło:\n${inv.url}\n\nKolejne logowania: ${siteUrl()} (e-mail: ${inv.email} i ustawione hasło).${sig?`\n\nPozdrawiam\n${sig}`:''}`);
 const cp=async(t,l)=>{setDone(await copyText(t)?l:'Nie udało się skopiować. Zaznacz link i skopiuj ręcznie.')};
 const subj=inv.reset?'Nowe hasło do panelu klienta':'Zaproszenie do panelu klienta';
 return html`<div class="ov"><div class="modal inv" role="dialog" aria-modal="true" aria-labelledby="invh">
  <h1 id="invh">${inv.url?(inv.reset?'Link do nowego hasła':'Zaproszenie gotowe'):'Klient ma już konto'}</h1>
  ${inv.url?html`<p class="meta">${inv.reset
    ?html`Klient: <b>${who}</b>. Wyślij mu ten link, a ustawi przez niego nowe hasło.`
    :html`${inv.existing?'Nowy link zaproszenia. Klient':'Założono konto klienta'}: <b>${who}</b>${inv.name?` (${inv.email})`:''}${inv.project?html`, projekt „${inv.project}”`:''}. Wyślij klientowi link SMS-em, WhatsAppem albo e-mailem. Klient ustawi przez niego hasło i zobaczy swój panel.`}</p>
   <div class="invl"><input class="txt" readonly value=${inv.url} aria-label="Link zaproszenia" onFocus=${e=>e.target.select()}/></div>
   <div class="acts"><button class="btn" onClick=${()=>cp(inv.url,'Skopiowano link.')}>Kopiuj link</button>
    <button class="btn sec" onClick=${()=>cp(msg,'Skopiowano wiadomość z linkiem.')}>Kopiuj wiadomość</button>
    ${navigator.share&&html`<button class="btn sec" onClick=${()=>navigator.share({title:subj,text:msg}).catch(()=>{})}>Udostępnij…</button>`}
    <a class="btn sec" href=${'mailto:'+encodeURIComponent(inv.email)+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(msg)}>Napisz e-mail</a></div>
   ${done&&html`<p class="ok" role="status">${done}</p>`}
   <p class="meta small">Link działa jeden raz i wygasa po pewnym czasie. Jeśli klient nie zdąży, w projekcie w zakładce „Klient” utworzysz nowy.</p>`
  :html`<p class="meta">Klient <b>${who}</b>${inv.name?` (${inv.email})`:''} ma już aktywne konto${inv.project?html`. Projekt „${inv.project}” jest do niego przypisany i klient zobaczy go po zalogowaniu`:''}. Link nie jest potrzebny.</p>`}
  <div class="foot"><button class="btn" onClick=${onClose}>Gotowe</button></div></div></div>`}

const PW_ERR=e=>{const m=(e&&e.message)||'';return /should be different|same/i.test(m)?'Nowe hasło musi być inne niż poprzednie.'
 :/weak|least|characters|password/i.test(m)?'Hasło jest za słabe. Użyj dłuższego hasła z literami i cyframi.'
 :/fetch|network/i.test(m)?'Brak połączenia z serwerem. Spróbuj ponownie.':'Nie udało się zapisać hasła. Spróbuj ponownie.'};

// Ekran z linku zaproszenia: klient ustawia hasło i od razu wchodzi do panelu.
function SetPassword({inv,onDone}){const[p1,setP1]=useState(''),[p2,setP2]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[ok,setOk]=useState(false),[bad,setBad]=useState(false),[agree,setAgree]=useState(false);
 const reset=inv.type==='recovery';
 const leave=()=>{history.replaceState(null,'',location.pathname+location.search);onDone()};
 const go=async e=>{e.preventDefault();setErr('');
  if(p1.length<8){setErr('Hasło musi mieć co najmniej 8 znaków.');return}
  if(p1!==p2){setErr('Hasła się różnią. Wpisz to samo hasło dwa razy.');return}
  if(!reset&&!agree){setErr('Zaakceptuj regulamin, aby założyć konto.');return}
  setBusy(true);
  try{if(!ok){const{error}=await sb.auth.verifyOtp({token_hash:inv.token,type:inv.type});
    if(error){setBusy(false);if(/fetch|network/i.test(error.message||'')){setErr('Brak połączenia z serwerem. Spróbuj ponownie.');return}setBad(true);return}setOk(true)}
   const{error}=await sb.auth.updateUser({password:p1});if(error){setErr(PW_ERR(error));setBusy(false);return}
   // akceptacja regulaminu; gdy się nie zapisze, panel poprosi o nią po zalogowaniu
   if(!reset)await saveConsents().catch(x=>console.warn('legal_consents',x&&x.message));
   leave()}catch(x){setErr(PW_ERR(x));setBusy(false)}};
 if(bad)return html`<div class="login"><div class="lbox"><span class="logo">Meble na wymiar</span>
  <h1>Link wygasł</h1><p class="meta">Ten link był już użyty albo minął czas jego ważności. Poproś o nowy link osobę, która Cię zaprosiła.</p>
  <p class="meta">Jeśli hasło jest już ustawione, możesz się po prostu zalogować.</p>
  <button class="btn" onClick=${leave}>Przejdź do logowania</button></div></div>`;
 return html`<div class="login"><form class="lbox" onSubmit=${go} noValidate>
  <span class="logo">Meble na wymiar</span>
  <h1>${reset?'Ustaw nowe hasło':'Witaj! Ustaw hasło'}</h1>
  <p class="meta">${reset?'Wpisz nowe hasło do panelu klienta.':'Zaproszono Cię do panelu klienta. Ustaw hasło, którym będziesz się logować razem ze swoim adresem e-mail.'}</p>
  <div class="fld"><label for="np1">Hasło (co najmniej 8 znaków)</label><input id="np1" class="txt" type="password" autocomplete="new-password" value=${p1} onInput=${e=>setP1(e.target.value)}/></div>
  <div class="fld"><label for="np2">Powtórz hasło</label><input id="np2" class="txt" type="password" autocomplete="new-password" value=${p2} onInput=${e=>setP2(e.target.value)}/></div>
  ${!reset&&html`<${ConsentChk} v=${agree} on=${x=>{setAgree(x);setErr('')}} dis=${busy}/>`}
  ${err&&html`<p class="err" role="alert">${err}</p>`}
  <button class="btn" type="submit" disabled=${busy||!sb}>${busy?'Zapisywanie…':'Ustaw hasło i wejdź'}</button>
  <p class="meta lfoot"><${LegalLinks}/></p>
 </form></div>`}
