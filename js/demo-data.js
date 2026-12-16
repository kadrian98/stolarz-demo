// Przykładowe projekty pokazywane po zalogowaniu (dane trzymane w przeglądarce).
const IMG1='img/kuchnia-zasciankowa.jpg',IMG2='img/kuchnia-pustulki.jpg';
const IMG4='img/lazienka-ujecie-1.jpg',IMG5='img/lazienka-ujecie-2.jpg';
const demo={id:1,name:'Kuchnia Zaściankowa',nid:5,
client:{name:'Anna Kowalska',phone:'+48 601 234 567',email:'anna.kowalska@example.com',address:'ul. Sosnowa 12, 55-080 Kąty Wrocławskie',cnote:'Wejście od strony ogrodu. Najlepiej dzwonić po 16:00.'},
work:{fronts:'Fornir dębowy naturalny, wykończenie matowe. Szafki górne w jasnym lakierze.',carcass:'Płyta laminowana 18 mm, kolor piaskowy.',top:'Spiek kwarcowy beżowy, 12 mm, półwysep z zaokrąglonym końcem.',hardware:'Prowadnice z cichym domykaniem, uchwyty listwowe w kolorze brązu.',appliances:'Mikrofala i piekarnik w słupku, płyta indukcyjna, zlew podblatowy.',quote:'48500',deposit:'14550',depPaid:true,deadline:'2027-02-20',wnote:''},
todos:[{id:1,text:'Zamówić fornir do giętej obudowy półwyspu',done:false},{id:2,text:'Zamówić blat ze spieku kwarcowego',done:false},{id:3,text:'Potwierdzić termin montażu z klientem',done:true}],
insp:{photos:[{id:1,src:IMG2,cap:'Taki kolor frontów i listwa LED pod szafkami górnymi',by:'Klient',d:'2026-12-11T19:05'}],links:[]},
versions:[{n:1,date:'2026-12-10T09:00',images:{1:IMG1},pins:{1:{x:93.6,y:44.0},2:{x:24.5,y:54.8},3:{x:83.6,y:82.9},4:{x:70.1,y:45.1}}}],
notes:[
{id:1,kind:'issue',parent:null,name:'Wysokość gniazdek',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Klient','2026-12-11T18:20','Podwójne gniazdo przy końcu blatu jest zbyt wysoko w płycie ściennej. Proszę o przesunięcie go niżej, ok. 15 cm nad blat.')]},
{id:2,kind:'issue',parent:null,name:'Szerokość uchwytów',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Klient','2026-12-11T18:34','Uchwyt w drzwiczkach obok słupka jest krótszy niż w szufladach. Proszę o ujednolicenie długości uchwytów.')]},
{id:3,kind:'comment',parent:null,name:'',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Stolarz','2026-12-12T09:10','Zaokrąglony koniec półwyspu wymaga giętej obudowy fornirowanej. Przy większym promieniu trzeba będzie przesunąć stołki i zmienić szerokość korpusu.')]},
{id:4,kind:'comment',parent:null,name:'',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Stolarz','2026-12-12T09:25','Wysoka bateria przy oknie uchylnym: skrzydło może zahaczać o kran. Do sprawdzenia przed montażem.')]}]};
const kuchnia={id:2,name:'Kuchnia Pustułki',nid:5,client:{},work:{},todos:[],
versions:[{n:1,date:'2026-12-12T10:00',images:{1:IMG2},pins:{1:{x:29.5,y:56.1},2:{x:80.1,y:57.7},3:{x:47.8,y:63.8},4:{x:27.9,y:43.1}}}],
notes:[
{id:1,kind:'issue',parent:null,name:'Położenie zlewu',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Klient','2026-12-12T17:40','Zlew jest za blisko lewej krawędzi blatu i brakuje miejsca na suszarkę. Proszę o przesunięcie zlewu o ok. 15 cm w prawo.')]},
{id:2,kind:'issue',parent:null,name:'Uchwyty lodówkowe',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Klient','2026-12-12T17:52','Dwa uchwyty w słupku są ustawione bardzo blisko siebie. Proszę o rozsunięcie albo jeden uchwyt w górnym froncie.')]},
{id:3,kind:'comment',parent:null,name:'',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Stolarz','2026-12-13T08:30','W narożniku dolnym szuflady z jednej strony i drzwiczki z drugiej mogą się zderzać przy otwieraniu. Zostawiam 3 cm wypełnienia.')]},
{id:4,kind:'comment',parent:null,name:'',shot:1,from:1,addedIn:null,closedIn:null,thread:[T('Stolarz','2026-12-13T08:41','Listwa LED pod szafkami górnymi potrzebuje przepustu w płycie ściennej. Zaznaczam miejsce, żeby w nim nie wiercić.')]}]};
const lazienka={id:3,name:'Zabudowa Łazienki Pustułki',nid:1,client:{},work:{},todos:[],notes:[],versions:[{n:1,date:'2026-12-12T12:00',images:{1:IMG4,2:IMG5},pins:{}}]};
