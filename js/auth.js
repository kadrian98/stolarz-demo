// Logowanie przez Supabase (e-mail i hasło), sesja i rola użytkownika.
const AUTH_ERR=e=>{const m=(e&&e.message)||'';return /invalid login credentials/i.test(m)?'Nieprawidłowy e-mail lub hasło.':/email not confirmed/i.test(m)?'To konto nie zostało jeszcze potwierdzone. Potwierdź je w panelu Supabase.':/fetch|network/i.test(m)?'Brak połączenia z serwerem logowania. Spróbuj ponownie.':/rate|too many/i.test(m)?'Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.':'Nie udało się zalogować. Spróbuj ponownie.'};
function Login(){const[em,setEm]=useState(''),[pw,setPw]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const go=async e=>{e.preventDefault();if(!em.trim()||!pw){setErr('Wpisz e-mail i hasło.');return}setBusy(true);setErr('');
  try{const{error}=await sb.auth.signInWithPassword({email:em.trim(),password:pw});if(error)setErr(AUTH_ERR(error))}catch(x){setErr(AUTH_ERR(x))}setBusy(false)};
 return html`<div class="login"><form class="lbox" onSubmit=${go} noValidate>
  <span class="logo">Meble na wymiar</span>
  <h1>Zaloguj się</h1>
  ${!sb?html`<p class="err">Logowanie nie jest jeszcze skonfigurowane: brakuje adresu projektu Supabase lub klucza.</p>`:''}
  <div class="fld"><label for="lem">E-mail</label><input id="lem" class="txt" type="email" autocomplete="username" value=${em} onInput=${e=>setEm(e.target.value)} disabled=${!sb}/></div>
  <div class="fld"><label for="lpw">Hasło</label><input id="lpw" class="txt" type="password" autocomplete="current-password" value=${pw} onInput=${e=>setPw(e.target.value)} disabled=${!sb}/></div>
  ${err&&html`<p class="err" role="alert">${err}</p>`}
  <button class="btn" type="submit" disabled=${busy||!sb}>${busy?'Logowanie…':'Zaloguj się'}</button>
  <p class="meta">Nie masz konta? Dostęp dostaniesz w zaproszeniu od wykonawcy.</p>
 </form></div>`}
function Gate(){const[ses,setSes]=useState(sb?undefined:null),[role,setRole]=useState(undefined),[name,setName]=useState(''),[inv,setInv]=useState(()=>sb&&readInvite()),uid=ses&&ses.user.id;
 // Rola z tabeli profiles (stolarz / klient). Gdy nie da się jej odczytać, panel działa jak dla stolarza.
 useEffect(()=>{setRole(undefined);if(!uid)return;sb.from('profiles').select('role,full_name').eq('id',uid).maybeSingle().then(({data})=>{setName(data&&data.full_name||'');setRole(data&&data.role||null)},()=>setRole(null))},[uid]);
 useEffect(()=>{if(!sb)return;sb.auth.getSession().then(({data})=>setSes(data.session||null)).catch(()=>setSes(null));
  const{data}=sb.auth.onAuthStateChange((_e,s)=>setSes(s||null));return()=>data.subscription.unsubscribe()},[]);
 // Link z zaproszenia: najpierw ustawienie hasła, potem zwykły panel.
 if(inv)return html`<${SetPassword} inv=${inv} onDone=${()=>setInv(null)}/>`;
 if(ses===undefined)return html`<div class="login"><p class="meta">Ładowanie…</p></div>`;
 if(!ses)return html`<${Login}/>`;
 if(role===undefined)return html`<div class="login"><p class="meta">Ładowanie…</p></div>`;
 return html`<${App} user=${ses.user} name=${name} role=${role} onOut=${()=>sb.auth.signOut()}/>`}
