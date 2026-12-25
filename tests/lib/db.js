// Świeża baza testowa: atrapa schematów auth i storage z Supabase, wszystkie migracje
// z supabase/migrations (w kolejności nazw) i trzy konta testowe.
require('./env');
const { Client } = require('pg');
const fs = require('fs'), path = require('path');
const MIG = path.join(__dirname, '../../supabase/migrations');

const STUB = `
create schema auth; create schema storage;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,owner_id text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
grant usage on schema auth, storage, public to authenticated; grant usage on schema public to anon, service_role;
grant execute on function auth.uid() to anon, authenticated; grant all on storage.objects to authenticated;`;

const SEED = `
insert into auth.users(id,email,raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111','stolarz@test.pl','{"full_name":"Jan Stolarz"}'),
 ('22222222-2222-2222-2222-222222222222','anna@test.pl','{"full_name":"Anna Kowalska"}'),
 ('33333333-3333-3333-3333-333333333333','obcy@test.pl','{"full_name":"Obcy Klient"}');
update public.profiles set role='stolarz' where id='11111111-1111-1111-1111-111111111111';`;

async function resetDb() {
  const name = process.env.PGDATABASE;
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('zła nazwa bazy ' + name);
  const root = new Client({ database: 'postgres' });
  await root.connect();
  await root.query(`drop database if exists ${name} with (force)`);
  await root.query(`create database ${name}`);
  await root.query(`do $$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  end $$`);
  await root.end();
  const c = new Client();
  await c.connect();
  c.on('notice', () => {});
  await c.query(STUB);
  for (const f of fs.readdirSync(MIG).filter((x) => x.endsWith('.sql')).sort()) {
    try { await c.query(fs.readFileSync(path.join(MIG, f), 'utf8')); }
    catch (e) { throw new Error(`migracja ${f}: ${e.message}`); }
  }
  await c.query(SEED);
  await c.end();
}
module.exports = { resetDb };
if (require.main === module) resetDb().then(() => console.log('baza testowa gotowa'), (e) => { console.error(e.message); process.exit(1); });
