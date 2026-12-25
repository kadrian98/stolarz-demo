// Regulamin i polityka prywatności panelu klienta.
//
// Treść dokumentów jest tutaj, a dane firmy (administrator danych, usługodawca) pochodzą
// z „Dane firmy” w panelu stolarza (funkcja public_company() działa też bez logowania).
// Dokumenty otwierają się pod adresem strony z #regulamin albo #prywatnosc.
//
// LEGAL_V to wersja dokumentów. Po zmianie treści, która wymaga ponownej akceptacji,
// trzeba zmienić LEGAL_V (np. na datę zmiany): każdy klient przy następnym logowaniu
// zobaczy ekran akceptacji nowej wersji. Zgody są w tabeli legal_consents.
const LEGAL_V='2026-12-25';
const LEGAL_DATE='25 grudnia 2026 r.';
const DOCS={regulamin:'Regulamin panelu klienta',prywatnosc:'Polityka prywatności'};
const readDoc=()=>{const h=(location.hash||'').replace(/^#/,'');return DOCS[h]?h:null};

async function loadPublicCompany(){if(!sb)return null;try{const{data,error}=await sb.rpc('public_company');if(error)return null;return Array.isArray(data)?data[0]||null:data}catch(e){return null}}

// Zapis akceptacji regulaminu i potwierdzenia zapoznania się z polityką (data i autor z bazy).
async function saveConsents(){const{error}=await sb.from('legal_consents').upsert([{doc:'regulamin',version:LEGAL_V},{doc:'prywatnosc',version:LEGAL_V}],{onConflict:'user_id,doc,version',ignoreDuplicates:true});if(error)throw error}
// true: zaakceptowana aktualna wersja; false: brak; null: nie da się sprawdzić (np. brak migracji).
async function hasConsents(uid){try{const{data,error}=await sb.from('legal_consents').select('doc').eq('user_id',uid).eq('version',LEGAL_V);if(error)return null;
 return ['regulamin','prywatnosc'].every(d=>(data||[]).some(x=>x.doc===d))}catch(e){return null}}

function ConsentChk({v,on,dis}){return html`<label class="chk lchk"><input type="checkbox" checked=${v} disabled=${dis} onChange=${e=>on(e.target.checked)}/>
 <span>Akceptuję <a href="#regulamin" target="_blank" rel="noopener">Regulamin</a> i potwierdzam zapoznanie się z <a href="#prywatnosc" target="_blank" rel="noopener">Polityką prywatności</a>.</span></label>`}
const LegalLinks=()=>html`<span class="llinks"><a href="#regulamin">Regulamin</a> · <a href="#prywatnosc">Polityka prywatności</a></span>`;

// Ekran po zalogowaniu, gdy klient nie zaakceptował aktualnej wersji dokumentów.
function ConsentScreen({onDone,onOut}){const[v,setV]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const go=async e=>{e.preventDefault();if(!v){setErr('Zaznacz pole, aby przejść dalej.');return}setBusy(true);setErr('');
  try{await saveConsents();onDone()}catch(x){setErr('Nie udało się zapisać akceptacji. Spróbuj ponownie.');setBusy(false)}};
 return html`<div class="login"><form class="lbox" onSubmit=${go} noValidate><span class="logo">Meble na wymiar</span>
  <h1>Regulamin i prywatność</h1>
  <p class="meta">Zanim przejdziesz do panelu, zapoznaj się z regulaminem i polityką prywatności (wersja z ${LEGAL_DATE}). Dokumenty otworzą się w nowej karcie.</p>
  <${ConsentChk} v=${v} on=${x=>{setV(x);setErr('')}} dis=${busy}/>
  ${err&&html`<p class="err" role="alert">${err}</p>`}
  <button class="btn" type="submit" disabled=${busy}>${busy?'Zapisywanie…':'Przejdź do panelu'}</button>
  <button class="link" type="button" onClick=${onOut}>Wyloguj</button></form></div>`}

// Strona dokumentu (dostępna bez logowania).
function LegalPage({kind}){const[co,setCo]=useState(undefined);
 useEffect(()=>{let live=true;loadPublicCompany().then(c=>{if(live)setCo(c||{})});return()=>{live=false}},[]);
 useEffect(()=>{document.title=DOCS[kind]+' · Meble na wymiar';window.scrollTo(0,0);return()=>{document.title='Meble na wymiar'}},[kind]);
 const back=e=>{e.preventDefault();if(window.opener&&history.length<=1){window.close();return}history.replaceState(null,'',location.pathname+location.search);window.dispatchEvent(new HashChangeEvent('hashchange'))};
 return html`<div class="legal-wrap"><nav class="legal-nav"><a href="#" onClick=${back}>← Wróć</a><span>${kind==='regulamin'?html`<a href="#prywatnosc">Polityka prywatności</a>`:html`<a href="#regulamin">Regulamin</a>`}</span>
  <button class="link" onClick=${()=>window.print()}>Drukuj / PDF</button></nav>
  <article class="legal">${co===undefined?html`<p class="meta">Ładowanie…</p>`:kind==='regulamin'?Regulamin(co):Prywatnosc(co)}</article></div>`}

const lv=(v,ph)=>v&&String(v).trim()?String(v).trim():html`<span class="lph">[${ph}]</span>`;
const firma=c=>html`${lv(c.legal_name||c.name,'pełna nazwa firmy')}, ${lv(c.address,'adres siedziby')}, NIP ${lv(c.nip,'NIP')}`;
const kontakt=c=>html`e-mail: ${c.email?html`<a href=${'mailto:'+c.email}>${c.email}</a>`:lv('','e-mail kontaktowy')}${c.phone?html`, tel. ${c.phone}`:''}`;
const missing=c=>!(c.legal_name||c.name)||!c.address||!c.nip||!c.email;

function Regulamin(c){const url=siteUrl();return html`
 <h1>Regulamin panelu klienta</h1><p class="meta">Wersja z ${LEGAL_DATE}</p>
 ${missing(c)&&html`<p class="lwarn">Dokument nie jest kompletny: wykonawca nie uzupełnił jeszcze danych firmy.</p>`}
 <h2>§ 1. Postanowienia ogólne</h2><ol>
  <li>Regulamin określa zasady korzystania z panelu klienta dostępnego pod adresem <a href=${url}>${url}</a> (dalej: <b>Panel</b>). Jest to regulamin, o którym mowa w art. 8 ustawy z dnia 18 lipca 2002 r. o świadczeniu usług drogą elektroniczną.</li>
  <li>Usługodawcą jest ${firma(c)}, ${kontakt(c)} (dalej: <b>Wykonawca</b>).</li>
  <li>Panel służy do współpracy Klienta z Wykonawcą przy projektowaniu mebli na wymiar: oglądania wizualizacji, zgłaszania uwag i akceptacji projektu.</li>
  <li>Regulamin nie zastępuje umowy na wykonanie mebli. Cenę, termin, zakres prac i pozostałe warunki wykonania mebli określa odrębna umowa między Klientem a Wykonawcą.</li>
  <li>Regulamin jest dostępny bezpłatnie w Panelu, także przed zalogowaniem, w formie, która pozwala go wydrukować i zapisać.</li></ol>
 <h2>§ 2. Definicje</h2><ol>
  <li><b>Klient</b>: osoba, której Wykonawca udostępnił Konto w Panelu w związku z projektem mebli.</li>
  <li><b>Konto</b>: indywidualny dostęp do Panelu chroniony adresem e-mail i hasłem.</li>
  <li><b>Projekt</b>: wizualizacje mebli przygotowane przez Wykonawcę, w kolejnych wersjach, wraz z uwagami i rozmowami.</li>
  <li><b>Uwaga</b>: zgłoszenie Klienta zaznaczone w miejscu na wizualizacji, wraz z rozmową na jej temat.</li>
  <li><b>Akceptacja</b>: oświadczenie Klienta, że wybrana wersja Projektu przedstawia meble, które mają zostać wykonane.</li></ol>
 <h2>§ 3. Rodzaj i zakres usług</h2><ol>
  <li>Wykonawca świadczy w Panelu nieodpłatnie następujące usługi: prowadzenie Konta; udostępnianie Projektów i ich wersji; dodawanie Uwag i prowadzenie rozmów z Wykonawcą; dodawanie zdjęć i linków z inspiracjami; składanie Akceptacji.</li>
  <li>Wykonawca może wyłączyć w danym Projekcie dodawanie nowych Uwag. Odpowiadanie w istniejących rozmowach pozostaje wtedy możliwe.</li></ol>
 <h2>§ 4. Wymagania techniczne i bezpieczeństwo</h2><ol>
  <li>Do korzystania z Panelu potrzebne są: urządzenie z dostępem do internetu, aktualna przeglądarka internetowa (np. Chrome, Firefox, Safari, Edge) z włączoną obsługą JavaScript i pamięci przeglądarki oraz aktywny adres e-mail.</li>
  <li>Korzystanie z internetu wiąże się z ryzykiem, m.in. wyłudzenia danych logowania (phishing), złośliwego oprogramowania i przechwycenia transmisji na niezabezpieczonych sieciach. Wykonawca chroni Panel szyfrowanym połączeniem (HTTPS) i hasłem.</li>
  <li>Klient zachowuje hasło w tajemnicy, nie udostępnia Konta innym osobom i wylogowuje się na urządzeniach, z których korzystają inne osoby. Wykonawca nigdy nie prosi o podanie hasła.</li></ol>
 <h2>§ 5. Zawarcie i rozwiązanie umowy</h2><ol>
  <li>Konto zakłada wyłącznie Wykonawca, wysyłając Klientowi zaproszenie. Umowa o świadczenie usług drogą elektroniczną zostaje zawarta, gdy Klient ustawi hasło i zaakceptuje Regulamin. Umowa jest zawarta na czas nieokreślony.</li>
  <li>Klient może w każdej chwili rozwiązać umowę bez podania przyczyny, wysyłając Wykonawcy prośbę o usunięcie Konta na adres e-mail z § 1 ust. 2.</li>
  <li>Wykonawca może rozwiązać umowę z zachowaniem 14-dniowego okresu wypowiedzenia, informując Klienta e-mailem, w szczególności po zakończeniu realizacji mebli. Wykonawca może zablokować Konto ze skutkiem natychmiastowym, jeżeli Klient dostarcza treści o charakterze bezprawnym albo w inny sposób rażąco narusza Regulamin.</li>
  <li>Po rozwiązaniu umowy dane są przechowywane i usuwane zgodnie z Polityką prywatności.</li></ol>
 <h2>§ 6. Zasady korzystania z Panelu</h2><ol>
  <li>Klientowi nie wolno dostarczać treści o charakterze bezprawnym, w szczególności naruszających prawa osób trzecich, dobra osobiste lub prawa autorskie.</li>
  <li>Klient zamieszcza w Panelu tylko zdjęcia i inne materiały, do których ma prawo. Zamieszczając je, Klient zezwala Wykonawcy na korzystanie z nich wyłącznie w celu przygotowania i realizacji Projektu.</li>
  <li>Wizualizacje i inne materiały Wykonawcy udostępnione w Panelu służą wyłącznie do realizacji Projektu.</li></ol>
 <h2>§ 7. Akceptacja Projektu</h2><ol>
  <li>Klient może zaakceptować najnowszą wersję Projektu, gdy wszystkie Uwagi do tej wersji zostały poprawione albo zamknięte. Przed zapisaniem Akceptacji Panel wyświetla treść oświadczenia i prosi o dodatkowe potwierdzenie.</li>
  <li>Akceptacja zapisuje się wraz z datą i godziną (według czasu serwera), adresem e-mail Klienta, numerem wersji Projektu i treścią oświadczenia. Akceptacji nie można zmienić ani cofnąć w Panelu.</li>
  <li>Zaakceptowana wersja Projektu jest przechowywana w niezmienionej postaci. Po Akceptacji dodawanie nowych Uwag i odpowiedzi do zaakceptowanej wersji jest wyłączone. Zmiany po Akceptacji wymagają odrębnego uzgodnienia z Wykonawcą i mogą wpłynąć na cenę i termin wykonania mebli.</li>
  <li>Akceptacja potwierdza wygląd Projektu i nie jest jeszcze skierowaniem do produkcji. Przed rozpoczęciem produkcji Wykonawca sprawdza Projekt technicznie.</li>
  <li>Jeżeli Wykonawca udostępni nową wersję Projektu, może ona wymagać nowej Akceptacji.</li>
  <li>Akceptacja nie ogranicza uprawnień Klienta wynikających z bezwzględnie obowiązujących przepisów prawa, w szczególności z tytułu niezgodności towaru z umową.</li></ol>
 <h2>§ 8. Reklamacje</h2><ol>
  <li>Reklamacje dotyczące działania Panelu można składać e-mailem na adres z § 1 ust. 2. Reklamacja powinna zawierać adres e-mail Konta i opis problemu.</li>
  <li>Wykonawca rozpatruje reklamację w ciągu 14 dni od jej otrzymania i odpowiada e-mailem.</li>
  <li>Klient będący konsumentem może skorzystać z pozasądowych sposobów rozpatrywania sporów, np. z pomocy miejskiego lub powiatowego rzecznika konsumentów albo wojewódzkiego inspektoratu Inspekcji Handlowej.</li>
  <li>Reklamacje dotyczące samych mebli rozpatruje się według umowy na ich wykonanie i przepisów prawa.</li></ol>
 <h2>§ 9. Dane osobowe</h2>
  <p>Zasady przetwarzania danych osobowych opisuje <a href="#prywatnosc">Polityka prywatności</a>.</p>
 <h2>§ 10. Zmiany Regulaminu</h2><ol>
  <li>Wykonawca może zmienić Regulamin z ważnych przyczyn, w szczególności zmiany przepisów, zmiany funkcji Panelu lub względów bezpieczeństwa.</li>
  <li>O zmianie Klient dowie się przy najbliższym logowaniu. Dalsze korzystanie z Panelu wymaga akceptacji nowej wersji. Klient, który jej nie akceptuje, może rozwiązać umowę zgodnie z § 5 ust. 2.</li></ol>
 <h2>§ 11. Postanowienia końcowe</h2><ol>
  <li>W sprawach nieuregulowanych stosuje się przepisy prawa polskiego, w tym Kodeksu cywilnego i ustawy o świadczeniu usług drogą elektroniczną.</li>
  <li>Postanowienia Regulaminu nie wyłączają ani nie ograniczają praw konsumenta wynikających z bezwzględnie obowiązujących przepisów prawa.</li></ol>`}

function Prywatnosc(c){return html`
 <h1>Polityka prywatności</h1><p class="meta">Wersja z ${LEGAL_DATE}</p>
 ${missing(c)&&html`<p class="lwarn">Dokument nie jest kompletny: wykonawca nie uzupełnił jeszcze danych firmy.</p>`}
 <p>Ta polityka wyjaśnia, jak przetwarzamy dane osobowe w panelu klienta (dalej: <b>Panel</b>). Realizuje obowiązek informacyjny z art. 13 RODO (rozporządzenie Parlamentu Europejskiego i Rady (UE) 2016/679).</p>
 <h2>1. Administrator danych</h2>
  <p>Administratorem danych jest ${firma(c)} (dalej: <b>Administrator</b>). W sprawach danych osobowych można się kontaktować: ${kontakt(c)}.</p>
 <h2>2. Jakie dane przetwarzamy</h2><ul>
  <li>imię i nazwisko oraz adres e-mail (podane przy zaproszeniu do Panelu);</li>
  <li>numer telefonu i adres realizacji, jeżeli zostały przekazane Administratorowi;</li>
  <li>treści dodawane w Panelu: uwagi, wiadomości, zdjęcia i linki z inspiracjami;</li>
  <li>informacje o akceptacji projektu (data, godzina, numer wersji, treść oświadczenia) oraz o akceptacji Regulaminu;</li>
  <li>informacje o tym, które wiadomości zostały przeczytane (żeby oznaczać nowe wiadomości);</li>
  <li>dane techniczne: adres IP, typ przeglądarki i czas połączeń, zapisywane w dziennikach serwerów przez dostawców infrastruktury.</li></ul>
 <h2>3. Cele i podstawy prawne</h2><ul>
  <li><b>prowadzenie Konta i świadczenie usług Panelu, przygotowanie i realizacja projektu mebli</b>: art. 6 ust. 1 lit. b RODO (umowa i działania przed jej zawarciem);</li>
  <li><b>udokumentowanie ustaleń i akceptacji projektu, ustalenie, dochodzenie lub obrona roszczeń</b>: art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes Administratora);</li>
  <li><b>zapewnienie bezpieczeństwa Panelu</b>: art. 6 ust. 1 lit. f RODO;</li>
  <li><b>wypełnienie obowiązków prawnych</b>, np. rozpatrywanie reklamacji, obowiązki księgowe i podatkowe: art. 6 ust. 1 lit. c RODO.</li></ul>
  <p>Podanie danych jest dobrowolne, ale bez nich nie można korzystać z Panelu.</p>
 <h2>4. Odbiorcy danych</h2>
  <p>Dane przetwarzają na zlecenie Administratora dostawcy usług technicznych:</p><ul>
  <li><b>Supabase, Inc.</b>: baza danych, logowanie i przechowywanie zdjęć;</li>
  <li><b>Cloudflare, Inc.</b>: hosting strony oraz serwer plików cdnjs, z którego pobierane są biblioteki strony;</li>
  <li><b>jsDelivr</b> (serwer plików, z którego pobierane są biblioteki strony): otrzymuje adres IP i informacje o przeglądarce w celu dostarczenia plików.</li></ul>
  <p>Dane mogą też otrzymać podmioty świadczące Administratorowi usługi księgowe lub prawne oraz organy publiczne, jeżeli wynika to z przepisów prawa.</p>
 <h2>5. Przekazywanie danych poza EOG</h2>
  <p>Supabase i Cloudflare mają siedzibę w USA, dlatego dane mogą być przekazywane poza Europejski Obszar Gospodarczy. Odbywa się to na podstawie decyzji Komisji Europejskiej stwierdzającej odpowiedni stopień ochrony (EU-US Data Privacy Framework), jeżeli dostawca jest nią objęty, albo na podstawie standardowych klauzul umownych zatwierdzonych przez Komisję Europejską (art. 46 ust. 2 lit. c RODO). Kopię zabezpieczeń można uzyskać, kontaktując się z Administratorem.</p>
 <h2>6. Jak długo przechowujemy dane</h2><ul>
  <li>dane Konta i projektu: przez czas korzystania z Panelu i realizacji mebli, a potem do upływu okresu przedawnienia roszczeń związanych z umową, nie dłużej niż 6 lat od zakończenia realizacji;</li>
  <li>dane potrzebne do rozliczeń: przez okres wymagany przepisami podatkowymi (5 lat od końca roku, w którym powstał obowiązek podatkowy);</li>
  <li>dzienniki techniczne: przez okres określony przez dostawców infrastruktury, zwykle nie dłużej niż kilkadziesiąt dni.</li></ul>
  <p>Na prośbę Klienta Konto zostanie usunięte wcześniej. Administrator może zachować dane niezbędne do obrony przed roszczeniami, w szczególności zapis akceptacji projektu.</p>
 <h2>7. Twoje prawa</h2>
  <p>Masz prawo do: dostępu do danych i otrzymania ich kopii (art. 15 RODO), sprostowania (art. 16), usunięcia (art. 17), ograniczenia przetwarzania (art. 18), przenoszenia danych przetwarzanych na podstawie umowy (art. 20) oraz sprzeciwu wobec przetwarzania na podstawie prawnie uzasadnionego interesu (art. 21). Aby skorzystać z tych praw, skontaktuj się z Administratorem.</p>
  <p>Masz też prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).</p>
 <h2>8. Zautomatyzowane decyzje</h2>
  <p>Dane nie służą do zautomatyzowanego podejmowania decyzji ani do profilowania.</p>
 <h2>9. Pliki cookies i pamięć przeglądarki</h2>
  <p>Panel nie używa plików cookies reklamowych ani analitycznych. W pamięci przeglądarki (localStorage) zapisuje tylko informacje niezbędne do działania: sesję logowania i wybrany motyw kolorów. Bez nich nie da się pozostać zalogowanym, dlatego nie wymagają zgody. Możesz je usunąć w ustawieniach przeglądarki lub wylogowując się.</p>
 <h2>10. Zmiany polityki</h2>
  <p>O istotnych zmianach tej polityki poinformujemy w Panelu przy najbliższym logowaniu.</p>`}
