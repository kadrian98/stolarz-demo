// Dane firmy wykonawcy: nazwa i logo dla klientów, kontakt oraz dane do regulaminu
// i polityki prywatności. Zapis w tabeli company_settings (jeden wiersz).
const CO0={name:'',legal_name:'',nip:'',address:'',email:'',phone:'',logo:null};
const coName=c=>(c&&c.name||'').trim();

// Logo zmniejszone w przeglądarce do 256 px, żeby zmieściło się w bazie jako mały obrazek.
function shrinkLogo(f){return new Promise((ok,no)=>{
 if(!/^image\/(png|jpeg|webp|svg\+xml|gif)$/.test(f.type)){no(new Error('Wybierz obrazek PNG, JPG, WebP albo SVG.'));return}
 const r=new FileReader();r.onerror=()=>no(new Error('Nie udało się wczytać pliku.'));
 r.onload=()=>{const im=new Image();im.onerror=()=>no(new Error('Nie udało się odczytać obrazka.'));
  im.onload=()=>{const w=im.naturalWidth||256,h=im.naturalHeight||256,k=Math.min(1,256/Math.max(w,h)),c=document.createElement('canvas');
   c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
   let u=c.toDataURL('image/png');if(u.length>280000)u=c.toDataURL('image/webp',.9);if(u.length>280000)no(new Error('Logo jest za duże. Wybierz prostszy obrazek.'));else ok(u)};
  im.src=r.result};
 r.readAsDataURL(f)})}

function CompanyBox({co,onSave,onClose}){
 const[f,setF]=useState(()=>({...CO0,...(co||{})})),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const set=k=>e=>setF({...f,[k]:e.target.value});
 const pick=async e=>{const x=e.target.files&&e.target.files[0];e.target.value='';if(!x)return;try{const logo=await shrinkLogo(x);setF(v=>({...v,logo}));setErr('')}catch(z){setErr(z.message)}};
 const save=async()=>{const em=f.email.trim();if(em&&!EMAIL_OK(em)){setErr('Wpisz poprawny e-mail kontaktowy albo zostaw pole puste.');return}
  setBusy(true);setErr('');
  try{await onSave({name:f.name.trim(),legal_name:f.legal_name.trim(),nip:f.nip.trim(),address:f.address.trim(),email:em,phone:f.phone.trim(),logo:f.logo||null});onClose()}
  catch(z){setErr(z&&z.message||'Nie udało się zapisać danych firmy.');setBusy(false)}};
 const inp=(k,l,ph,t)=>html`<div class="fld"><label for=${'co-'+k}>${l}</label><input id=${'co-'+k} class="txt" type=${t||'text'} placeholder=${ph||''} value=${f[k]} onInput=${set(k)} disabled=${busy}/></div>`;
 return html`<div class="ov"><div class="modal cobox" role="dialog" aria-modal="true" aria-labelledby="coh"><h1 id="coh">Dane firmy</h1>
  <p class="meta">Klienci widzą nazwę, logo i kontakt w swoim panelu. Ekran logowania zostaje neutralny („Meble na wymiar”).</p>
  <div class="colo"><div class="colo-p">${f.logo?html`<img src=${f.logo} alt="Logo firmy"/>`:html`<span class="meta">Brak logo</span>`}</div>
   <div class="acts"><label class="btn sm sec"><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style=${{display:'none'}} onChange=${pick} disabled=${busy}/>${f.logo?'Zmień logo':'Wybierz logo'}</label>
    ${f.logo&&html`<button class="link" onClick=${()=>setF({...f,logo:null})} disabled=${busy}>Usuń logo</button>`}</div></div>
  ${inp('name','Nazwa widoczna dla klientów','np. Meble Kowalski')}
  <div class="fgrid two">${inp('phone','Telefon kontaktowy','+48 …','tel')}${inp('email','E-mail kontaktowy','kontakt@firma.pl','email')}</div>
  <div class="cosec"><b>Dane do regulaminu i polityki prywatności</b><p class="meta">Według RODO klient musi wiedzieć, kto jest administratorem jego danych. Te dane trafią do dokumentów.</p></div>
  ${inp('legal_name','Pełna nazwa firmy','np. Jan Kowalski Meble Kowalski')}
  <div class="fgrid two">${inp('nip','NIP','np. 123-456-78-90')}${inp('address','Adres siedziby','ul. Leśna 1, 00-000 Miasto')}</div>
  ${err&&html`<p class="err" role="alert">${err}</p>`}
  <div class="foot"><button class="btn sec" onClick=${onClose} disabled=${busy}>Anuluj</button><button class="btn" onClick=${save} disabled=${busy}>${busy?'Zapisywanie…':'Zapisz'}</button></div></div></div>`}
