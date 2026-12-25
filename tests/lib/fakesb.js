// Atrapa Supabase do testów w Playwright.
// /rest/v1  -> prawdziwy Postgres (rola authenticated + request.jwt.claim.sub, więc działa RLS)
// /auth/v1  -> logowanie hasłem z listy USERS
// /storage/v1 -> pliki w pamięci
const {Client}=require('pg');const crypto=require('crypto');
// /functions/v1/invite-client -> prawdziwy handler.ts z repozytorium, z atrapą klienta administratora nad Postgresem
const LINKS=new Map();let handlerP=null;
const path=require('path'),{pathToFileURL}=require('url');
const handler=()=>handlerP||(handlerP=import(pathToFileURL(path.join(__dirname,'../../supabase/functions/invite-client/handler.ts')).href));
let SIGN=0;// numer podpisu: każde odnowienie linków daje nowy adres, jak w Supabase
const BASE='https://ssgarqbxrtzqtydadutu.supabase.co';
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'};
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const tok=uid=>b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:uid,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.sig';
const uidOf=h=>{try{return JSON.parse(Buffer.from((h||'').replace(/^Bearer /,'').split('.')[1],'base64url')).sub}catch(e){return null}};
const ident=s=>{if(!/^[a-z_][a-z0-9_]*$/.test(s))throw new Error('zła nazwa '+s);return '"'+s+'"'};

function filters(sp,params){const w=[];
 for(const[k,v]of sp){if(['select','on_conflict','columns','order','limit','offset'].includes(k))continue;
  const m=v.match(/^(eq|neq|in)\.(.*)$/);if(!m)throw new Error('filtr '+k+'='+v);
  if(m[1]==='in'){const vals=m[2].replace(/^\(|\)$/g,'').split(',');params.push(vals);w.push(`${ident(k)}::text = any($${params.length})`)}
  else{params.push(m[2]);w.push(`${ident(k)}::text ${m[1]==='eq'?'=':'<>'} $${params.length}`)}}
 return w.length?' where '+w.join(' and '):''}

function fakeAdmin(db){const q=(sql,p)=>db.query(sql,p);
 const qs=async(sql,p)=>{await q('begin');try{await q('set local role service_role');const r=await q(sql,p);await q('commit');return r}catch(e){await q('rollback');throw e}};
 const from=t=>{const st={cols:'*',where:[],upd:null};const run=()=>{const p=st.where.map(w=>w[1]),wh=st.where.map((w,i)=>`${ident(w[0])}=$${i+1}`).join(' and ');
   if(st.upd){const ks=Object.keys(st.upd);return qs(`update public.${ident(t)} set ${ks.map((k,i)=>`${ident(k)}=$${p.length+i+1}`).join(',')} where ${wh}`,[...p,...ks.map(k=>st.upd[k])]).then(()=>({error:null}),e=>({error:{message:e.message}}))}
   return qs(`select ${st.cols} from public.${ident(t)} where ${wh}`,p).then(r=>({data:r.rows[0]||null,error:null}),e=>({data:null,error:{message:e.message}}))};
  const b={select(c){st.cols=c;return b},update(o){st.upd=o;return b},eq(c,v){st.where.push([c,v]);return b},maybeSingle:run,then(a,r){return run().then(a,r)}};return b};
 return{from,auth:{getUser:async jwt=>{const uid=uidOf('Bearer '+jwt);return uid?{data:{user:{id:uid}},error:null}:{data:{user:null},error:{message:'invalid JWT'}}},
  admin:{generateLink:async({type,email,options})=>{const r=(await q('select id,email_confirmed_at from auth.users where lower(email)=$1',[email])).rows[0];let id=r&&r.id;
   if(type==='invite'){if(r&&r.email_confirmed_at)return{data:null,error:{message:'A user with this email address has already been registered',code:'email_exists',status:422}};
    if(!id)id=(await q('insert into auth.users(email,raw_user_meta_data,email_confirmed_at) values($1,$2,null) returning id',[email,JSON.stringify((options&&options.data)||{})])).rows[0].id}
   else if(!r)return{data:null,error:{message:'User not found',status:404}};
   for(const[k,v]of[...LINKS])if(v.id===id&&v.type===type)LINKS.delete(k);// jak w Supabase: nowy link unieważnia poprzedni tego typu
   const h='h'+crypto.randomBytes(12).toString('hex');LINKS.set(h,{id,email,type});return{data:{user:{id,email},properties:{hashed_token:h,action_link:'https://x/verify?token='+h}},error:null}}}}}}

async function install(page,{db,users,files,log}){
 let lock=Promise.resolve();
 const serial=fn=>{const r=lock.then(fn,fn);lock=r.catch(()=>{});return r};
 await page.route(BASE+'/**',route=>serial(async()=>{const req=route.request(),url=new URL(req.url()),m=req.method(),path=url.pathname;
  if(m==='OPTIONS')return route.fulfill({status:204,headers:H});
  const json=(status,body,extra={})=>route.fulfill({status,headers:{...H,...extra},contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(path==='/auth/v1/token'){const b=JSON.parse(req.postData()||'{}'),u=users[b.email];
    if(!u||u.password!==b.password)return json(400,{code:'invalid_credentials',error_code:'invalid_credentials',msg:'Invalid login credentials',message:'Invalid login credentials'});
    return json(200,{access_token:tok(u.id),token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r-'+u.id,
     user:{id:u.id,aud:'authenticated',role:'authenticated',email:b.email,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}})}
   if(path==='/functions/v1/invite-client'&&m==='POST'){const{handle}=await handler();const r=await handle(fakeAdmin(db),req.headers()['authorization']||null,JSON.parse(req.postData()||'{}'));
    log&&log.push('FUNKCJA invite-client -> '+r.status);return json(r.status,r.body)}
   if(path==='/auth/v1/verify'&&m==='POST'){const b=JSON.parse(req.postData()||'{}'),L=LINKS.get(b.token_hash);
    if(!L||L.type!==b.type)return json(403,{code:'otp_expired',error_code:'otp_expired',msg:'Token has expired or is invalid',message:'Token has expired or is invalid'});
    LINKS.delete(b.token_hash);await db.query('update auth.users set email_confirmed_at=now() where id=$1 and email_confirmed_at is null',[L.id]);
    if(!users[L.email])users[L.email]={id:L.id,password:null};
    return json(200,{access_token:tok(L.id),token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'r-'+L.id,
     user:{id:L.id,aud:'authenticated',role:'authenticated',email:L.email,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}})}
   if(path==='/auth/v1/logout')return route.fulfill({status:204,headers:H});
   if(path.startsWith('/auth/v1/user')){const uid=uidOf(req.headers()['authorization']);const e=Object.entries(users).find(([,u])=>u.id===uid);
    if(m==='PUT'){const b=JSON.parse(req.postData()||'{}');if(b.password){if(b.password.length<6)return json(422,{code:'weak_password',message:'Password should be at least 6 characters.'});if(e)e[1].password=b.password;log&&log.push('HASŁO ustawione '+(e&&e[0]))}}
    return json(200,{id:uid,aud:'authenticated',role:'authenticated',email:e&&e[0],app_metadata:{},user_metadata:{}})}
   if(path.startsWith('/storage/v1/')){const p=path.slice('/storage/v1/'.length);
    if(m==='POST'&&p==='object/sign/projekty'){const b=JSON.parse(req.postData()),t='t'+(++SIGN);log&&log.push('SIGN '+b.paths.length+' expiresIn='+b.expiresIn);
     return json(200,b.paths.map(x=>({path:x,signedURL:'/object/sign/projekty/'+x+'?token='+t,error:files.has(x)?null:'not found'})))}
    if(m==='GET'&&p.startsWith('object/sign/projekty/')){const k=decodeURIComponent(p.slice('object/sign/projekty/'.length));const f=files.get(k);
     return f?route.fulfill({status:200,headers:H,contentType:f.type,body:f.buf}):json(404,{message:'not found'})}
    if(m==='POST'&&p.startsWith('object/projekty/')){const k=decodeURIComponent(p.slice('object/projekty/'.length));
     if(files.has(k))return json(400,{statusCode:'409',error:'Duplicate',message:'The resource already exists'});
     let buf=req.postDataBuffer(),type=req.headers()['content-type']||'image/jpeg';const bm=type.match(/multipart\/form-data; *boundary=(.+)$/);
     if(bm){const B=Buffer.from('--'+bm[1]);let i=0;const parts=[];while((i=buf.indexOf(B,i))>=0){const j=buf.indexOf(B,i+B.length);if(j<0)break;parts.push(buf.slice(i+B.length+2,j-2));i=j}
      const fp=parts.find(x=>/filename=|Content-Type: image/i.test(x.slice(0,300).toString()))||parts.find(x=>x.length>500);const h=fp.indexOf('\r\n\r\n');
      const ct=(fp.slice(0,h).toString().match(/Content-Type: *([^\r\n]+)/i)||[])[1];buf=fp.slice(h+4);type=ct||'image/jpeg';log&&log.push('  (multipart, '+buf.length+' B, '+type+')')}
     files.set(k,{buf,type,by:uidOf(req.headers()['authorization'])});log&&log.push('UPLOAD '+k);
     return json(200,{Key:'projekty/'+k,Id:'x'})}
    if(m==='DELETE'&&p==='object/projekty'){const b=JSON.parse(req.postData());b.prefixes.forEach(k=>files.delete(k));log&&log.push('REMOVE '+b.prefixes.join(','));return json(200,[])}
    return json(400,{message:'storage: nieobsługiwane '+m+' '+p})}
   if(path.startsWith('/rest/v1/')){const t=path.slice('/rest/v1/'.length),T=t.startsWith('rpc/')?null:'public.'+ident(t),uid=uidOf(req.headers()['authorization']);
    const params=[],prefer=req.headers()['prefer']||'',accept=req.headers()['accept']||'';let sql,ret='none';
    if(t.startsWith('rpc/')){sql=`select coalesce(json_agg(_r),'[]') as r from public.${ident(t.slice(4))}() _r`;ret='rows'}
    else if(m==='GET'){const lim=url.searchParams.get('limit'),off=url.searchParams.get('offset');sql=`select coalesce(json_agg(_r),'[]') as r from (select * from ${T}${filters(url.searchParams,params)} order by ctid${lim?' limit '+(+lim):''}${off?' offset '+(+off):''}) _r`;ret='rows'}
    else if(m==='POST'){let body=JSON.parse(req.postData());if(!Array.isArray(body))body=[body];
     const cols=url.searchParams.get('columns')?url.searchParams.get('columns').split(',').map(c=>c.replace(/^"|"$/g,'')):[...new Set(body.flatMap(Object.keys))];
     params.push(JSON.stringify(body));const cl=cols.map(ident).join(',');
     sql=`insert into ${T} (${cl}) select ${cl} from json_populate_recordset(null::${T}, $1)`;
     const oc=url.searchParams.get('on_conflict');if(oc&&/ignore-duplicates/.test(prefer))sql+=` on conflict (${oc.split(',').map(ident).join(',')}) do nothing`;
     else if(oc&&/merge-duplicates/.test(prefer)){const ks=oc.split(','),up=cols.filter(c=>!ks.includes(c));sql+=` on conflict (${ks.map(ident).join(',')}) do `+(up.length?`update set ${up.map(c=>`${ident(c)}=excluded.${ident(c)}`).join(',')}`:'nothing')}}
    else if(m==='PATCH'){const body=JSON.parse(req.postData());const sets=Object.keys(body).map(k=>{params.push(body[k]===null?null:typeof body[k]==='object'?JSON.stringify(body[k]):String(body[k]));
      return `${ident(k)} = (json_populate_record(null::${T}, json_build_object('${k}', $${params.length}::text))).${ident(k)}`});
     sql=`update ${T} set ${sets.join(', ')}${filters(url.searchParams,params)}`;
     if(/return=representation/.test(prefer)){sql=`with _u as (${sql} returning *) select coalesce(json_agg(_u),'[]') as r from _u`;ret='rows'}}
    else if(m==='DELETE'){sql=`delete from ${T}${filters(url.searchParams,params)}`}
    await db.query('begin');
    try{await db.query(uid?'set local role authenticated':'set local role anon');await db.query(`select set_config('request.jwt.claim.sub',$1,true)`,[uid||'']);
     const r=await db.query(sql,params);await db.query('commit');log&&log.push(`${m} ${t} (${uid&&uid.slice(0,4)}) -> ${ret==='rows'?r.rows[0].r.length+' wierszy':r.rowCount}`);
     if(ret==='rows'){let rows=r.rows[0].r;if(/vnd\.pgrst\.object/.test(accept)){if(rows.length>1)return json(406,{message:'wiele wierszy'});return rows.length?json(200,rows[0]):json(406,{code:'PGRST116',message:'brak wiersza'})}
      return json(200,rows,{'content-range':`0-${rows.length-1}/*`})}
     return route.fulfill({status:201,headers:H,body:''})}
    catch(e){await db.query('rollback');log&&log.push(`${m} ${t} BŁĄD ${e.code} ${e.message}`);return json(e.code==='42501'?403:400,{code:e.code,message:e.message,details:null,hint:null})}}
   return json(404,{message:'nieznany adres '+path})}
  catch(e){return json(500,{message:'atrapa: '+e.message})}}))}
module.exports={install,BASE};
