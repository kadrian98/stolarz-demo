// Wspólne narzędzia: React + htm, formatowanie, statusy uwag, wczytywanie zdjęć.
try{document.documentElement.setAttribute('data-theme',localStorage.getItem('ps-theme')==='dark'?'dark':'warm')}catch(e){}
const {useState,useRef,useEffect}=React;const html=htm.bind(React.createElement);
const fmt=d=>new Date(d).toLocaleString('pl-PL',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const LBL={open:'Do poprawy',done:'Poprawiono w projekcie',closed:'Temat zamknięty',info:'Komentarz'};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const st=(n,v)=>n.kind==='comment'?'info':n.closedIn!=null&&v>=n.closedIn?'closed':n.addedIn!=null&&v>=n.addedIn?'done':'open';
const lbl=n=>n.name||(n.kind==='comment'?'Komentarz nr ':'Uwaga nr ')+n.id;
const lat=p=>p.versions[p.versions.length-1];
const shotsOf=v=>Object.keys(v.images).map(Number);
const hasShots=p=>shotsOf(lat(p)).length>0;// projekt można założyć bez zdjęć
const okT=f=>/^image\/(jpeg|png|webp)$/.test(f.type);
const money=v=>(+v||0).toLocaleString('pl-PL')+' zł';
const T=(a,d,x)=>({t:'msg',a,d,x});
const load=s=>new Promise((r,j)=>{const i=new Image();if(/^https?:/.test(s)&&!s.startsWith(location.origin))i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=j;i.src=s});
const prep=f=>new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=async()=>{try{const im=await load(r.result),k=Math.min(1,1600/im.width),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.85))}catch(e){rej(e)}};r.readAsDataURL(f)});

// „nowa / nowe / nowych” (wiadomość) dla liczby k.
const nowe=k=>k===1?'nowa':(k%10>=2&&k%10<=4&&(k%100<10||k%100>=20))?'nowe':'nowych';
// Odczyty wątków, gdy panel działa bez bazy (podgląd).
const RD0={unread:()=>false,markRead:()=>{},readAt:()=>undefined,isNewFor:()=>()=>false};
